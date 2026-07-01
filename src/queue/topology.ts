// Topology shared by the publisher (api) and consumer (worker). A topic exchange
// leaves room for more routing keys later (order.cancelled, ...).
export const ORDERS_EXCHANGE = 'orders';
export const ORDER_PLACED_ROUTING_KEY = 'order.placed';
export const ORDER_PLACED_QUEUE = 'order.placed';

export interface OrderPlacedEvent {
  event: 'order.placed';
  orderId: string;
  merchantId: string;
  totalCents: number;
  placedAt: string;
  items: Array<{
    menuItemId: string;
    name: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
}
