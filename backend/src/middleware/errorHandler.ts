import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, sanitizeNoSql } from '../utils/errors';

export function sanitizeMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeNoSql(req.body);
  }
  next();
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
    return;
  }

  const mongoErr = err as { code?: number; keyPattern?: Record<string, unknown>; message?: string };
  if (mongoErr?.code === 11000) {
    const fields = Object.keys(mongoErr.keyPattern || {}).join(', ');
    res.status(409).json({
      success: false,
      code: 'DUPLICATE_RECORD',
      message: `A record with duplicate ${fields || 'value'} already exists`,
    });
    return;
  }

  console.error('[ERROR]', err);
  res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
  });
}
