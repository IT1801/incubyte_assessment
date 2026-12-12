export type Role = 'user' | 'admin';

export type User = { id: string; name: string; email: string; role: Role };

export type AuthSession = { accessToken: string; user: User };

export type ApiErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };
