import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const { Pool } = pg;
type PoolClient = pg.PoolClient;

// Single shared connection pool for the process.
export const pool = new Pool({ connectionString: env.DATABASE_URL });

// Runs a parameterized query and returns the rows.
export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await pool.query<T>(text, params);
  return result.rows;
}

// Runs `fn` in a transaction (commit on success, rollback on error).
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Pings until the DB answers, riding out transient startup errors (DNS/connection
// refused while Postgres or the Docker network is still coming up).
export async function waitForDb(attempts = 15, delayMs = 1000): Promise<void> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      if (attempt === attempts) throw err;
      logger.warn(
        { attempt, attempts, err: (err as Error).message },
        'Database not ready, retrying...',
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export async function closeDb(): Promise<void> {
  await pool.end();
}
