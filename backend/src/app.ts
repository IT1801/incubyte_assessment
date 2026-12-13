import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { createBookEventRouter, createMyBookingsRouter } from './bookings/bookings.routes.js';
import { cancelBookingsOfDeletedEvent } from './bookings/bookings.service.js';
import { createAuthRouter } from './auth/auth.routes.js';
import type { AuthDeps } from './auth/auth.service.js';
import type { OnEventDeleted } from './events/events.service.js';
import { createAdminEventsRouter, createEventsRouter } from './events/events.routes.js';
import { errorHandler } from './shared/error-handler.js';

export type AppDeps = AuthDeps & { onEventDeleted?: OnEventDeleted };

export function createApp({ onEventDeleted = cancelBookingsOfDeletedEvent, ...authDeps }: AppDeps): Express {
  const deps = { ...authDeps, onEventDeleted };
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', createAuthRouter(authDeps));
  app.use('/api/events', createEventsRouter(deps));
  app.use('/api/events', createBookEventRouter(authDeps));
  app.use('/api/bookings', createMyBookingsRouter(authDeps));
  app.use('/api/admin/events', createAdminEventsRouter(deps));
  app.use(errorHandler);
  return app;
}
