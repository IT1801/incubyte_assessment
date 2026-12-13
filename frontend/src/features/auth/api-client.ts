import { ApiError, requestJson } from './auth-api';
import type { AuthSession } from './types';

type ApiClientOptions = {
  refresh: () => Promise<AuthSession>;
  onRefreshed: (session: AuthSession) => void;
  onSessionEnded: () => void;
};

export type ApiClient = {
  setAccessToken(token: string | null): void;
  getJson<T>(url: string): Promise<T>;
  postJson<T>(url: string, body?: unknown): Promise<T>;
  putJson<T>(url: string, body: unknown): Promise<T>;
};

export function createApiClient({ refresh, onRefreshed, onSessionEnded }: ApiClientOptions): ApiClient {
  let accessToken: string | null = null;
  let refreshInFlight: Promise<void> | null = null;

  function refreshAccessToken(): Promise<void> {
    refreshInFlight ??= refresh()
      .then(storeRefreshedSession, endSessionIfRejected)
      .finally(() => {
        refreshInFlight = null;
      });
    return refreshInFlight;
  }

  function storeRefreshedSession(session: AuthSession) {
    accessToken = session.accessToken;
    onRefreshed(session);
  }

  function endSessionIfRejected(error: unknown): never {
    if (isExpiredToken(error)) onSessionEnded();
    throw error;
  }

  function sendAuthorized<T>(url: string, init: RequestInit = {}): Promise<T> {
    return requestJson(url, { ...init, headers: { ...init.headers, ...authorizationHeaders(accessToken) } });
  }

  async function sendWithRefresh<T>(url: string, init?: RequestInit): Promise<T> {
    try {
      return await sendAuthorized<T>(url, init);
    } catch (error) {
      if (!isExpiredToken(error)) throw error;
      await refreshAccessToken();
      return sendAuthorized<T>(url, init);
    }
  }

  return {
    setAccessToken(token) {
      accessToken = token;
    },
    getJson<T>(url: string): Promise<T> {
      return sendWithRefresh<T>(url);
    },
    postJson<T>(url: string, body?: unknown): Promise<T> {
      return sendWithRefresh<T>(url, jsonRequest('POST', body ?? {}));
    },
    putJson<T>(url: string, body: unknown): Promise<T> {
      return sendWithRefresh<T>(url, jsonRequest('PUT', body));
    },
  };
}

function jsonRequest(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

function isExpiredToken(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

function authorizationHeaders(accessToken: string | null): HeadersInit {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}
