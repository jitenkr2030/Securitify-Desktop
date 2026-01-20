import winston from 'winston';
import { Request, Response, NextFunction } from 'express';

// Custom format for structured logging
const structuredFormat = winston.format.printf(({ level, message, timestamp, ...meta }) => {
  const logObject: Record<string, unknown> = {
    timestamp,
    level,
    message,
  };
  
  // Add metadata if present
  if (Object.keys(meta).length > 0) {
    logObject.metadata = meta;
  }
  
  return JSON.stringify(logObject);
});

// Create the logger instance
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    winston.format.errors({ stack: true }),
    structuredFormat
  ),
  defaultMeta: {
    service: 'securitify-server',
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
  },
  transports: [
    // Console transport
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
  ],
});

// Add file transports in production
if (process.env.NODE_ENV === 'production') {
  // Error log
  logger.add(
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true,
    })
  );

  // Combined log
  logger.add(
    new winston.transports.File({
      filename: 'logs/combined.log',
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
      tailable: true,
    })
  );

  // HTTP request log
  logger.add(
    new winston.transports.File({
      filename: 'logs/requests.log',
      level: 'http',
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
      tailable: true,
    })
  );
}

// Create a stream for Morgan HTTP logging
export const morganStream = {
  write: (message: string) => {
    logger.http(message.trim());
  },
};

// Helper function to create a child logger with context
export function createChildLogger(context: Record<string, unknown>) {
  return logger.child(context);
}

// Request logging middleware
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  const { method, originalUrl, ip } = req;
  const userAgent = req.get('user-agent') || 'unknown';

  // Log request start
  logger.info('Request started', {
    method,
    url: originalUrl,
    ip,
    userAgent,
    correlationId: req.headers['x-correlation-id'] || generateCorrelationId(),
  });

  // Log response when finished
  res.on('finish', () => {
    const { statusCode } = res;
    const contentLength = res.get('content-length') || 0;
    const duration = Date.now() - start;

    logger.info('Request completed', {
      method,
      url: originalUrl,
      statusCode,
      contentLength,
      duration: `${duration}ms`,
      ip,
      userAgent,
      correlationId: req.headers['x-correlation-id'] || generateCorrelationId(),
    });
  });

  next();
}

// Generate correlation ID for request tracing
export function generateCorrelationId(): string {
  return `corr_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

// Add correlation ID to request
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const correlationId = req.headers['x-correlation-id'] as string || generateCorrelationId();
  res.setHeader('x-correlation-id', correlationId);
  req.headers['x-correlation-id'] = correlationId;
  next();
}

// Performance timing middleware
export function performanceTimer(req: Request, res: Response, next: NextFunction) {
  const start = process.hrtime.bigint();
  
  res.on('finish', () => {
    const end = process.hrtime.bigint();
    const duration = Number(end - start) / 1_000_000; // Convert to milliseconds
    
    logger.debug('Performance timing', {
      method: req.method,
      url: req.originalUrl,
      duration: `${duration.toFixed(2)}ms`,
      statusCode: res.statusCode,
    });
  });
  
  next();
}

// Error logging middleware
export function errorLogger(
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  logger.error('Unhandled error', {
    error: error.message,
    stack: error.stack,
    method: req.method,
    url: req.originalUrl,
    correlationId: req.headers['x-correlation-id'],
  });
  
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'production' 
        ? 'An internal error occurred' 
        : error.message,
    },
  });
}

// Log function for database queries
export function logQuery(
  query: string,
  duration: number,
  success: boolean,
  metadata?: Record<string, unknown>
) {
  if (success) {
    logger.debug('Database query executed', {
      query: query.substring(0, 100), // Truncate long queries
      duration: `${duration}ms`,
      success: true,
      ...metadata,
    });
  } else {
    logger.error('Database query failed', {
      query: query.substring(0, 100),
      duration: `${duration}ms`,
      success: false,
      ...metadata,
    });
  }
}

// Log function for security events
export function logSecurityEvent(
  event: string,
  success: boolean,
  details?: Record<string, unknown>
) {
  const level = success ? 'warn' : 'error';
  logger[level]('Security event', {
    event,
    success,
    ...details,
  });
}

// Log function for business events
export function logBusinessEvent(
  event: string,
  details?: Record<string, unknown>
) {
  logger.info('Business event', {
    event,
    ...details,
  });
}

export default logger;
