import { Router } from 'express';
import { z } from 'zod';
import { ORDER_STATUSES } from '../../domain/orderStatus.js';
import { getOrder, placeOrder, transitionOrderStatus } from '../../domain/orders.js';
import { publishOrderPlaced } from '../../queue/publisher.js';
import { logger } from '../../config/logger.js';
import { validate } from '../middleware/validate.js';

export const ordersRouter = Router();

const idParams = z.object({ id: z.string().uuid('id must be a UUID') });

const placeOrderBody = z.object({
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid('menuItemId must be a UUID'),
        quantity: z.number().int().positive('quantity must be a positive integer'),
      }),
    )
    .min(1, 'An order must contain at least one item.'),
});

const statusBody = z.object({
  status: z.enum(ORDER_STATUSES),
});

ordersRouter.post('/orders', validate({ body: placeOrderBody }), async (req, res) => {
  const order = await placeOrder(req.body.items);

  // Publish after the order is committed. If the broker is down the order still
  // succeeded, so we log the failure instead of failing the request.
  try {
    await publishOrderPlaced({
      event: 'order.placed',
      orderId: order.id,
      merchantId: order.merchantId,
      totalCents: order.totalCents,
      placedAt: order.createdAt,
      items: order.items.map((i) => ({
        menuItemId: i.menuItemId,
        name: i.name,
        quantity: i.quantity,
        unitPriceCents: i.unitPriceCents,
        lineTotalCents: i.lineTotalCents,
      })),
    });
  } catch (err) {
    logger.error({ err, orderId: order.id }, 'Failed to publish order.placed event');
  }

  res.status(201).json(order);
});

ordersRouter.get('/orders/:id', validate({ params: idParams }), async (req, res) => {
  const order = await getOrder(req.params.id as string);
  res.json(order);
});

ordersRouter.patch(
  '/orders/:id/status',
  validate({ params: idParams, body: statusBody }),
  async (req, res) => {
    const order = await transitionOrderStatus(req.params.id as string, req.body.status);
    res.json(order);
  },
);
