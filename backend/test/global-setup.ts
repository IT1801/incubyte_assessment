import { existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { TEST_DATABASE_URL } from './db.js';

const MIGRATIONS_FOLDER = './drizzle';

export default async function setup() {
  if (!existsSync(`${MIGRATIONS_FOLDER}/meta/_journal.json`)) return;
  const pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS_FOLDER });
  await pool.end();
}
