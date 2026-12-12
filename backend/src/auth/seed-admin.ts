import { config } from 'dotenv';
import { createDb } from '../db/client.js';
import { seedAdmin } from './admin-seed.js';

config({ quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (databaseUrl === undefined || databaseUrl.trim() === '') {
  throw new Error('Missing database setting: DATABASE_URL');
}

const { db, pool } = createDb(databaseUrl);

try {
  await seedAdmin(db, process.env);
  console.log(`Admin ${process.env.ADMIN_EMAIL ?? ''} is ready.`);
} finally {
  await pool.end();
}
