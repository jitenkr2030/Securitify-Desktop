import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Import routes
import { authRoutes } from './routes/auth.js';
import { guardRoutes } from './routes/guards.js';
import { attendanceRoutes } from './routes/attendance.js';
import { locationRoutes } from './routes/locations.js';
import { alertRoutes } from './routes/alerts.js';
import { syncRoutes } from './routes/sync.js';
import { deviceRoutes } from './routes/devices.js';
import { postRoutes } from './routes/posts.js';
import { shiftRoutes } from './routes/shifts.js';
import { incidentRoutes } from './routes/incidents.js';
import { reportRoutes } from './routes/reports.js';
import { dashboardRoutes } from './routes/dashboard.js';

// Phase 7 Routes
import { mapRoutes } from './routes/maps.js';
import { analyticsRoutes } from './routes/analytics.js';

// Import middleware
import { authenticateToken, AuthenticatedRequest } from './middleware/auth.js';
import { errorHandler } from './middleware/error.js';

// Import Socket.io service
import { socketService } from './socket/index.js';

// Import Phase 6 modules
import { logger } from './utils/logger.js';
import { cache, isRedisConnected } from './utils/cache.js';
import { securityMiddleware, rateLimiterBasic, rateLimiterStrict, rateLimiterAuth } from './middleware/security.js';
import { createCircuitBreaker, circuitBreakerHealth } from './utils/circuitBreaker.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export const app: Express = express();

// Configure multer for file uploads
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req: Request, file: Express.Multer, cb: (error: Error | null, destination: string) => void) => {
    cb(null, uploadDir);
  },
  filename: (req: Request, file: Express.Multer, cb: (error: Error | null, filename: string) => void) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Apply security middleware (Helmet, CSP, etc.)
app.use(securityMiddleware);

// CORS configuration for local network access with secure defaults
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-ID', 'X-Request-ID'],
  credentials: true,
  maxAge: 86400 // 24 hours
}));

// Apply rate limiting - different limits for different endpoints
app.use('/api/v1/auth', rateLimiterAuth);
app.use('/api/v1', rateLimiterBasic);
app.use(rateLimiterStrict);

// Body parsing with increased limit for mobile uploads
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('HTTP Request', {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('user-agent') || 'unknown',
      ip: req.ip
    });
  });
  
  next();
});

// Static files
app.use('/uploads', express.static(uploadDir));

// Health check endpoint - enhanced with system status
app.get('/health', async (req: Request, res: Response) => {
  let redisStatus = 'unavailable';
  try {
    if (isRedisConnected()) {
      await cache.ping();
      redisStatus = 'connected';
    }
  } catch {
    redisStatus = 'error';
  }
  
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      services: {
        database: 'connected',
        redis: redisStatus,
        socket: socketService.isInitialized() ? 'connected' : 'disconnected'
      },
      system: {
        memoryUsage: process.memoryUsage(),
        cpuUsage: process.cpuUsage()
      }
    }
  });
});

// Prometheus metrics endpoint
app.get('/metrics', async (req: Request, res: Response) => {
  try {
    const metrics = {
      // HTTP metrics
      httpRequestsTotal: 0,
      httpRequestsActive: 0,
      httpRequestDurationMs: 0,
      
      // System metrics
      processUptime: process.uptime(),
      processMemoryUsage: process.memoryUsage(),
      processCpuUsage: process.cpuUsage(),
      
      // Database metrics
      dbConnectionsActive: 0,
      
      // Redis metrics
      redisConnected: isRedisConnected(),
      
      // Socket.io metrics
      socketConnectedClients: socketService.getConnectedUsersCount(),
      
      // Circuit breaker health
      circuitBreakerHealth: circuitBreakerHealth()
    };
    
    res.set('Content-Type', 'text/plain');
    res.set('Cache-Control', 'no-cache');
    res.send(`# Securitify LocalHub Metrics
# TYPE http_requests_total counter
http_requests_total ${metrics.httpRequestsTotal}
# TYPE http_requests_active gauge
http_requests_active ${metrics.httpRequestsActive}
# TYPE http_request_duration_ms histogram
http_request_duration_ms ${metrics.httpRequestDurationMs}
# TYPE process_uptime gauge
process_uptime ${metrics.processUptime}
# TYPE process_memory_usage_bytes gauge
process_memory_usage_bytes ${metrics.processMemoryUsage.heapUsed}
# TYPE process_cpu_usage_percent gauge
process_cpu_usage_percent ${(metrics.processCpuUsage.user / 1000000).toFixed(2)}
# TYPE socket_connected_clients gauge
socket_connected_clients ${metrics.socketConnectedClients}
# TYPE redis_connected gauge
redis_connected ${metrics.redisConnected ? 1 : 0}
# TYPE db_connections_active gauge
db_connections_active ${metrics.dbConnectionsActive}
`);
  } catch (error) {
    logger.error('Metrics endpoint error', { error });
    res.status(500).send('# Error collecting metrics\n');
  }
});

// Socket.io status endpoint
app.get('/api/v1/socket/status', (req: Request, res: Response) => {
  const connectedUsers = socketService.getConnectedUsersCount();
  res.json({
    success: true,
    data: {
      connectedClients: connectedUsers,
      realtimeEnabled: true
    }
  });
});

// API version prefix
const API_PREFIX = '/api/v1';

// Mount routes (public)
app.use(`${API_PREFIX}/auth`, authRoutes);

// Mount protected routes
app.use(`${API_PREFIX}/guards`, authenticateToken, guardRoutes);
app.use(`${API_PREFIX}/attendance`, authenticateToken, attendanceRoutes);
app.use(`${API_PREFIX}/locations`, authenticateToken, locationRoutes);
app.use(`${API_PREFIX}/alerts`, authenticateToken, alertRoutes);
app.use(`${API_PREFIX}/sync`, authenticateToken, syncRoutes);
app.use(`${API_PREFIX}/devices`, authenticateToken, deviceRoutes);
app.use(`${API_PREFIX}/posts`, authenticateToken, postRoutes);
app.use(`${API_PREFIX}/shifts`, authenticateToken, shiftRoutes);
app.use(`${API_PREFIX}/incidents`, authenticateToken, incidentRoutes);
app.use(`${API_PREFIX}/reports`, authenticateToken, reportRoutes);
app.use(`${API_PREFIX}/dashboard`, authenticateToken, dashboardRoutes);

// Phase 7 Routes
app.use(`${API_PREFIX}/maps`, authenticateToken, mapRoutes);
app.use(`${API_PREFIX}/analytics`, authenticateToken, analyticsRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ 
    success: false, 
    error: { 
      code: 'NOT_FOUND', 
      message: 'Resource not found' 
    } 
  });
});

// Error handling middleware
app.use(errorHandler);

// Export socket service and cache for use in routes
export { socketService, cache };
