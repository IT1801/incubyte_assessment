import type { UpcomingEvent } from './types';

export async function fetchUpcomingEvents(): Promise<UpcomingEvent[]> {
  const response = await fetch('/api/events');
  return response.json();
}
