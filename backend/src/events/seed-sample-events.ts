import { config } from 'dotenv';
import { createDb } from '../db/client.js';
import { insertEventsSkippingExistingCodes } from './events.repository.js';
import { buildSampleEvents } from './sample-events.js';

config({ quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (databaseUrl === undefined || databaseUrl.trim() === '') {
  throw new Error('Missing database setting: DATABASE_URL');
}

const { db, pool } = createDb(databaseUrl);

try {
  const sampleEvents = buildSampleEvents(new Date());
  const addedCount = await insertEventsSkippingExistingCodes(db, sampleEvents);
  console.log(`Added ${addedCount} sample events.`);
} finally {
  await pool.end();
}
