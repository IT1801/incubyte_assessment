import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alert } from './Alert';

describe('Alert', () => {
  it('shows its message in a role="alert" banner with a decorative icon', () => {
    render(<Alert>Invalid email or password</Alert>);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Invalid email or password');
    expect(alert.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
  });
});
