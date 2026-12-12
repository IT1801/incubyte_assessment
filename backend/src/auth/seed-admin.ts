import { config } from 'dotenv';
import { createDb } from '../db/client.js';
import { seedAdmin } from './admin-seed.js';

config({ quiet: true });

const { db, pool } = createDb(process.env.DATABASE_URL ?? '');

try {
  await seedAdmin(db, process.env);
  console.log(`Admin ${process.env.ADMIN_EMAIL ?? ''} is ready.`);
} finally {
  await pool.end();
}
