import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export function requireDatabaseUrl(env: NodeJS.ProcessEnv): string {
  const databaseUrl = env.DATABASE_URL;
  if (databaseUrl === undefined || databaseUrl.trim() === '') {
    throw new Error('Missing database setting: DATABASE_URL');
  }
  return databaseUrl;
}

export function createDb(connectionString: string, maxConnections = 10) {
  const pool = new Pool({ connectionString, max: maxConnections });
  return { db: drizzle(pool, { schema }), pool };
}

export type Db = ReturnType<typeof createDb>['db'];

export type DbTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];
