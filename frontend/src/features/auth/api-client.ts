import { requestJson } from './auth-api';

export function getJson<T>(url: string, accessToken: string): Promise<T> {
  return requestJson(url, { headers: { Authorization: `Bearer ${accessToken}` } });
}
