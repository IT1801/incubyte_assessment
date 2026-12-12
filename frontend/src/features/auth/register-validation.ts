export type RegistrationInput = { name: string; email: string; password: string };
export type RegistrationErrors = Partial<Record<keyof RegistrationInput, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export function validateRegistration({ name, email, password }: RegistrationInput): RegistrationErrors {
  const errors: RegistrationErrors = {};
  if (!name.trim()) errors.name = 'Name is required';
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';
  if (password.length < MIN_PASSWORD_LENGTH) errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  return errors;
}
