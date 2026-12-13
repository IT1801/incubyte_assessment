import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';
import { ApiError, login } from './auth-api';
import { returnPathFrom } from './return-path';
import { useSession } from './SessionProvider';

const SESSION_ENDED_MESSAGE = 'Your session has ended, please sign in again';

function hasSessionEnded(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'sessionEnded' in state && state.sessionEnded === true;
}

function readCredentials(form: HTMLFormElement) {
  const data = new FormData(form);
  return {
    email: String(data.get('email') ?? ''),
    password: String(data.get('password') ?? ''),
  };
}

export function LoginPage() {
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { signIn } = useSession();
  const navigate = useNavigate();
  const location = useLocation();

  const alertMessage = formError ?? (hasSessionEnded(location.state) ? SESSION_ENDED_MESSAGE : null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const credentials = readCredentials(event.currentTarget);
    setFormError(null);
    setIsSubmitting(true);
    try {
      signIn(await login(credentials));
      navigate(returnPathFrom(location.state), { replace: true });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-bold">Sign in</h1>
      {alertMessage && <Alert>{alertMessage}</Alert>}
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <PasswordField label="Password" name="password" autoComplete="current-password" />
      <Button type="submit" disabled={isSubmitting}>
        Sign in
      </Button>
      <p className="text-sm text-text-muted">
        New here?{' '}
        <Link to="/register" className="text-primary underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
