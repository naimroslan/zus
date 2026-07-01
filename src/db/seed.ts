import { logger } from "../config/logger.js";
import { closeDb, withTransaction, waitForDb } from "./client.js";

// Seeds one merchant + a small menu. TRUNCATE first for a deterministic result.
async function main(): Promise<void> {
  await waitForDb();

  const merchantId = await withTransaction(async (client) => {
    await client.query("TRUNCATE TABLE merchants RESTART IDENTITY CASCADE");

    const merchant = await client.query<{ id: string }>(
      "INSERT INTO merchants (name) VALUES ($1) RETURNING id",
      ["ZUS Coffee"],
    );
    const mId = merchant.rows[0]!.id;

    const cats = await client.query<{ id: string; name: string }>(
      `INSERT INTO categories (merchant_id, name, sort_order)
       VALUES ($1, 'Mains', 1), ($1, 'Drinks', 2)
       RETURNING id, name`,
      [mId],
    );
    const mainsId = cats.rows.find((c) => c.name === "Mains")!.id;
    const drinksId = cats.rows.find((c) => c.name === "Drinks")!.id;

    // (category_id, name, description, price_cents, is_available)
    const items: Array<[string, string, string, number, boolean]> = [
      [
        mainsId,
        "Zus Signature Curry Puff",
        "Flaky curry puff with a spiced potato-and-chicken filling.",
        650,
        true,
      ],
      [
        mainsId,
        "Mushroom Chicken Deluxe",
        "Toasted sandwich with grilled chicken and sautéed mushrooms.",
        1250,
        true,
      ],
      [
        mainsId,
        "Pearl Sugar Waffle",
        "Belgian-style waffle studded with crunchy pearl sugar.",
        790,
        false,
      ], // out-of-stock demo
      [
        drinksId,
        "CEO Latte",
        "Stronger coffee punch than a regular latte.",
        990,
        true,
      ],
      [
        drinksId,
        "Thunder",
        "Iced honey lemon espresso with a citrus kick.",
        1020,
        true,
      ],
    ];

    for (const [
      categoryId,
      name,
      description,
      priceCents,
      isAvailable,
    ] of items) {
      await client.query(
        `INSERT INTO menu_items (category_id, name, description, price_cents, is_available)
         VALUES ($1, $2, $3, $4, $5)`,
        [categoryId, name, description, priceCents, isAvailable],
      );
    }

    return mId;
  });

  logger.info({ merchantId }, "Seed complete. MERCHANT_ID below:");
  console.log(`MERCHANT_ID=${merchantId}`);
  await closeDb();
}

main().catch((err) => {
  logger.error({ err }, "Seed failed");
  process.exit(1);
});
