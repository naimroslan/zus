import type { ConsumeMessage } from 'amqplib';
import { logger } from './config/logger.js';
import { closeQueue, getChannel } from './queue/connection.js';
import {
  ORDER_PLACED_QUEUE,
  ORDER_PLACED_ROUTING_KEY,
  ORDERS_EXCHANGE,
  type OrderPlacedEvent,
} from './queue/topology.js';

const log = logger.child({ component: 'worker' });

// Logs a structured summary (stands in for a kitchen display).
// Returns true to ack, false to dead-letter.
function handleOrderPlaced(msg: ConsumeMessage): boolean {
  let event: OrderPlacedEvent;
  try {
    event = JSON.parse(msg.content.toString()) as OrderPlacedEvent;
  } catch {
    log.error('Received malformed JSON; dropping (will not requeue).');
    return false;
  }

  if (event.event !== 'order.placed' || !event.orderId) {
    log.error({ event }, 'Unexpected event shape; dropping (will not requeue).');
    return false;
  }

  log.info(
    {
      event: 'order.placed',
      orderId: event.orderId,
      merchantId: event.merchantId,
      placedAt: event.placedAt,
      totalCents: event.totalCents,
      itemCount: event.items.reduce((n, i) => n + i.quantity, 0),
      lines: event.items.map((i) => `${i.quantity}x ${i.name}`),
    },
    `New order ${event.orderId}`,
  );

  return true;
}

async function main(): Promise<void> {
  const channel = await getChannel();

  await channel.assertQueue(ORDER_PLACED_QUEUE, { durable: true });
  await channel.bindQueue(ORDER_PLACED_QUEUE, ORDERS_EXCHANGE, ORDER_PLACED_ROUTING_KEY);
  await channel.prefetch(1);

  log.info({ queue: ORDER_PLACED_QUEUE }, 'Worker waiting for order.placed events');

  await channel.consume(ORDER_PLACED_QUEUE, (msg) => {
    if (!msg) return;
    if (handleOrderPlaced(msg)) {
      channel.ack(msg);
    } else {
      // No requeue, since a malformed message would otherwise loop forever.
      channel.nack(msg, false, false);
    }
  });

  const shutdown = async () => {
    log.info('Shutting down worker...');
    await closeQueue();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

main().catch((err) => {
  log.error({ err }, 'Worker failed to start');
  process.exit(1);
});
