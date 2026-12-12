import { PasswordField } from '../../ui/PasswordField';
import { TextField } from '../../ui/TextField';

export function RegisterPage() {
  return (
    <form noValidate className="flex flex-col gap-4">
      <TextField label="Name" name="name" autoComplete="name" />
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <PasswordField label="Password" name="password" autoComplete="new-password" />
    </form>
  );
}
