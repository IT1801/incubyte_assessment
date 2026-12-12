import { config } from 'dotenv';
import { createDb, requireDatabaseUrl } from '../db/client.js';
import { seedAdmin } from './admin-seed.js';

config({ quiet: true });

const { db, pool } = createDb(requireDatabaseUrl(process.env));

try {
  await seedAdmin(db, process.env);
  console.log(`Admin ${process.env.ADMIN_EMAIL ?? ''} is ready.`);
} finally {
  await pool.end();
}
