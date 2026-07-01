// Forward-only lifecycle. Must match the CHECK constraint in src/db/schema.sql.
export const ORDER_STATUSES = ['received', 'preparing', 'ready', 'completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

// What each status may advance to.
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  received: ['preparing'],
  preparing: ['ready'],
  ready: ['completed'],
  completed: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
