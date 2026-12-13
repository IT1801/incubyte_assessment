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

function refreshCookieFrom(response: request.Response): string | undefined {
  return response.get('Set-Cookie')?.find((cookie) => cookie.startsWith('refresh_token='));
}

function refreshTokenValueFrom(response: request.Response): string {
  const [nameAndValue = ''] = refreshCookieFrom(response)?.split(';') ?? [];
  return decodeURIComponent(nameAndValue.slice('refresh_token='.length));
}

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

  it('makes an existing account with the admin email (in any case) an admin and resets its password', async () => {
    const registration = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Old Name', email: 'Admin@Example.com', password: 'old-password-123' });
    const existingId = registration.body.user.id;

    await seedAdmin(db, adminEnv);

    const newPasswordLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin-secret-pass' });
    const oldPasswordLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'old-password-123' });
    const rows = await db.select({ id: users.id }).from(users);

    expect({
      newPasswordStatus: newPasswordLogin.status,
      userId: newPasswordLogin.body.user?.id,
      role: newPasswordLogin.body.user?.role,
      oldPasswordStatus: oldPasswordLogin.status,
      userCount: rows.length,
    }).toEqual({
      newPasswordStatus: 200,
      userId: existingId,
      role: 'admin',
      oldPasswordStatus: 401,
      userCount: 1,
    });
  });

  it("ends every existing session of an account it takes over, leaving other users' sessions working", async () => {
    const takenOver = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Old Name', email: 'admin@example.com', password: 'old-password-123' });
    const bystander = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ben Okafor', email: 'ben@example.com', password: 'battery-staple' });

    await seedAdmin(db, { ...adminEnv, ADMIN_EMAIL: 'ADMIN@EXAMPLE.COM' });

    const refreshWith = async (registration: request.Response) => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', `refresh_token=${refreshTokenValueFrom(registration)}`);
      return { status: response.status, body: response.body, refreshCookieSet: refreshCookieFrom(response) !== undefined };
    };

    expect({
      takenOverSession: await refreshWith(takenOver),
      bystanderSessionStatus: (await refreshWith(bystander)).status,
    }).toEqual({
      takenOverSession: {
        status: 401,
        body: { error: { code: 'SESSION_EXPIRED', message: expect.any(String) } },
        refreshCookieSet: false,
      },
      bystanderSessionStatus: 200,
    });
  });

  it('stops with an error naming each missing variable and changes no accounts', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana Silva', email: 'admin@example.com', password: 'old-password-123' });

    const failure = seedAdmin(db, { ADMIN_EMAIL: 'admin@example.com' });

    await expect(failure).rejects.toThrow(/ADMIN_PASSWORD/);
    await expect(failure).rejects.toThrow(/ADMIN_NAME/);
    const message = await failure.catch((error: Error) => error.message);
    expect(message).not.toContain('ADMIN_EMAIL');

    const rows = await db.select({ role: users.role }).from(users);
    const oldPasswordLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'old-password-123' });

    expect({ rows, oldPasswordStatus: oldPasswordLogin.status }).toEqual({
      rows: [{ role: 'user' }],
      oldPasswordStatus: 200,
    });
  });
});
