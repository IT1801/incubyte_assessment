import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';
import { ApiError, login } from './auth-api';
import { useSession } from './SessionProvider';

function readCredentials(form: HTMLFormElement) {
  const data = new FormData(form);
  return {
    email: String(data.get('email') ?? ''),
    password: String(data.get('password') ?? ''),
  };
}

const DEFAULT_RETURN_PATH = '/events';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function stringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function returnPathFrom(state: unknown): string {
  if (!isRecord(state) || !isRecord(state.from)) return DEFAULT_RETURN_PATH;
  const { pathname, search, hash } = state.from;
  if (typeof pathname !== 'string') return DEFAULT_RETURN_PATH;
  return pathname + stringOrEmpty(search) + stringOrEmpty(hash);
}

export function LoginPage() {
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { signIn } = useSession();
  const navigate = useNavigate();
  const location = useLocation();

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
      {formError && <Alert>{formError}</Alert>}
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
