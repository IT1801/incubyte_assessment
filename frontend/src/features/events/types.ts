export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export type UpcomingEvent = {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  price: number;
  seatsAvailable: number;
};
