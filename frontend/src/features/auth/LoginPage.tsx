import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../ui/Button';
import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';

function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
}

export function LoginPage() {
  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-bold">Sign in</h1>
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <PasswordField label="Password" name="password" autoComplete="current-password" />
      <Button type="submit">Sign in</Button>
      <p className="text-sm text-text-muted">
        New here?{' '}
        <Link to="/register" className="text-primary underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
