import { getChannel } from './connection.js';
import {
  ORDER_PLACED_ROUTING_KEY,
  ORDERS_EXCHANGE,
  type OrderPlacedEvent,
} from './topology.js';

// Persistent so the message survives a broker restart while queued.
export async function publishOrderPlaced(event: OrderPlacedEvent): Promise<void> {
  const channel = await getChannel();
  channel.publish(
    ORDERS_EXCHANGE,
    ORDER_PLACED_ROUTING_KEY,
    Buffer.from(JSON.stringify(event)),
    { persistent: true, contentType: 'application/json' },
  );
}
