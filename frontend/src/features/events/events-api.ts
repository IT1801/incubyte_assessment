import { getJson } from '../auth/api-client';
import type { UpcomingEvent } from './types';

export function fetchUpcomingEvents(accessToken: string): Promise<UpcomingEvent[]> {
  return getJson('/api/events', accessToken);
}
