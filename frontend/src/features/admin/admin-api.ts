import type { ApiClient } from '../auth/api-client';

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export type AdminEvent = {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  price: number;
  seatsAvailable: number;
  isPast: boolean;
};

export function fetchAdminEvents(apiClient: ApiClient): Promise<AdminEvent[]> {
  return apiClient.getJson('/api/admin/events');
}

export type EventDetails = {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  price: number;
};

export type NewEventInput = EventDetails & { seatsAvailable: number };

export function createEvent(apiClient: ApiClient, input: NewEventInput): Promise<AdminEvent> {
  return apiClient.postJson('/api/events', input);
}

export function updateEvent(apiClient: ApiClient, eventId: string, details: EventDetails): Promise<AdminEvent> {
  return apiClient.putJson(`/api/events/${eventId}`, details);
}

export function addSeats(apiClient: ApiClient, eventId: string, seats: number): Promise<AdminEvent> {
  return apiClient.postJson(`/api/events/${eventId}/add-seats`, { seats });
}

export function deleteEvent(apiClient: ApiClient, eventId: string): Promise<void> {
  return apiClient.deleteResource(`/api/events/${eventId}`);
}
