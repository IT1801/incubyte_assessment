import { TextField } from '../../ui/TextField';

export function RegisterPage() {
  return (
    <form noValidate className="flex flex-col gap-4">
      <TextField label="Name" name="name" autoComplete="name" />
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <TextField label="Password" name="password" type="password" autoComplete="new-password" />
    </form>
  );
}
