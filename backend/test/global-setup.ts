import { existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { TEST_DATABASE_URL } from './db.js';

const MIGRATIONS_FOLDER = './drizzle';
const MIGRATIONS_JOURNAL = `${MIGRATIONS_FOLDER}/meta/_journal.json`;

export default async function setup() {
  if (!existsSync(MIGRATIONS_JOURNAL)) {
    throw new Error(
      `No Drizzle migrations found at ${MIGRATIONS_JOURNAL}. Run "npm run db:generate -w backend" before running the API tests.`,
    );
  }
  const pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 1 });
  await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS_FOLDER });
  await pool.end();
}
