import type { RegistrationInput } from './register-validation';
import type { ApiErrorBody, AuthSession } from './types';

const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';
const NETWORK_ERROR_MESSAGE = 'Could not reach the server. Check your connection and try again.';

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

export function register(input: RegistrationInput): Promise<AuthSession> {
  return postJson('/api/auth/register', input);
}

export function login(input: { email: string; password: string }): Promise<AuthSession> {
  return postJson('/api/auth/login', input);
}

export function refresh(): Promise<AuthSession> {
  return requestJson('/api/auth/refresh', { method: 'POST' });
}

export async function logout(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' });
}

function postJson<T>(url: string, body: unknown): Promise<T> {
  return requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function requestJson<T>(url: string, init: RequestInit): Promise<T> {
  const response = await request(url, init);
  return response.json();
}

export async function requestNoContent(url: string, init: RequestInit): Promise<void> {
  await request(url, init);
}

async function request(url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, init).catch(() => {
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK_ERROR_MESSAGE);
  });
  if (!response.ok) throw await toApiError(response);
  return response;
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  if (!isApiErrorBody(body)) return new ApiError(response.status, 'UNEXPECTED_RESPONSE', GENERIC_ERROR_MESSAGE);
  const { error } = body;
  return new ApiError(response.status, error.code, error.message, error.fields);
}

function isApiErrorBody(body: unknown): body is ApiErrorBody {
  return typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'object';
}
