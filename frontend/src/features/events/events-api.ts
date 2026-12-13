import type { ApiClient } from '../auth/api-client';
import type { UpcomingEvent } from './types';

export function fetchUpcomingEvents(apiClient: ApiClient): Promise<UpcomingEvent[]> {
  return apiClient.getJson('/api/events');
}
