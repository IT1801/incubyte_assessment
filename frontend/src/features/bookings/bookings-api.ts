import type { ApiClient } from '../auth/api-client';

export type BookingEvent = {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: 'concert' | 'conference' | 'sports' | 'theatre';
  startsAt: string;
};

export type MyBooking = {
  id: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  cancelReason: string | null;
  event: BookingEvent;
};

export function fetchMyBookings(apiClient: ApiClient): Promise<MyBooking[]> {
  return apiClient.getJson('/api/bookings/me');
}
