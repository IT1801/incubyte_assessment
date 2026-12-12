import express, { type Express } from 'express';
import { createAuthRouter } from './auth/auth.routes.js';
import type { AuthDeps } from './auth/auth.service.js';

export function createApp(deps: AuthDeps): Express {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter(deps));
  return app;
}
