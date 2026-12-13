import type { ApiClient } from '../auth/api-client';
import { countActiveFilters, toSearchParams, type EventFilters } from './filters';
import type { UpcomingEvent } from './types';

export function fetchEvents(apiClient: ApiClient, filters: EventFilters): Promise<UpcomingEvent[]> {
  if (countActiveFilters(filters) === 0) return apiClient.getJson('/api/events');
  return apiClient.getJson(`/api/events/search?${toSearchParams(filters)}`);
}
