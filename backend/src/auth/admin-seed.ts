import type { Db } from '../db/client.js';
import { insertUser } from './auth.repository.js';
import { hashPassword } from './passwords.js';

export async function seedAdmin(db: Db, env: Record<string, string | undefined>): Promise<void> {
  await insertUser(db, {
    name: String(env.ADMIN_NAME),
    email: String(env.ADMIN_EMAIL),
    passwordHash: await hashPassword(String(env.ADMIN_PASSWORD)),
    role: 'admin',
  });
}
