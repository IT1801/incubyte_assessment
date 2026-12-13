import { act, cleanup, render, screen, within } from '@testing-library/react';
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

  it('sends a brand-new visitor whose session cannot be restored to login without a session-ended message', async () => {
    let refreshCalls = 0;
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json(
          { error: { code: 'SESSION_EXPIRED', message: 'Please sign in to continue.' } },
          { status: 401 },
        );
      }),
    );

    const router = renderAppAt('/events');

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(refreshCalls).toBe(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Your session has ended, please sign in again')).not.toBeInTheDocument();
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

  it('sends the user to login with a session-ended message when the refresh after an expired request fails', async () => {
    const sessionExpired = { error: { code: 'SESSION_EXPIRED', message: 'Please sign in to continue.' } };
    let refreshCalls = 0;
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        if (refreshCalls === 1) return HttpResponse.json({ ...registeredSession, accessToken: 'stale-token' });
        return HttpResponse.json(sessionExpired, { status: 401 });
      }),
      http.get('/api/events', () => HttpResponse.json(sessionExpired, { status: 401 })),
    );

    const router = renderAppAt('/events');

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByRole('alert')).toHaveTextContent('Your session has ended, please sign in again');
    expect(screen.queryByRole('heading', { level: 1, name: 'Events' })).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')?.textContent ?? '').not.toContain('Ana Silva');
    expect(refreshCalls).toBe(2);
  });

  it('returns the user to the exact page they were on after signing in again from the session-ended message', async () => {
    const sessionExpired = { error: { code: 'SESSION_EXPIRED', message: 'Please sign in to continue.' } };
    let refreshCalls = 0;
    const eventsAuthorizations: (string | null)[] = [];
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        if (refreshCalls === 1) return HttpResponse.json({ ...registeredSession, accessToken: 'stale-token' });
        return HttpResponse.json(sessionExpired, { status: 401 });
      }),
      http.post('/api/auth/login', () => HttpResponse.json({ ...registeredSession, accessToken: 'fresh-login-token' })),
      http.get('/api/events', ({ request }) => {
        const authorization = request.headers.get('Authorization');
        eventsAuthorizations.push(authorization);
        if (authorization === 'Bearer fresh-login-token') return HttpResponse.json([]);
        return HttpResponse.json(sessionExpired, { status: 401 });
      }),
    );
    const user = userEvent.setup();
    const router = renderAppAt('/events?page=2');
    expect(await screen.findByRole('alert')).toHaveTextContent('Your session has ended, please sign in again');

    await signInThroughLoginPage(user);

    expect(router.state.location.pathname).toBe('/events');
    expect(router.state.location.search).toBe('?page=2');
    expect(screen.queryByText('Your session has ended, please sign in again')).not.toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Ana Silva')).toBeInTheDocument();
    await vi.waitFor(() => expect(eventsAuthorizations.at(-1)).toBe('Bearer fresh-login-token'));
  });

  it('choosing Log out ends the session, shows the login screen, and forgets the old access token', async () => {
    const sessionExpired = { error: { code: 'SESSION_EXPIRED', message: 'Please sign in to continue.' } };
    let refreshCalls = 0;
    let logoutCalls = 0;
    let hasLoggedOut = false;
    const eventsAuthorizationsAfterLogout: (string | null)[] = [];
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        if (refreshCalls === 1) return HttpResponse.json({ ...registeredSession, accessToken: 'restored-access-token' });
        return HttpResponse.json(sessionExpired, { status: 401 });
      }),
      http.post('/api/auth/logout', () => {
        logoutCalls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('/api/auth/login', () => HttpResponse.json({ ...registeredSession, accessToken: 'fresh-login-token' })),
      http.get('/api/events', ({ request }) => {
        if (hasLoggedOut) eventsAuthorizationsAfterLogout.push(request.headers.get('Authorization'));
        return HttpResponse.json([]);
      }),
    );
    const user = userEvent.setup();
    const router = renderAppAt('/events');
    await screen.findByRole('heading', { level: 1, name: 'Events' });

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: /Ana Silva/ }));
    hasLoggedOut = true;
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(logoutCalls).toBe(1);
    expect(screen.queryByRole('heading', { level: 1, name: 'Events' })).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')?.textContent ?? '').not.toContain('Ana Silva');
    expect(screen.queryByText('Your session has ended, please sign in again')).not.toBeInTheDocument();

    await signInThroughLoginPage(user);

    await vi.waitFor(() => expect(eventsAuthorizationsAfterLogout.at(-1)).toBe('Bearer fresh-login-token'));
    expect(eventsAuthorizationsAfterLogout).not.toContain('Bearer restored-access-token');
    expect(logoutCalls).toBe(1);
  });

  it('reloading the page after logging out does not restore the session', async () => {
    let hasRefreshCookie = true;
    let refreshCalls = 0;
    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        if (hasRefreshCookie) return HttpResponse.json(registeredSession);
        return HttpResponse.json(
          { error: { code: 'SESSION_EXPIRED', message: 'Please sign in to continue.' } },
          { status: 401 },
        );
      }),
      http.post('/api/auth/logout', () => {
        hasRefreshCookie = false;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get('/api/events', () => HttpResponse.json([])),
    );
    const user = userEvent.setup();
    renderAppAt('/events');
    await screen.findByRole('heading', { level: 1, name: 'Events' });
    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: /Ana Silva/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }));
    await screen.findByRole('heading', { level: 1, name: 'Sign in' });

    cleanup();
    const router = renderAppAt('/events');

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByRole('heading', { level: 1, name: 'Events' })).not.toBeInTheDocument();
    expect(screen.queryByRole('banner')?.textContent ?? '').not.toContain('Ana Silva');
    expect(screen.queryByText('Your session has ended, please sign in again')).not.toBeInTheDocument();
    expect(refreshCalls).toBe(2);
  });

  it('never writes the access token to localStorage or sessionStorage, whether restored on load or from logging in', async () => {
    const restoredToken = 'restored-secret-token';
    const loginToken = 'login-secret-token';
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    let eventsAuthorization: string | null = null;
    server.use(
      http.post('/api/auth/refresh', () => HttpResponse.json({ ...registeredSession, accessToken: restoredToken }), {
        once: true,
      }),
      http.post('/api/auth/login', () => HttpResponse.json({ ...registeredSession, accessToken: loginToken })),
      http.get('/api/events', ({ request }) => {
        eventsAuthorization = request.headers.get('Authorization');
        return HttpResponse.json([]);
      }),
    );

    try {
      renderAppAt('/events');
      await screen.findByRole('heading', { level: 1, name: 'Events' });
      cleanup();
      const user = userEvent.setup();
      renderAppAt('/login');
      await screen.findByRole('heading', { level: 1, name: 'Sign in' });
      await signInThroughLoginPage(user);
      await vi.waitFor(() => expect(eventsAuthorization).toBe(`Bearer ${loginToken}`));

      const storedEntries = [localStorage, sessionStorage].flatMap((storage) =>
        Array.from({ length: storage.length }, (_, index) => {
          const key = storage.key(index) ?? '';
          return `${key}=${storage.getItem(key)}`;
        }),
      );
      const writtenEntries = setItemSpy.mock.calls.map((args) => args.join('='));
      const tokenLeaks = [...storedEntries, ...writtenEntries].filter(
        (entry) => entry.includes(restoredToken) || entry.includes(loginToken),
      );
      expect(tokenLeaks).toEqual([]);
    } finally {
      setItemSpy.mockRestore();
    }
  });
});
