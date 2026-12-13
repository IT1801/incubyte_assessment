import { config as loadEnv } from 'dotenv';
import { createApp } from './app.js';
import { parseConfig } from './config.js';
import { createDb } from './db/client.js';
import { systemClock } from './shared/clock.js';

loadEnv({ quiet: true });

const config = parseConfig(process.env);
const { db, pool } = createDb(config.DATABASE_URL);
const app = createApp({ db, clock: systemClock, config });

const server = app.listen(config.PORT, () => {
  console.log(`API listening on http://localhost:${config.PORT}`);
});

function shutDown() {
  server.close(() => {
    void pool.end().then(() => process.exit(0));
  });
}

process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
