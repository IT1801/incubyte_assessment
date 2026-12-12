import { execFile } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createEvent } from '../../test/factories.js';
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

async function runSeed(): Promise<number> {
  const isolatedCwd = await mkdtemp(join(tmpdir(), 'seed-events-'));
  try {
    await run(tsxBinary, [seedScript], {
      cwd: isolatedCwd,
      env: {
        PATH: process.env.PATH,
        DATABASE_URL: TEST_DATABASE_URL,
      },
    });
    return 0;
  } catch (error) {
    return (error as { code?: number }).code ?? 1;
  }
}

describe('seed:events script', () => {
  it('the seed:events script stores the sample events in the database named by DATABASE_URL', async () => {
    await runSeed();

    const rows = await db.select({ code: events.code }).from(events);
    const storedCodes = rows.map((row) => row.code).sort();
    const sampleCodes = buildSampleEvents(new Date())
      .map((event) => event.code)
      .sort();

    expect(storedCodes).toEqual(sampleCodes);
  }, 20_000);

  it('running seed:events again adds no event whose code already exists and leaves existing events untouched', async () => {
    const sampleEvents = buildSampleEvents(new Date());
    const existingCode = sampleEvents[0]?.code;
    if (!existingCode) throw new Error('Expected at least one sample event');
    await createEvent(db, { code: existingCode, name: 'Existing Show' });

    const exitCodes = [await runSeed(), await runSeed()];

    const rows = await db
      .select({ code: events.code, name: events.name })
      .from(events);
    const existingRow = rows.find((row) => row.code === existingCode);

    expect({
      exitCodes,
      storedCount: rows.length,
      existingName: existingRow?.name,
    }).toEqual({
      exitCodes: [0, 0],
      storedCount: sampleEvents.length,
      existingName: 'Existing Show',
    });
  }, 30_000);
});
