import { config } from 'dotenv';
import { createDb } from '../db/client.js';
import { insertEventsSkippingExistingCodes } from './events.repository.js';
import { buildSampleEvents } from './sample-events.js';

config({ quiet: true });

const { db, pool } = createDb(process.env.DATABASE_URL ?? '');

try {
  const sampleEvents = buildSampleEvents(new Date());
  const addedCount = await insertEventsSkippingExistingCodes(db, sampleEvents);
  console.log(`Added ${addedCount} sample events.`);
} finally {
  await pool.end();
}
