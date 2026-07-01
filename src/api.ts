import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closeDb } from './db/client.js';
import { createApp } from './http/server.js';
import { closeQueue, getChannel } from './queue/connection.js';

const log = logger.child({ component: 'api' });

async function main(): Promise<void> {
  // Connect up front so the exchange exists before the first order.
  await getChannel();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    log.info({ port: env.PORT }, 'API listening');
  });

  const shutdown = async () => {
    log.info('Shutting down...');
    server.close();
    await closeQueue();
    await closeDb();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

main().catch((err) => {
  log.error({ err }, 'API failed to start');
  process.exit(1);
});
