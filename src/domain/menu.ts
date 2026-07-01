import { query } from '../db/client.js';
import { NotFoundError } from './errors.js';
import { getActiveMerchantId } from './merchant.js';

export interface MenuItemView {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  isAvailable: boolean;
}

export interface MenuCategoryView {
  id: string;
  name: string;
  sortOrder: number;
  items: MenuItemView[];
}

export interface MenuView {
  merchantId: string;
  categories: MenuCategoryView[];
}

// SELECTs alias snake_case columns to camelCase so rows map straight to the views.
const ITEM_COLUMNS =
  'id, name, description, price_cents AS "priceCents", is_available AS "isAvailable"';

// Categories (sorted) each with their items. Items keep `isAvailable` so a client
// can grey out out-of-stock entries rather than hide them.
export async function getMenu(): Promise<MenuView> {
  const merchantId = await getActiveMerchantId();

  const categories = await query<{ id: string; name: string; sortOrder: number }>(
    `SELECT id, name, sort_order AS "sortOrder"
     FROM categories
     WHERE merchant_id = $1
     ORDER BY sort_order, name`,
    [merchantId],
  );

  const categoryIds = categories.map((c) => c.id);
  const items = categoryIds.length
    ? await query<MenuItemView & { categoryId: string }>(
        `SELECT ${ITEM_COLUMNS}, category_id AS "categoryId"
         FROM menu_items
         WHERE category_id = ANY($1)
         ORDER BY name`,
        [categoryIds],
      )
    : [];

  return {
    merchantId,
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.sortOrder,
      items: items
        .filter((i) => i.categoryId === c.id)
        .map(({ categoryId: _categoryId, ...item }) => item),
    })),
  };
}

/** Returns a single menu item or throws NotFoundError. */
export async function getMenuItem(id: string): Promise<MenuItemView> {
  const rows = await query<MenuItemView>(
    `SELECT ${ITEM_COLUMNS} FROM menu_items WHERE id = $1`,
    [id],
  );

  if (rows.length === 0) {
    throw new NotFoundError(`Menu item ${id} not found`);
  }

  return rows[0]!;
}

/** Updates an item's availability (in stock / out of stock). Returns the updated item. */
export async function setItemAvailability(
  id: string,
  isAvailable: boolean,
): Promise<MenuItemView> {
  const rows = await query<MenuItemView>(
    `UPDATE menu_items
     SET is_available = $1, updated_at = now()
     WHERE id = $2
     RETURNING ${ITEM_COLUMNS}`,
    [isAvailable, id],
  );

  if (rows.length === 0) {
    throw new NotFoundError(`Menu item ${id} not found`);
  }

  return rows[0]!;
}
