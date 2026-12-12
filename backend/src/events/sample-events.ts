import type { events } from "./events.tables.js";

type NewEvent = typeof events.$inferInsert;

type SampleEntry = Omit<NewEvent, "startsAt"> & { daysFromNow: number };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const SAMPLE_ENTRIES: readonly SampleEntry[] = [
  {
    code: "JAZZ-NIGHT",
    name: "Jazz Night",
    venue: "Blue Frog, Mumbai",
    category: "concert",
    priceMinor: 149900,
    seatsAvailable: 120,
    daysFromNow: 3,
  },
  {
    code: "ROCK-FEST",
    name: "Rock Fest",
    venue: "Palace Grounds, Bengaluru",
    category: "concert",
    priceMinor: 249900,
    seatsAvailable: 500,
    daysFromNow: 7,
  },
  {
    code: "SUFI-EVENING",
    name: "Sufi Evening",
    venue: "Siri Fort Auditorium, Delhi",
    category: "concert",
    priceMinor: 99900,
    seatsAvailable: 200,
    daysFromNow: 10,
  },
  {
    code: "INDIE-LIVE",
    name: "Indie Live",
    venue: "Hard Rock Cafe, Pune",
    category: "concert",
    priceMinor: 79900,
    seatsAvailable: 80,
    daysFromNow: 14,
  },
  {
    code: "CLASSICAL-RAGA",
    name: "Classical Raga Recital",
    venue: "NCPA, Mumbai",
    category: "concert",
    priceMinor: 59900,
    seatsAvailable: 150,
    daysFromNow: 21,
  },
  {
    code: "EDM-BEACH",
    name: "EDM on the Beach",
    venue: "Vagator Beach, Goa",
    category: "concert",
    priceMinor: 299900,
    seatsAvailable: 1000,
    daysFromNow: 30,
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
