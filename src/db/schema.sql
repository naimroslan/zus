
CREATE TABLE IF NOT EXISTS merchants (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  name        text NOT NULL,
  sort_order  integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS menu_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id  uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name         text NOT NULL,
  description  text,
  price_cents  integer NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES merchants(id),
  -- Forward-only lifecycle enforced by a CHECK constraint (no separate enum type to migrate).
  status      text NOT NULL DEFAULT 'received'
              CHECK (status IN ('received', 'preparing', 'ready', 'completed')),
  total_cents integer NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                  uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id              uuid NOT NULL REFERENCES menu_items(id),
  -- Snapshot name + unit price at order time so later menu edits don't rewrite history.
  name_snapshot             text NOT NULL,
  unit_price_cents_snapshot integer NOT NULL,
  quantity                  integer NOT NULL,
  line_total_cents          integer NOT NULL
);
