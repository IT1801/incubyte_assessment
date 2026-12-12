import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { LoginPage } from './LoginPage';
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
});
