import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../test/msw-server';
import { routes } from './router';

const registeredSession = {
  accessToken: 'access-token',
  user: { id: 'user-1', name: 'Ana Silva', email: 'ana@example.com', role: 'user' },
};

function renderAppAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

async function signInThroughLoginPage(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'ana@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct-horse');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('heading', { level: 1, name: 'Events' });
}

describe('app routes', () => {
  it('registering with valid details signs the user in and lands on the Events page', async () => {
    let sentBody: unknown;
    server.use(
      http.post('/api/auth/register', async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(registeredSession, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    const router = renderAppAt('/register');

    await user.type(screen.getByLabelText('Name'), 'Ana Silva');
    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct-horse');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Events' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/events');
    expect(within(screen.getByRole('banner')).getByText('Ana Silva')).toBeInTheDocument();
    expect(sentBody).toEqual({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });
  });

  it('logging in with valid credentials signs the user in and lands on the Events page', async () => {
    let sentBody: unknown;
    server.use(
      http.post('/api/auth/login', async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(registeredSession);
      }),
    );
    const user = userEvent.setup();
    const router = renderAppAt('/login');

    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct-horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Events' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/events');
    expect(within(screen.getByRole('banner')).getByText('Ana Silva')).toBeInTheDocument();
    expect(sentBody).toEqual({ email: 'ana@example.com', password: 'correct-horse' });
  });

  it('shows the register screen with the wordmark and a single page heading', () => {
    renderAppAt('/register');

    expect(screen.getAllByText('Box Office').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Create your account' })).toBeInTheDocument();
  });

  it('sends a logged-out visitor who opens the Events page to the login screen', async () => {
    const router = renderAppAt('/events');

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByRole('heading', { level: 1, name: 'Events' })).not.toBeInTheDocument();
  });

  it('sends a signed-in user who opens /login to the Events page', async () => {
    server.use(http.post('/api/auth/login', () => HttpResponse.json(registeredSession)));
    const user = userEvent.setup();
    const router = renderAppAt('/login');
    await signInThroughLoginPage(user);

    await act(() => router.navigate('/login'));

    expect(router.state.location.pathname).toBe('/events');
    expect(await screen.findByRole('heading', { level: 1, name: 'Events' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('sends a signed-in user who opens /register to the Events page', async () => {
    server.use(http.post('/api/auth/login', () => HttpResponse.json(registeredSession)));
    const user = userEvent.setup();
    const router = renderAppAt('/login');
    await signInThroughLoginPage(user);

    await act(() => router.navigate('/register'));

    expect(router.state.location.pathname).toBe('/events');
    expect(await screen.findByRole('heading', { level: 1, name: 'Events' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Create your account' }),
    ).not.toBeInTheDocument();
  });

  it('reloading the Events page keeps a signed-in user signed in by restoring the session', async () => {
    let refreshCalls = 0;
    let eventsAuthorization: string | null = null;
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json({ ...registeredSession, accessToken: 'restored-access-token' });
      }),
      http.get('/api/events', ({ request }) => {
        eventsAuthorization = request.headers.get('Authorization');
        return HttpResponse.json([]);
      }),
    );

    const router = renderAppAt('/events');

    expect(await screen.findByRole('heading', { level: 1, name: 'Events' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/events');
    expect(screen.queryByRole('heading', { level: 1, name: 'Sign in' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Ana Silva')).toBeInTheDocument();
    await vi.waitFor(() => expect(eventsAuthorization).toBe('Bearer restored-access-token'));
    expect(refreshCalls).toBe(1);
  });
});
