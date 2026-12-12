import type { ErrorRequestHandler } from 'express';
import { AppError } from './errors.js';

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (!(error instanceof AppError)) return next(error);
  const { code, message, fields } = error;
  res.status(error.status).json({ error: { code, message, ...(fields && { fields }) } });
};
