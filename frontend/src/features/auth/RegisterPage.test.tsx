import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RegisterPage } from './RegisterPage';

function renderRegisterPage() {
  return render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  );
}

function expectLabelAboveField(labelText: string) {
  const field = screen.getByLabelText(labelText);
  const label = screen.getByText(labelText, { selector: 'label' });
  expect(label).toBeVisible();
  expect(label.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
});
