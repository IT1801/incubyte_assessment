import { config } from 'dotenv';
import { createDb } from '../db/client.js';
import { insertEvents } from './events.repository.js';
import { buildSampleEvents } from './sample-events.js';

config({ quiet: true });

const { db, pool } = createDb(process.env.DATABASE_URL ?? '');

try {
  const sampleEvents = buildSampleEvents(new Date());
  await insertEvents(db, sampleEvents);
  console.log(`Added ${sampleEvents.length} sample events.`);
} finally {
  await pool.end();
}
