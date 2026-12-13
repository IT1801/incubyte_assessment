import { http, HttpResponse, type RequestHandler } from 'msw';

export const handlers: RequestHandler[] = [
  http.get('/api/events', () => HttpResponse.json([])),
  http.post('/api/auth/refresh', () =>
    HttpResponse.json({ error: { code: 'SESSION_EXPIRED', message: 'Please sign in to continue.' } }, { status: 401 }),
  ),
];
