import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { RegisterPage } from './RegisterPage';
import { SessionProvider } from './SessionProvider';

function renderRegisterPage() {
  return render(
    <SessionProvider>
      <MemoryRouter>
        <RegisterPage />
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

async function submitRegistration(fields: { name?: string; email?: string; password?: string }) {
  const user = userEvent.setup();
  if (fields.name) await user.type(screen.getByLabelText('Name'), fields.name);
  if (fields.email) await user.type(screen.getByLabelText('Email'), fields.email);
  if (fields.password) await user.type(screen.getByLabelText('Password'), fields.password);
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('RegisterPage', () => {
  it('has visible Name, Email and Password labels placed above their fields', () => {
    renderRegisterPage();

    expectLabelAboveField('Name');
    expectLabelAboveField('Email');
    expectLabelAboveField('Password');
  });

  it('has a password show/hide toggle whose accessible label names the action', async () => {
    const user = userEvent.setup();
    renderRegisterPage();
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('shows an inline error under Name when the name is blank', async () => {
    renderRegisterPage();

    await submitRegistration({ name: '   ', email: 'ana@example.com', password: 'correct-horse' });

    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Name is required');
  });

  it('shows an inline error under Email when the email is not a valid address', async () => {
    renderRegisterPage();

    await submitRegistration({ name: 'Ana Silva', email: 'ana.example.com', password: 'correct-horse' });

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address');
  });

  it('shows an inline error under Password when the password is shorter than 8 characters', async () => {
    renderRegisterPage();

    await submitRegistration({ name: 'Ana Silva', email: 'ana@example.com', password: '1234567' });

    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Password must be at least 8 characters');
  });

  it('marks a field with an error as invalid and shows the error with an icon and text', async () => {
    renderRegisterPage();

    await submitRegistration({ name: '   ', email: 'ana@example.com', password: 'correct-horse' });

    const name = screen.getByLabelText('Name');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid', 'true');
    const error = screen.getByText('Name is required');
    expect(error.closest('[id]')?.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('shows "Email already registered" under Email when the API reports the email is taken', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json(
          {
            error: {
              code: 'EMAIL_TAKEN',
              message: 'Email already registered',
              fields: { email: 'Email already registered' },
            },
          },
          { status: 409 },
        ),
      ),
    );
    renderRegisterPage();

    await submitRegistration({ name: 'Ana Silva', email: 'Ana@Example.com', password: 'correct-horse' });

    expect(await screen.findByText('Email already registered')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Email already registered');
  });

  it('shows a form-level alert when the API fails without field errors', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } },
          { status: 500 },
        ),
      ),
    );
    renderRegisterPage();

    await submitRegistration({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again.');
  });

  it('shows a form-level alert when the server cannot be reached', async () => {
    server.use(http.post('/api/auth/register', () => HttpResponse.error()));
    renderRegisterPage();

    await submitRegistration({ name: 'Ana Silva', email: 'ana@example.com', password: 'correct-horse' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server. Check your connection and try again.');
  });

  it('links back to the login screen', () => {
    renderRegisterPage();

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });
});
