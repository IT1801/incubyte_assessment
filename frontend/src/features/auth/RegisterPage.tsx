import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors(validateRegistration(readRegistration(event.currentTarget)));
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
