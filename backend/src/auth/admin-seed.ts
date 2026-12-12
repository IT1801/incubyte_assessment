import type { Db } from '../db/client.js';
import { upsertAdmin } from './auth.repository.js';
import { hashPassword } from './passwords.js';

type AdminSettings = { email: string; password: string; name: string };

function isPresent(value: string | undefined): value is string {
  return value !== undefined && value.trim() !== '';
}

export function readAdminSettings(env: Record<string, string | undefined>): AdminSettings {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name } = env;
  if (!isPresent(email) || !isPresent(password) || !isPresent(name)) {
    const missing = Object.entries({ ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name })
      .filter(([, value]) => !isPresent(value))
      .map(([key]) => key);
    throw new Error(`Missing admin settings: ${missing.join(', ')}`);
  }
  return { email, password, name };
}

export async function seedAdmin(db: Db, env: Record<string, string | undefined>): Promise<void> {
  const { email, password, name } = readAdminSettings(env);
  await upsertAdmin(db, { name, email, passwordHash: await hashPassword(password) });
}
