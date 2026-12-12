import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';

type FieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const [errors, setErrors] = useState<FieldErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '');
    const email = String(form.get('email') ?? '');
    const fieldErrors: FieldErrors = {};
    if (!name.trim()) fieldErrors.name = 'Name is required';
    if (!EMAIL_PATTERN.test(email.trim())) fieldErrors.email = 'Enter a valid email address';
    if (String(form.get('password') ?? '').length < 8) fieldErrors.password = 'Password must be at least 8 characters';
    setErrors(fieldErrors);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <TextField label="Name" name="name" autoComplete="name" error={errors.name} />
      <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
      <PasswordField label="Password" name="password" autoComplete="new-password" error={errors.password} />
      <Button type="submit">Create account</Button>
    </form>
  );
}
