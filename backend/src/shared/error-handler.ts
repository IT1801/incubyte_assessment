import type { ErrorRequestHandler } from 'express';
import { AppError } from './errors.js';

const INTERNAL_ERROR_BODY = {
  error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const appError = isMalformedJson(error)
    ? new AppError(400, 'MALFORMED_JSON', 'Request body must be valid JSON')
    : error;
  if (appError instanceof AppError) {
    const { code, message, fields } = appError;
    res.status(appError.status).json({ error: { code, message, ...(fields && { fields }) } });
    return;
  }
  console.error(`Unhandled error on ${req.method} ${req.originalUrl}`, error);
  res.status(500).json(INTERNAL_ERROR_BODY);
};

function isMalformedJson(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.parse.failed';
}
