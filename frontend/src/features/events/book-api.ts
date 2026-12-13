import type { ApiClient } from '../auth/api-client';

export type Booking = {
  id: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed';
};

export function bookTickets(apiClient: ApiClient, eventId: string, tickets: number): Promise<Booking> {
  return apiClient.postJson(`/api/events/${eventId}/book`, { tickets });
}
