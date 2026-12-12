import { render, screen } from '@testing-library/react';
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
});
