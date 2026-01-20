import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

// Custom error class for operational errors
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly code?: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    options: { 
      isOperational?: boolean; 
      code?: string; 
      details?: unknown 
    } = {}
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = options.isOperational ?? true;
    this.code = options.code;
    this.details = options.details;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

// Error types for better handling
export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    timestamp: string;
    path: string;
    method: string;
  };
}

// Global error handler middleware
export const errorHandler = (
  err: Error | AppError | ZodError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Default values
  let statusCode = 500;
  let message = 'Internal Server Error';
  let code = 'SERVER_ERROR';
  let details: unknown = undefined;

  // Handle different error types
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code || code;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    details = err.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message
    }));
  } else if (err instanceof SyntaxError && 'body' in err) {
    statusCode = 400;
    message = 'Invalid JSON payload';
    code = 'INVALID_JSON';
  } else if (err instanceof Error && err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
    code = 'INVALID_TOKEN';
  } else if (err instanceof Error && err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
    code = 'TOKEN_EXPIRED';
  } else if (err instanceof Error && err.name === 'PrismaClientKnownRequestError') {
    // Handle Prisma errors
    statusCode = 400;
    code = 'DATABASE_ERROR';
    message = 'Database operation failed';
    
    // Extract Prisma error details
    const prismaError = err as Error & { code?: string; meta?: { target?: string[] } };
    if (prismaError.code === 'P2002') {
      code = 'DUPLICATE_ENTRY';
      message = `Duplicate entry for field: ${prismaError.meta?.target?.join(', ')}`;
    } else if (prismaError.code === 'P2025') {
      code = 'NOT_FOUND';
      message = 'Record not found';
    }
  }

  // Log error in development
  const isDev = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;
  if (!isDev || statusCode >= 500) {
    console.error('💥 Error:', {
      message: err.message,
      stack: err.stack,
      path: req.path,
      method: req.method,
      statusCode
    });
  }

  // Build response
  const response: ErrorResponse = {
    success: false,
    error: {
      code,
      message
    }
  };

  if (details !== undefined) {
    response.error.details = details;
  }

  // Add meta in development
  if (isDev) {
    response.meta = {
      timestamp: new Date().toISOString(),
      path: req.path,
      method: req.method
    };
  }

  res.status(statusCode).json(response);
};

// Async handler wrapper to catch errors in async route handlers
export const asyncHandler = 
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// Not found handler
export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`
    }
  });
};
