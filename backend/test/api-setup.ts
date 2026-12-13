import { issueAccessToken } from '../src/auth/access-tokens.js';
import { users } from '../src/auth/auth.tables.js';
import { parseConfig } from '../src/config.js';
import type { Db } from '../src/db/client.js';
import { fixedClock } from '../src/shared/clock.js';
import { TEST_DATABASE_URL } from './db.js';

export const testConfig = parseConfig({
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_SECRET: 'test-secret-'.padEnd(32, 'x'),
});

export const testClock = fixedClock(new Date('2026-03-01T10:00:00Z'));

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export async function signInAs(db: Db, role: 'user' | 'admin', email = `${role}@example.com`) {
  const [user] = await db
    .insert(users)
    .values({ name: `Test ${role}`, email, passwordHash: 'not-a-real-hash', role })
    .returning();
  if (!user) throw new Error('User insert returned no row');
  const accessToken = await issueAccessToken({ userId: user.id, role }, testConfig.JWT_SECRET, testClock);
  return { id: user.id, authorization: `Bearer ${accessToken}` };
}
