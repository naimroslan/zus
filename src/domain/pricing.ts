import { NotFoundError, UnavailableItemError } from './errors.js';

export interface PriceableItem {
  id: string;
  name: string;
  priceCents: number;
  isAvailable: boolean;
}

export interface PricedLine {
  menuItemId: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface PricedOrder {
  lines: PricedLine[];
  totalCents: number;
}

// Pure core (no DB/framework, so it's directly unit-testable): validates the
// requested items and computes line totals + order total. Throws NotFoundError
// for unknown ids and UnavailableItemError for out-of-stock items.
export function priceOrder(
  quantities: Map<string, number>,
  items: PriceableItem[],
): PricedOrder {
  const byId = new Map(items.map((i) => [i.id, i]));
  const requestedIds = [...quantities.keys()];

  const missing = requestedIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    throw new NotFoundError('One or more menu items do not exist.', {
      missingItemIds: missing,
    });
  }

  const unavailable = requestedIds
    .map((id) => byId.get(id)!)
    .filter((i) => !i.isAvailable);
  if (unavailable.length > 0) {
    throw new UnavailableItemError('One or more items are out of stock.', {
      unavailableItems: unavailable.map((i) => ({ id: i.id, name: i.name })),
    });
  }

  const lines: PricedLine[] = requestedIds.map((id) => {
    const item = byId.get(id)!;
    const quantity = quantities.get(id)!;
    return {
      menuItemId: id,
      name: item.name,
      unitPriceCents: item.priceCents,
      quantity,
      lineTotalCents: item.priceCents * quantity,
    };
  });

  const totalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);

  return { lines, totalCents };
}

/** Merge duplicate menuItemIds into a single line with summed quantity. */
export function mergeLines(
  items: Array<{ menuItemId: string; quantity: number }>,
): Map<string, number> {
  const merged = new Map<string, number>();
  for (const { menuItemId, quantity } of items) {
    merged.set(menuItemId, (merged.get(menuItemId) ?? 0) + quantity);
  }
  return merged;
}
