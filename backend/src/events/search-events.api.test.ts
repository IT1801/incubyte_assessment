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

  it('combines all filters with AND, returns only upcoming non-deleted events soonest first with ties by name, and treats % literally', async () => {
    await seedCatalogue();
    await createEvent(db, { code: 'OLD', name: 'Old Rock Show', startsAt: new Date(now - ONE_DAY_MS) });
    await createEvent(db, { code: 'GONE', name: 'Gone Rock Show', startsAt: new Date(now + ONE_DAY_MS), deletedAt: new Date(now) });
    const sameStart = new Date('2026-05-01T10:00:00.000Z');
    await createEvent(db, { code: 'ZED', name: 'Zed 100% Fest', startsAt: sameStart });
    await createEvent(db, { code: 'ABE', name: 'Abe Fest', startsAt: sameStart });

    const results = {
      everythingCombined: (await search('?q=rock&category=concert&category=conference&from=2026-03-01&to=2026-03-12&minPrice=100&maxPrice=600')).codes,
      oneFilterFails: (await search('?q=rock&category=sports')).codes,
      pastFromDoesNotBringBackPastEvents: (await search('?from=2020-01-01&q=rock')).codes,
      orderedByStartThenName: (await search('?from=2026-05-01')).codes,
      percentIsLiteral: (await search('?q=%25')).codes,
    };

    expect(results).toEqual({
      everythingCombined: ['ROCK'],
      oneFilterFails: [],
      pastFromDoesNotBringBackPastEvents: ['ROCK', 'TECH'],
      orderedByStartThenName: ['ABE', 'ZED'],
      percentIsLiteral: ['ZED'],
    });
  });

  it('rejects invalid parameters with 400 VALIDATION_FAILED, and with no parameters returns the same as the upcoming list', async () => {
    await seedCatalogue();
    const invalid: Array<[string, string]> = [
      ['?from=not-a-date', 'from'],
      ['?to=2026-13-45', 'to'],
      ['?category=party', 'category'],
      ['?category=concert&category=party', 'category'],
      ['?minPrice=-1', 'minPrice'],
      ['?maxPrice=abc', 'maxPrice'],
      ['?minPrice=10.123', 'minPrice'],
      ['?minPrice=500&maxPrice=100', 'minPrice'],
    ];

    const rejected = [];
    for (const [query] of invalid) {
      const { status, body } = await search(query);
      rejected.push({ query, status, code: body.error?.code, fields: Object.keys(body.error?.fields ?? {}) });
    }
    const user = await signInAs(db, 'user');
    const upcoming = await request(app).get('/api/events').set('Authorization', user.authorization);
    const noParams = await search('');
    const anonymous = await request(app).get('/api/events/search');

    expect(rejected).toEqual(
      invalid.map(([query, field]) => ({ query, status: 400, code: 'VALIDATION_FAILED', fields: [field] })),
    );
    expect(noParams.body).toEqual(upcoming.body);
    expect(noParams.codes).toEqual(['ROCK', 'JAZZ', 'TECH', 'CUP']);
    expect([anonymous.status, anonymous.body.error.code]).toEqual([401, 'SESSION_EXPIRED']);
  });
});
