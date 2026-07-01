import { query } from '../db/client.js';
import { NotFoundError } from './errors.js';

// Single-merchant service: use the first merchant (created by the seed) rather
// than hard-coding an id.
export async function getActiveMerchantId(): Promise<string> {
  const rows = await query<{ id: string }>(
    'SELECT id FROM merchants ORDER BY created_at LIMIT 1',
  );

  if (rows.length === 0) {
    throw new NotFoundError('No merchant configured. Run the seed script first.');
  }

  return rows[0]!.id;
}
