import amqp, { type ChannelModel, type Channel } from 'amqplib';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ORDERS_EXCHANGE } from './topology.js';

// One AMQP connection + channel per process. The exchange is asserted on connect
// so producer and consumer don't depend on boot order.
let connection: ChannelModel | undefined;
let channel: Channel | undefined;

export async function getChannel(): Promise<Channel> {
  if (channel) return channel;

  connection = await amqp.connect(env.RABBITMQ_URL);
  connection.on('close', () => {
    connection = undefined;
    channel = undefined;
  });

  channel = await connection.createChannel();
  await channel.assertExchange(ORDERS_EXCHANGE, 'topic', { durable: true });

  logger.info('Connected to RabbitMQ');
  return channel;
}

export async function closeQueue(): Promise<void> {
  try {
    await channel?.close();
    await connection?.close();
  } finally {
    channel = undefined;
    connection = undefined;
  }
}
