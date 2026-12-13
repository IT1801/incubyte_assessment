import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { createAuthRouter } from './auth/auth.routes.js';
import type { AuthDeps } from './auth/auth.service.js';
import { createAdminEventsRouter, createEventsRouter } from './events/events.routes.js';
import { errorHandler } from './shared/error-handler.js';

export function createApp(deps: AuthDeps): Express {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', createAuthRouter(deps));
  app.use('/api/events', createEventsRouter(deps));
  app.use('/api/admin/events', createAdminEventsRouter(deps));
  app.use(errorHandler);
  return app;
}
