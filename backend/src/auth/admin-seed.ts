import type { Db } from '../db/client.js';
import { upsertAdmin } from './auth.repository.js';
import { hashPassword } from './passwords.js';

const ADMIN_SETTINGS = { email: 'ADMIN_EMAIL', password: 'ADMIN_PASSWORD', name: 'ADMIN_NAME' } as const;

type AdminSettings = Record<keyof typeof ADMIN_SETTINGS, string>;

function isPresent(value: string | undefined): value is string {
  return value !== undefined && value.trim() !== '';
}

export function readAdminSettings(env: Record<string, string | undefined>): AdminSettings {
  const missing = Object.values(ADMIN_SETTINGS).filter((variable) => !isPresent(env[variable]));
  if (missing.length > 0) {
    throw new Error(`Missing admin settings: ${missing.join(', ')}`);
  }
  const valueOf = (setting: keyof AdminSettings): string => env[ADMIN_SETTINGS[setting]] ?? '';
  return { email: valueOf('email'), password: valueOf('password'), name: valueOf('name') };
}

export async function seedAdmin(db: Db, env: Record<string, string | undefined>): Promise<void> {
  const { email, password, name } = readAdminSettings(env);
  await upsertAdmin(db, { name, email, passwordHash: await hashPassword(password) });
}
