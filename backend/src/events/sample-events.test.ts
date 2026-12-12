import { describe, expect, it } from 'vitest';
import { buildSampleEvents } from './sample-events.js';

const now = new Date('2026-03-01T10:00:00Z');

describe('buildSampleEvents', () => {
  it('builds between 6 and 8 events that start after now', () => {
    const upcoming = buildSampleEvents(now).filter((event) => event.startsAt > now);

    expect(upcoming.length).toBeGreaterThanOrEqual(6);
    expect(upcoming.length).toBeLessThanOrEqual(8);
  });
});
