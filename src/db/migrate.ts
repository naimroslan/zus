import { readFile } from 'node:fs/promises';
import { logger } from '../config/logger.js';
import { closeDb, pool, waitForDb } from './client.js';

// Applies schema.sql (idempotent). Run via `pnpm db:migrate` before the app boots.
async function main(): Promise<void> {
  await waitForDb();
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  logger.info('Applying schema...');
  await pool.query(schema);
  logger.info('Schema applied.');
  await closeDb();
}

main().catch((err) => {
  logger.error({ err }, 'Migration failed');
  process.exit(1);
});
