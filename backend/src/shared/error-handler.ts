import type { ErrorRequestHandler, Response } from 'express';
import { AppError } from './errors.js';

const INTERNAL_ERROR_BODY = {
  error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  const appError = toAppError(error);
  if (appError) return sendAppError(res, appError);
  console.error(`Unhandled error on ${req.method} ${req.originalUrl}`, error);
  res.status(500).json(INTERNAL_ERROR_BODY);
};

function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;
  if (isMalformedJson(error)) return new AppError(400, 'MALFORMED_JSON', 'Request body must be valid JSON');
  return null;
}

function sendAppError(res: Response, { status, code, message, fields }: AppError): void {
  res.status(status).json({ error: { code, message, ...(fields && { fields }) } });
}

function isMalformedJson(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.parse.failed';
}
