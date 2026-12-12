import { describe, expect, it } from 'vitest';
import { CATEGORIES } from './category.js';
import { buildSampleEvents } from './sample-events.js';

const now = new Date('2026-03-01T10:00:00Z');

describe('buildSampleEvents', () => {
  it('builds between 6 and 8 events that start after now', () => {
    const upcoming = buildSampleEvents(now).filter((event) => event.startsAt > now);

    expect(upcoming.length).toBeGreaterThanOrEqual(6);
    expect(upcoming.length).toBeLessThanOrEqual(8);
  });

  it('covers all four categories among the upcoming events', () => {
    const upcoming = buildSampleEvents(now).filter((event) => event.startsAt > now);

    expect(new Set(upcoming.map((event) => event.category))).toEqual(new Set(CATEGORIES));
  });

  it('includes exactly one event that has already started', () => {
    const past = buildSampleEvents(now).filter((event) => event.startsAt < now);

    expect(past).toHaveLength(1);
  });

  it('includes exactly one sold-out event, and it is upcoming', () => {
    const soldOut = buildSampleEvents(now).filter((event) => event.seatsAvailable === 0);

    expect(soldOut.map((event) => event.startsAt > now)).toEqual([true]);
  });

  it('dates every event relative to now', () => {
    const tenDaysMs = 10 * 24 * 60 * 60 * 1000;
    const later = new Date(now.getTime() + tenDaysMs);

    const shiftedEarlier = buildSampleEvents(now).map((event) => [
      event.code,
      event.startsAt.getTime() + tenDaysMs,
    ]);
    const builtLater = buildSampleEvents(later).map((event) => [
      event.code,
      event.startsAt.getTime(),
    ]);

    expect(builtLater).toEqual(shiftedEarlier);
  });
});
