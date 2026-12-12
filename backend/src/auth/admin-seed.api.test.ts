import { decodeJwt } from 'jose';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDb, TEST_DATABASE_URL } from '../../test/db.js';
import { createApp } from '../app.js';
import { parseConfig } from '../config.js';
import { createDb } from '../db/client.js';
import { fixedClock } from '../shared/clock.js';
import { seedAdmin } from './admin-seed.js';
import { users } from './auth.tables.js';

const { db, pool } = createDb(TEST_DATABASE_URL);
const config = parseConfig({ DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'test-secret-'.padEnd(32, 'x') });
const clock = fixedClock(new Date('2026-03-01T10:00:00Z'));
const app = createApp({ db, clock, config });
const adminEnv = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'admin-secret-pass', ADMIN_NAME: 'Asha Admin' };

beforeEach(async () => {
  await resetDb(db);
});

afterAll(async () => {
  await pool.end();
});

describe('seedAdmin', () => {
  it('creates an admin account that can log in with the configured credentials', async () => {
    await seedAdmin(db, adminEnv);

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin-secret-pass' });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: 'Asha Admin',
      email: 'admin@example.com',
      role: 'admin',
    });
    expect(decodeJwt(response.body.accessToken).role).toBe('admin');
  });

  it('creates no second account when run again', async () => {
    await seedAdmin(db, adminEnv);
    await seedAdmin(db, adminEnv);

    const rows = await db.select({ email: users.email, role: users.role }).from(users);

    expect(rows).toEqual([{ email: 'admin@example.com', role: 'admin' }]);
  });
});
