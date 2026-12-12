import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, MemoryRouter, Outlet, type RouteObject, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { LoginPage } from './LoginPage';
import { RedirectIfSignedIn } from './RedirectIfSignedIn';
import { RequireAuth } from './RequireAuth';
import { SessionProvider } from './SessionProvider';

function renderLoginPage() {
  return render(
    <SessionProvider>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </SessionProvider>,
  );
}

function expectLabelAboveField(labelText: string) {
  const field = screen.getByLabelText(labelText);
  const label = screen.getByText(labelText, { selector: 'label' });
  expect(label).toBeVisible();
  expect(label.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

describe('LoginPage', () => {
  it('has visible Email and Password labels above their fields and a password show/hide toggle', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    expectLabelAboveField('Email');
    expectLabelAboveField('Password');

    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
  });

  it('links to the register screen', () => {
    renderLoginPage();

    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register');
  });

  it('shows "Invalid email or password" in an alert at the top of the form when the credentials are rejected', async () => {
    server.use(
      http.post('/api/auth/login', () =>
        HttpResponse.json(
          { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
          { status: 401 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderLoginPage();

    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Invalid email or password');
    expect(alert.compareDocumentPosition(screen.getByLabelText('Email')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('disables the Sign in button while the request is in flight and re-enables it when it fails', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post('/api/auth/login', async () => {
        await held;
        return HttpResponse.json(
          { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
          { status: 401 },
        );
      }),
    );
    const user = userEvent.setup();
    renderLoginPage();

    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled());
    release();
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
});

function signInSucceeds() {
  server.use(
    http.post('/api/auth/login', () =>
      HttpResponse.json({
        accessToken: 'access-token',
        user: { id: 'user-1', name: 'Ana Silva', email: 'ana@example.com', role: 'user' },
      }),
    ),
  );
}

function createAppRouter(loginRoute: RouteObject, initialEntry: string) {
  return createMemoryRouter(
    [
      {
        element: (
          <SessionProvider>
            <Outlet />
          </SessionProvider>
        ),
        children: [
          loginRoute,
          {
            element: <RequireAuth />,
            children: [
              { path: '/events', element: <h1>Events</h1> },
              { path: '/reports', element: <h1>Reports</h1> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [initialEntry] },
  );
}

async function signInFromRedirect(router: ReturnType<typeof createMemoryRouter>) {
  const user = userEvent.setup();
  render(<RouterProvider router={router} />);

  await screen.findByRole('heading', { name: 'Sign in' });
  expect(router.state.location.pathname).toBe('/login');

  await user.type(screen.getByLabelText('Email'), 'ana@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct-horse');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('LoginPage returning to the requested page', () => {
  it('returns the user to the page they originally asked for, including its query string, after signing in', async () => {
    signInSucceeds();
    const router = createAppRouter({ path: '/login', element: <LoginPage /> }, '/reports?month=march');

    await signInFromRedirect(router);

    await screen.findByRole('heading', { level: 1, name: 'Reports' });
    expect(router.state.location.pathname).toBe('/reports');
    expect(router.state.location.search).toBe('?month=march');
  });

  it('returns the user to the requested page even though /login sends signed-in users away', async () => {
    signInSucceeds();
    const router = createAppRouter(
      { element: <RedirectIfSignedIn />, children: [{ path: '/login', element: <LoginPage /> }] },
      '/reports?month=march',
    );

    await signInFromRedirect(router);

    await screen.findByRole('heading', { level: 1, name: 'Reports' });
    expect(router.state.location.pathname).toBe('/reports');
    expect(router.state.location.search).toBe('?month=march');
  });
});
