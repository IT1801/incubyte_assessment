import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ONE_DAY_MS, signInAs, testClock, testConfig } from '../../test/api-setup.js';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createEvent } from '../../test/factories.js';
import { createApp } from '../app.js';
import { createDb } from '../db/client.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const app = createApp({ db, clock: testClock, config: testConfig });
const now = testClock.now().getTime();

async function seedCatalogue() {
  await createEvent(db, { code: 'ROCK', name: 'Rock Night', venue: 'Arena One', category: 'concert', startsAt: new Date('2026-03-10T18:00:00.000Z'), priceMinor: 50000 });
  await createEvent(db, { code: 'JAZZ', name: 'Jazz Evening', venue: 'Blue Hall', category: 'theatre', startsAt: new Date('2026-03-15T00:00:00.000Z'), priceMinor: 100000 });
  await createEvent(db, { code: 'TECH', name: 'Tech Summit', venue: 'Rock Convention Center', category: 'conference', startsAt: new Date('2026-03-20T23:59:59.999Z'), priceMinor: 250000 });
  await createEvent(db, { code: 'CUP', name: 'Cup Final', venue: 'Arena Two', category: 'sports', startsAt: new Date('2026-04-01T12:00:00.000Z'), priceMinor: 0 });
}

async function search(query: string) {
  const user = await signInAs(db, 'user', `searcher${Math.random()}@example.com`);
  const response = await request(app).get(`/api/events/search${query}`).set('Authorization', user.authorization);
  return { status: response.status, body: response.body, codes: Array.isArray(response.body) ? response.body.map((e: { code: string }) => e.code) : [] };
}

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('GET /api/events/search', () => {
  it('filters by each parameter alone: q on name or venue ignoring case, repeatable category, inclusive date and price ranges', async () => {
    await seedCatalogue();

    const results = {
      byName: (await search('?q=jazz')).codes,
      byVenueIgnoringCase: (await search('?q=ARENA')).codes,
      byNameOrVenue: (await search('?q=rock')).codes,
      oneCategory: (await search('?category=sports')).codes,
      anyOfCategories: (await search('?category=concert&category=sports')).codes,
      fromAndTo: (await search('?from=2026-03-15&to=2026-03-20')).codes,
      fromOnly: (await search('?from=2026-03-20')).codes,
      toOnly: (await search('?to=2026-03-10')).codes,
      priceRange: (await search('?minPrice=1000&maxPrice=2500')).codes,
      minPriceOnly: (await search('?minPrice=2500')).codes,
      maxPriceOnly: (await search('?maxPrice=0')).codes,
    };

    expect(results).toEqual({
      byName: ['JAZZ'],
      byVenueIgnoringCase: ['ROCK', 'CUP'],
      byNameOrVenue: ['ROCK', 'TECH'],
      oneCategory: ['CUP'],
      anyOfCategories: ['ROCK', 'CUP'],
      fromAndTo: ['JAZZ', 'TECH'],
      fromOnly: ['TECH', 'CUP'],
      toOnly: ['ROCK'],
      priceRange: ['JAZZ', 'TECH'],
      minPriceOnly: ['TECH'],
      maxPriceOnly: ['CUP'],
    });
  });
});
