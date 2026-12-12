import { useState, type FormEvent } from 'react';
import { CircleAlert } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '../../ui/Button';
import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';
import { ApiError, register } from './auth-api';
import { useSession } from './SessionProvider';
import { validateRegistration, type RegistrationErrors, type RegistrationInput } from './register-validation';

function readRegistration(form: HTMLFormElement): RegistrationInput {
  const data = new FormData(form);
  return {
    name: String(data.get('name') ?? ''),
    email: String(data.get('email') ?? ''),
    password: String(data.get('password') ?? ''),
  };
}

export function RegisterPage() {
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const { signIn } = useSession();
  const navigate = useNavigate();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const registration = readRegistration(event.currentTarget);
    const fieldErrors = validateRegistration(registration);
    setErrors(fieldErrors);
    setFormError(null);
    if (Object.keys(fieldErrors).length > 0) return;
    try {
      signIn(await register(registration));
      navigate('/events', { replace: true });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (Object.keys(error.fields).length > 0) setErrors(error.fields);
      else setFormError(error.message);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h1 className="font-display text-3xl font-bold">Create your account</h1>
      {formError && (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-error-bg p-3 text-sm text-error">
          <CircleAlert aria-hidden="true" size={20} className="shrink-0" />
          <span>{formError}</span>
        </p>
      )}
      <TextField label="Name" name="name" autoComplete="name" error={errors.name} />
      <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
      <PasswordField label="Password" name="password" autoComplete="new-password" error={errors.password} />
      <Button type="submit">Create account</Button>
    </form>
  );
}
