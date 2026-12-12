import { execFile } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createDb } from '../db/client.js';
import { users } from './auth.tables.js';

const run = promisify(execFile);
const tsxBinary = resolve(import.meta.dirname, '../../../node_modules/.bin/tsx');
const seedScript = resolve(import.meta.dirname, 'seed-admin.ts');

const { db, pool } = createDb(TEST_DATABASE_URL);

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('seed:admin script', () => {
  it('the seed:admin script creates the admin in the database named by DATABASE_URL', async () => {
    const isolatedCwd = await mkdtemp(join(tmpdir(), 'seed-admin-'));

    await run(tsxBinary, [seedScript], {
      cwd: isolatedCwd,
      env: {
        PATH: process.env.PATH,
        DATABASE_URL: TEST_DATABASE_URL,
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-secret-pass',
        ADMIN_NAME: 'Asha Admin',
      },
    });

    const rows = await db.select({ email: users.email, name: users.name, role: users.role }).from(users);

    expect(rows).toEqual([{ email: 'admin@example.com', name: 'Asha Admin', role: 'admin' }]);
  }, 20_000);

  it('the seed:admin script exits with a failure naming each missing variable and creates no account', async () => {
    const isolatedCwd = await mkdtemp(join(tmpdir(), 'seed-admin-'));

    const failure = await run(tsxBinary, [seedScript], {
      cwd: isolatedCwd,
      env: {
        PATH: process.env.PATH,
        DATABASE_URL: TEST_DATABASE_URL,
        ADMIN_EMAIL: 'admin@example.com',
      },
    }).then(
      () => ({ code: 0, stderr: '' }),
      (error: { code: number; stderr: string }) => error,
    );

    const rows = await db.select({ id: users.id }).from(users);

    expect({
      exitedWithFailure: failure.code !== 0,
      namesPassword: failure.stderr.includes('ADMIN_PASSWORD'),
      namesName: failure.stderr.includes('ADMIN_NAME'),
      accountCount: rows.length,
    }).toEqual({ exitedWithFailure: true, namesPassword: true, namesName: true, accountCount: 0 });
  }, 20_000);

  it('the seed:admin script exits with a failure naming DATABASE_URL when it is not set', async () => {
    const isolatedCwd = await mkdtemp(join(tmpdir(), 'seed-admin-'));

    const failure = await run(tsxBinary, [seedScript], {
      cwd: isolatedCwd,
      env: {
        PATH: process.env.PATH,
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-secret-pass',
        ADMIN_NAME: 'Asha Admin',
      },
    }).then(
      () => ({ code: 0, stderr: '' }),
      (error: { code: number; stderr: string }) => error,
    );

    expect({
      exitedWithFailure: failure.code !== 0,
      namesDatabaseUrl: failure.stderr.includes('DATABASE_URL'),
    }).toEqual({ exitedWithFailure: true, namesDatabaseUrl: true });
  }, 20_000);
});
