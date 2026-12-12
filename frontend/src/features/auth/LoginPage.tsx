import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../ui/Button';
import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';
import { login } from './auth-api';
import { useSession } from './SessionProvider';

function readCredentials(form: HTMLFormElement) {
  const data = new FormData(form);
  return {
    email: String(data.get('email') ?? ''),
    password: String(data.get('password') ?? ''),
  };
}

export function LoginPage() {
  const { signIn } = useSession();
  const navigate = useNavigate();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signIn(await login(readCredentials(event.currentTarget)));
    navigate('/events', { replace: true });
  }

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
