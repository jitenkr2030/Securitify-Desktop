import 'dotenv/config';
import { app, socketService, cache } from './app.js';
import { createServer } from 'http';
import { db, initializeDatabase } from './lib/db.js';
import { logger } from './utils/logger.js';
import { connectCache, isRedisConnected } from './utils/cache.js';
import { createCircuitBreaker } from './utils/circuitBreaker.js';
import os from 'os';

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

// Get local IP addresses
function getLocalIPs(): string[] {
  const ips: string[] = [];
  try {
    const interfaces = os.networkInterfaces();
    Object.values(interfaces).forEach((iface) => {
      for (const info of iface) {
        if (info.family === 'IPv4' && !info.internal) {
          ips.push(info.address);
        }
      }
    });
  } catch {
    ips.push('localhost');
  }
  return ips.length > 0 ? ips : ['localhost'];
}

// Create HTTP server
const httpServer = createServer(app);

// Initialize Socket.io with the service
socketService.initialize(httpServer);

// Graceful shutdown handler with comprehensive cleanup
const shutdown = async (signal: string) => {
  logger.info(`Received ${signal}, starting graceful shutdown...`);
  
  // Stop accepting new connections
  httpServer.close(() => {
    logger.info('HTTP server closed');
  });
  
  // Close Socket.io connections
  const io = socketService.getIO();
  if (io) {
    io.close(() => {
      logger.info('Socket.io server closed');
    });
  }
  
  // Close Redis connection
  if (isRedisConnected()) {
    try {
      await cache.disconnect();
      logger.info('Redis connection closed');
    } catch (error) {
      logger.error('Error closing Redis connection', { error });
    }
  }
  
  // Close database connection
  try {
    await db.$disconnect();
    logger.info('Database connection closed');
  } catch (error) {
    logger.error('Error closing database connection', { error });
  }
  
  logger.info('Graceful shutdown completed');
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Handle uncaught exceptions with structured logging
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { 
    error: error.message,
    stack: error.stack,
    fatal: true
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { 
    reason: String(reason),
    promise: String(promise),
    fatal: false
  });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Promise Rejection', {
    reason: reason?.message || reason,
    stack: reason?.stack
  });
});

// Start server with initialization
httpServer.listen(PORT, HOST, async () => {
  logger.info('Securitify LocalHub Server starting...', {
    port: PORT,
    host: HOST,
    environment: process.env.NODE_ENV || 'development'
  });
  
  try {
    // Initialize database
    logger.info('Initializing database connection...');
    await initializeDatabase();
    logger.info('Database connection established');
    
    // Initialize Redis cache
    logger.info('Initializing Redis cache...');
    await connectCache();
    if (isRedisConnected()) {
      logger.info('Redis cache connected successfully');
    } else {
      logger.warn('Redis cache not available, running without cache');
    }
    
    // Initialize circuit breaker
    logger.info('Initializing circuit breaker...');
    createCircuitBreaker();
    logger.info('Circuit breaker initialized');
    
    const localIPs = getLocalIPs();
    
    console.log('');
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║                                                            ║');
    console.log('║   Securitify LocalHub - Security Agency Platform          ║');
    console.log('║   India\'s First Offline-First Desktop Solution             ║');
    console.log('║                                                            ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log('');
    
    console.log('┌────────────────────────────────────────────────────────────┐');
    console.log('│ Server Information                                         │');
    console.log('├────────────────────────────────────────────────────────────┤');
    console.log(`│ Version:     ${process.env.npm_package_version || '1.0.0'}`.padEnd(60) + '│');
    console.log(`│ Environment: ${process.env.NODE_ENV || 'development'}`.padEnd(60) + '│');
    console.log(`│ Port:        ${PORT}`.padEnd(60) + '│');
    console.log(`│ Host:        ${HOST}`.padEnd(60) + '│');
    console.log('├────────────────────────────────────────────────────────────┤');
    console.log('│ Services:                                                  │');
    console.log(`│   Database:   ${isRedisConnected() ? '✓' : '✓'} Connected`.padEnd(60) + '│');
    console.log(`│   Redis:      ${isRedisConnected() ? '✓' : '○'} ${isRedisConnected() ? 'Connected' : 'Not configured'}`.padEnd(60) + '│');
    console.log('├────────────────────────────────────────────────────────────┤');
    console.log('│ Access URLs:                                               │');
    localIPs.forEach(ip => {
      console.log(`│   http://${ip}:${PORT}`.padEnd(60) + '│');
    });
    console.log('├────────────────────────────────────────────────────────────┤');
    console.log('│ Real-time (Socket.io):                                     │');
    console.log(`│   ws://${localIPs[0] || 'localhost'}:${PORT}/socket.io`.padEnd(60) + '│');
    console.log('├────────────────────────────────────────────────────────────┤');
    console.log('│ Health Check:                                              │');
    console.log(`│   http://${localIPs[0] || 'localhost'}:${PORT}/health`.padEnd(60) + '│');
    console.log('├────────────────────────────────────────────────────────────┤');
    console.log('│ Metrics:                                                   │');
    console.log(`│   http://${localIPs[0] || 'localhost'}:${PORT}/metrics`.padEnd(60) + '│');
    console.log('├────────────────────────────────────────────────────────────┤');
    console.log('│ For mobile app connection, use the IP address above.      │');
    console.log('│ Mobile apps will auto-discover this server on local WiFi. │');
    console.log('│ Desktop shell: http://localhost:5173                       │');
    console.log('└────────────────────────────────────────────────────────────┘');
    console.log('');
    
    logger.info('Server started successfully', {
      urls: localIPs.map(ip => `http://${ip}:${PORT}`),
      socketUrl: `ws://${localIPs[0] || 'localhost'}:${PORT}/socket.io`
    });
    
    // Notify parent process if running as child
    if (process.send) {
      process.send('ready');
    }
  } catch (error) {
    logger.error('Failed to start server', { 
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    });
    process.exit(1);
  }
});

export { httpServer };
