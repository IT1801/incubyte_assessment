import type { events } from './events.tables.js';

type NewEvent = typeof events.$inferInsert;

type SampleEntry = Omit<NewEvent, 'startsAt'> & { daysFromNow: number };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const SAMPLE_ENTRIES: readonly SampleEntry[] = [
  {
    code: 'JAZZ-NIGHT',
    name: 'Jazz Night',
    venue: 'Blue Frog, Mumbai',
    category: 'concert',
    priceMinor: 149900,
    seatsAvailable: 120,
    daysFromNow: 3,
  },
  {
    code: 'CRICKET-FINAL',
    name: 'Cricket League Final',
    venue: 'Chinnaswamy Stadium, Bengaluru',
    category: 'sports',
    priceMinor: 249900,
    seatsAvailable: 500,
    daysFromNow: 7,
  },
  {
    code: 'TECH-SUMMIT',
    name: 'Tech Summit',
    venue: 'Pragati Maidan, Delhi',
    category: 'conference',
    priceMinor: 99900,
    seatsAvailable: 200,
    daysFromNow: 10,
  },
  {
    code: 'INDIE-LIVE',
    name: 'Indie Live',
    venue: 'Hard Rock Cafe, Pune',
    category: 'concert',
    priceMinor: 79900,
    seatsAvailable: 80,
    daysFromNow: 14,
  },
  {
    code: 'HAMLET-PLAY',
    name: 'Hamlet',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'theatre',
    priceMinor: 59900,
    seatsAvailable: 150,
    daysFromNow: 21,
  },
  {
    code: 'EDM-BEACH',
    name: 'EDM on the Beach',
    venue: 'Vagator Beach, Goa',
    category: 'concert',
    priceMinor: 299900,
    seatsAvailable: 1000,
    daysFromNow: 30,
  },
  {
    code: 'IPL-OPENER',
    name: 'IPL Season Opener',
    venue: 'Wankhede Stadium, Mumbai',
    category: 'sports',
    priceMinor: 199900,
    seatsAvailable: 0,
    daysFromNow: 5,
  },
  {
    code: 'COMEDY-NIGHT',
    name: 'Stand-up Comedy Night',
    venue: 'Canvas Laugh Club, Mumbai',
    category: 'theatre',
    priceMinor: 49900,
    seatsAvailable: 60,
    daysFromNow: -7,
  },
];

function daysFrom(now: Date, days: number): Date {
  return new Date(now.getTime() + days * MS_PER_DAY);
}

export function buildSampleEvents(now: Date): NewEvent[] {
  return SAMPLE_ENTRIES.map(({ daysFromNow, ...event }) => ({
    ...event,
    startsAt: daysFrom(now, daysFromNow),
  }));
}
