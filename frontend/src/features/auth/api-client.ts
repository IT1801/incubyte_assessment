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
};

export function createApiClient({ refresh, onRefreshed, onSessionEnded }: ApiClientOptions): ApiClient {
  let accessToken: string | null = null;
  let refreshInFlight: Promise<void> | null = null;

  function refreshAccessToken(): Promise<void> {
    refreshInFlight ??= refresh()
      .then(storeRefreshedSession, endSession)
      .finally(() => {
        refreshInFlight = null;
      });
    return refreshInFlight;
  }

  function storeRefreshedSession(session: AuthSession) {
    accessToken = session.accessToken;
    onRefreshed(session);
  }

  function endSession(error: unknown): never {
    onSessionEnded();
    throw error;
  }

  function sendAuthorized<T>(url: string): Promise<T> {
    return requestJson(url, { headers: authorizationHeaders(accessToken) });
  }

  return {
    setAccessToken(token) {
      accessToken = token;
    },
    async getJson<T>(url: string): Promise<T> {
      try {
        return await sendAuthorized<T>(url);
      } catch (error) {
        if (!isExpiredToken(error)) throw error;
        await refreshAccessToken();
        return sendAuthorized<T>(url);
      }
    },
  };
}

function isExpiredToken(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

function authorizationHeaders(accessToken: string | null): HeadersInit {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export function getJson<T>(url: string, accessToken: string): Promise<T> {
  return requestJson(url, { headers: authorizationHeaders(accessToken) });
}
