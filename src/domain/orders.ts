import { query, withTransaction } from '../db/client.js';
import { IllegalTransitionError, NotFoundError, ValidationError } from './errors.js';
import { getActiveMerchantId } from './merchant.js';
import { canTransition, type OrderStatus } from './orderStatus.js';
import { mergeLines, priceOrder, type PriceableItem } from './pricing.js';

export interface OrderLineInput {
  menuItemId: string;
  quantity: number;
}

export interface OrderLineView {
  menuItemId: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface OrderView {
  id: string;
  merchantId: string;
  status: OrderStatus;
  totalCents: number;
  items: OrderLineView[];
  createdAt: string;
  updatedAt: string;
}

interface OrderRow {
  id: string;
  merchantId: string;
  status: OrderStatus;
  totalCents: number;
  createdAt: Date;
  updatedAt: Date;
}

const ORDER_COLUMNS =
  'id, merchant_id AS "merchantId", status, total_cents AS "totalCents", created_at AS "createdAt", updated_at AS "updatedAt"';

// Validates items, computes the total server-side, and inserts the order + lines
// in one transaction. Lines snapshot name & price so later menu edits don't
// rewrite history. The event is published by the caller after this commits.
export async function placeOrder(items: OrderLineInput[]): Promise<OrderView> {
  if (items.length === 0) {
    throw new ValidationError('An order must contain at least one item.');
  }

  const merchantId = await getActiveMerchantId();
  const quantities = mergeLines(items);
  const itemIds = [...quantities.keys()];

  return withTransaction(async (client) => {
    const found = await client.query<PriceableItem>(
      `SELECT id, name, price_cents AS "priceCents", is_available AS "isAvailable"
       FROM menu_items
       WHERE id = ANY($1)`,
      [itemIds],
    );

    const { lines, totalCents } = priceOrder(quantities, found.rows);

    const orderResult = await client.query<OrderRow>(
      `INSERT INTO orders (merchant_id, status, total_cents)
       VALUES ($1, 'received', $2)
       RETURNING ${ORDER_COLUMNS}`,
      [merchantId, totalCents],
    );
    const order = orderResult.rows[0]!;

    for (const line of lines) {
      await client.query(
        `INSERT INTO order_items
           (order_id, menu_item_id, name_snapshot, unit_price_cents_snapshot, quantity, line_total_cents)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [order.id, line.menuItemId, line.name, line.unitPriceCents, line.quantity, line.lineTotalCents],
      );
    }

    return toOrderView(order, lines);
  });
}

/** Returns full order details (lines from the snapshot) + current status. */
export async function getOrder(id: string): Promise<OrderView> {
  const orders = await query<OrderRow>(
    `SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1`,
    [id],
  );

  if (orders.length === 0) {
    throw new NotFoundError(`Order ${id} not found`);
  }

  const lines = await query<OrderLineView>(
    `SELECT menu_item_id AS "menuItemId", name_snapshot AS "name",
            unit_price_cents_snapshot AS "unitPriceCents",
            quantity, line_total_cents AS "lineTotalCents"
     FROM order_items
     WHERE order_id = $1`,
    [id],
  );

  return toOrderView(orders[0]!, lines);
}

/** Advances an order's status, enforcing the forward-only lifecycle. */
export async function transitionOrderStatus(
  id: string,
  to: OrderStatus,
): Promise<OrderView> {
  const rows = await query<{ status: OrderStatus }>(
    'SELECT status FROM orders WHERE id = $1',
    [id],
  );

  if (rows.length === 0) {
    throw new NotFoundError(`Order ${id} not found`);
  }

  const from = rows[0]!.status;
  if (!canTransition(from, to)) {
    throw new IllegalTransitionError(
      `Cannot move order from '${from}' to '${to}'.`,
      { from, to },
    );
  }

  await query('UPDATE orders SET status = $1, updated_at = now() WHERE id = $2', [to, id]);

  return getOrder(id);
}

// --- helpers ---

function toOrderView(order: OrderRow, lines: OrderLineView[]): OrderView {
  return {
    id: order.id,
    merchantId: order.merchantId,
    status: order.status,
    totalCents: order.totalCents,
    items: lines,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}
