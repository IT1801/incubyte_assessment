import type { RegistrationInput } from './register-validation';
import type { ApiErrorBody, AuthSession } from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function register(input: RegistrationInput): Promise<AuthSession> {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await toApiError(response);
  return response.json();
}

const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  if (!isApiErrorBody(body)) return new ApiError(response.status, 'UNEXPECTED_RESPONSE', GENERIC_ERROR_MESSAGE);
  const { error } = body;
  return new ApiError(response.status, error.code, error.message, error.fields);
}

function isApiErrorBody(body: unknown): body is ApiErrorBody {
  return typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'object';
}
