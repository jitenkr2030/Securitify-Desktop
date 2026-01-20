import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import hpp from 'hpp';
import cors from 'cors';
import { logger } from '../utils/logger.js';
import { cache } from '../utils/cache.js';

// Rate limit store interface
interface RateLimitStore {
  increment(key: string): Promise<number>;
  decrement(key: string): Promise<void>;
  resetKey(key: string): Promise<void>;
}

// In-memory rate limit store (use Redis in production)
class MemoryRateLimitStore implements RateLimitStore {
  private store = new Map<string, { count: number; resetTime: number }>();
  private windowMs: number;

  constructor(windowMs: number) {
    this.windowMs = windowMs;
  }

  async increment(key: string): Promise<number> {
    const now = Date.now();
    const resetTime = now + this.windowMs;
    
    const existing = this.store.get(key);
    if (existing && existing.resetTime > now) {
      existing.count++;
      return existing.count;
    }
    
    this.store.set(key, { count: 1, resetTime });
    return 1;
  }

  async decrement(key: string): Promise<void> {
    const existing = this.store.get(key);
    if (existing && existing.count > 0) {
      existing.count--;
    }
  }

  async resetKey(key: string): Promise<void> {
    this.store.delete(key);
  }

  // Cleanup expired entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, value] of this.store.entries()) {
      if (value.resetTime <= now) {
        this.store.delete(key);
      }
    }
  }
}

// Create rate limit stores with different windows
const standardStore = new MemoryRateLimitStore(15 * 60 * 1000); // 15 minutes
const authStore = new MemoryRateLimitStore(60 * 60 * 1000); // 1 hour
const strictStore = new MemoryRateLimitStore(60 * 1000); // 1 minute

// Standard rate limiter
export const standardRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 1000 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Rate limit exceeded', {
      ip: req.ip,
      url: req.originalUrl,
      method: req.method,
    });
    
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later',
      },
    });
  },
  keyGenerator: (req) => {
    return req.ip || 'unknown';
  },
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health' || req.path === '/api/v1/health';
  },
});

// Strict rate limiter for sensitive endpoints
export const strictRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Strict rate limit exceeded', {
      ip: req.ip,
      url: req.originalUrl,
      method: req.method,
    });
    
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later',
      },
    });
  },
  keyGenerator: (req) => {
    return `${req.ip}:${req.path}`;
  },
});

// Authentication rate limiter
export const authRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 failed attempts per hour
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Auth rate limit exceeded', {
      ip: req.ip,
      email: req.body?.email,
      url: req.originalUrl,
    });
    
    res.status(429).json({
      success: false,
      error: {
        code: 'AUTH_RATE_LIMIT_EXCEEDED',
        message: 'Too many failed attempts, please try again later',
        retryAfter: 3600,
      },
    });
  },
  keyGenerator: (req) => {
    // Rate limit by email for login attempts
    if (req.path.includes('/login') && req.body?.email) {
      return `auth:${req.body.email}`;
    }
    return req.ip || 'unknown';
  },
});

// Sliding window rate limiter using Redis
export const slidingWindowRateLimiter = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const key = `rate:${req.ip}:${req.path}`;
  const windowSize = 60 * 1000; // 1 minute
  const maxRequests = 30;
  
  try {
    const current = await cache.increment(key, 60);
    
    if (current === 1) {
      // First request, set TTL
      await cache.cache.set(key, 1, 60);
    }
    
    if (current > maxRequests) {
      logger.warn('Sliding window rate limit exceeded', {
        ip: req.ip,
        path: req.path,
        count: current,
      });
      
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests',
        },
      });
      return;
    }
    
    next();
  } catch (error) {
    // If Redis is unavailable, allow the request
    logger.error('Rate limiter error:', { error: (error as Error).message });
    next();
  }
};

// Security headers middleware
export const securityHeaders = helmet({
  // Content Security Policy
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
    useDefaults: true,
    reportOnly: process.env.NODE_ENV === 'production',
  },
  
  // Prevent clickjacking
  frameguard: {
    action: 'deny',
  },
  
  // XSS Protection
  xssFilter: true,
  
  // MIME type sniffing protection
  noSniff: true,
  
  // Referrer policy
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin',
  },
  
  // Permissions policy
  permissionsPolicy: {
    features: {
      camera: ['self'],
      microphone: ['self'],
      geolocation: ['self'],
    },
  },
  
  // HSTS (only in production)
  hsts: process.env.NODE_ENV === 'production' ? {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true,
  } : false,
});

// CORS configuration
export const corsOptions = {
  origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
    const allowedOrigins = process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'];
    
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) {
      return callback(null, true);
    }
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn('CORS blocked origin:', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-ID', 'X-Correlation-ID'],
  credentials: true,
  maxAge: 86400, // 24 hours
  optionsSuccessStatus: 204,
};

// HTTP Parameter Pollution protection
export const parameterPollution = hpp({
  whitelist: [
    'page',
    'limit',
    'sort',
    'order',
    'status',
    'type',
    'severity',
  ],
});

// Request sanitization middleware
export function sanitizeRequest(req: Request, _res: Response, next: NextFunction) {
  // Remove any null bytes from string inputs
  if (req.body) {
    for (const key of Object.keys(req.body)) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].replace(/\0/g, '');
      }
    }
  }
  
  // Trim whitespace from string inputs
  if (req.body) {
    for (const key of Object.keys(req.body)) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    }
  }
  
  next();
}

// Validate content type
export function validateContentType(req: Request, res: Response, next: NextFunction) {
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.get('content-type');
    
    if (!contentType || !contentType.includes('application/json')) {
      return res.status(415).json({
        success: false,
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Content-Type must be application/json',
        },
      });
    }
  }
  
  next();
}

// IP whitelist middleware
const adminIPWhitelist = (process.env.ADMIN_IP_WHITELIST || '').split(',').filter(Boolean);

export function ipWhitelist(req: Request, res: Response, next: NextFunction) {
  if (adminIPWhitelist.length === 0) {
    return next();
  }
  
  const clientIP = req.ip || req.socket.remoteAddress || '';
  
  if (!adminIPWhitelist.includes(clientIP)) {
    logger.warn('Blocked request from non-whitelisted IP:', {
      ip: clientIP,
      path: req.path,
    });
    
    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Access denied',
      },
    });
  }
  
  next();
}

// Export all security middleware
export default {
  standardRateLimiter,
  strictRateLimiter,
  authRateLimiter,
  slidingWindowRateLimiter,
  securityHeaders,
  corsOptions,
  parameterPollution,
  sanitizeRequest,
  validateContentType,
  ipWhitelist,
};
