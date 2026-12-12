import { execFile } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createDb } from '../db/client.js';
import { events } from './events.tables.js';
import { buildSampleEvents } from './sample-events.js';

const run = promisify(execFile);
const tsxBinary = resolve(import.meta.dirname, '../../../node_modules/.bin/tsx');
const seedScript = resolve(import.meta.dirname, 'seed-sample-events.ts');

const { db, pool } = createDb(TEST_DATABASE_URL);

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await resetDb(db);
  await pool.end();
});

describe('seed:events script', () => {
  it('the seed:events script stores the sample events in the database named by DATABASE_URL', async () => {
    const isolatedCwd = await mkdtemp(join(tmpdir(), 'seed-events-'));

    await run(tsxBinary, [seedScript], {
      cwd: isolatedCwd,
      env: {
        PATH: process.env.PATH,
        DATABASE_URL: TEST_DATABASE_URL,
      },
    });

    const rows = await db.select({ code: events.code }).from(events);
    const storedCodes = rows.map((row) => row.code).sort();
    const sampleCodes = buildSampleEvents(new Date())
      .map((event) => event.code)
      .sort();

    expect(storedCodes).toEqual(sampleCodes);
  }, 20_000);
});
