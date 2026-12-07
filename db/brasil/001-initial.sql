-- Apply only to the Brasil Burguer database, never to the Point database.
DO $$ BEGIN
  IF current_database() NOT IN ('brasil_burguer', 'brasil_burguer_test') THEN
    RAISE EXCEPTION 'Banco diferente do destino Brasil Burguer';
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS brasil_burguer;
REVOKE ALL ON SCHEMA brasil_burguer FROM PUBLIC;
CREATE TABLE IF NOT EXISTS brasil_burguer.identity (
  singleton smallint PRIMARY KEY CHECK (singleton = 1),
  application text NOT NULL CHECK (application = 'brasil-burguer'),
  schema_version integer NOT NULL CHECK (schema_version = 1)
);
INSERT INTO brasil_burguer.identity VALUES (1, 'brasil-burguer', 1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS brasil_burguer.settings (
  singleton smallint PRIMARY KEY CHECK (singleton = 1),
  delivery_fee integer NOT NULL CHECK (delivery_fee BETWEEN 0 AND 100000),
  next_number integer NOT NULL CHECK (next_number > 0),
  store_open boolean NOT NULL
);
CREATE TABLE IF NOT EXISTS brasil_burguer.products (
  id text PRIMARY KEY, name text NOT NULL, category text NOT NULL,
  price integer NOT NULL CHECK (price > 0), ingredients text NOT NULL, image text NOT NULL,
  active boolean NOT NULL, stock integer CHECK (stock >= 0),
  low_stock integer NOT NULL CHECK (low_stock >= 0),
  max_qty integer NOT NULL CHECK (max_qty BETWEEN 1 AND 99), sort_order integer NOT NULL
);
CREATE TABLE IF NOT EXISTS brasil_burguer.orders (
  id uuid PRIMARY KEY, request_id uuid NOT NULL UNIQUE, number integer NOT NULL UNIQUE CHECK (number > 0),
  status text NOT NULL CHECK (status IN ('received','preparing','delivering','completed','cancelled')),
  created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL, completed_at timestamptz,
  customer jsonb NOT NULL CHECK (jsonb_typeof(customer) = 'object'),
  payment jsonb NOT NULL CHECK (jsonb_typeof(payment) = 'object'), notes text NOT NULL,
  subtotal integer NOT NULL CHECK (subtotal >= 0), delivery_fee integer NOT NULL CHECK (delivery_fee >= 0),
  total integer NOT NULL CHECK (total = subtotal + delivery_fee),
  reserved_stock jsonb NOT NULL CHECK (jsonb_typeof(reserved_stock) = 'array')
);
CREATE INDEX IF NOT EXISTS orders_status_created ON brasil_burguer.orders(status, created_at DESC);
CREATE TABLE IF NOT EXISTS brasil_burguer.order_items (
  order_id uuid NOT NULL REFERENCES brasil_burguer.orders(id), position integer NOT NULL,
  product_id text NOT NULL, name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99), unit_price integer NOT NULL CHECK (unit_price > 0),
  total integer NOT NULL CHECK (total = quantity * unit_price), PRIMARY KEY (order_id, position)
);
CREATE TABLE IF NOT EXISTS brasil_burguer.finance_entries (
  id uuid PRIMARY KEY, ordinal bigint GENERATED ALWAYS AS IDENTITY,
  type text NOT NULL CHECK (type IN ('income','expense')), date date NOT NULL,
  description text NOT NULL, value integer NOT NULL CHECK (value > 0), created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS finance_date ON brasil_burguer.finance_entries(date);
CREATE TABLE IF NOT EXISTS brasil_burguer.stock_movements (
  id uuid PRIMARY KEY, ordinal bigint GENERATED ALWAYS AS IDENTITY,
  product_id text NOT NULL, delta integer NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS movements_product ON brasil_burguer.stock_movements(product_id, ordinal DESC);
REVOKE ALL ON ALL TABLES IN SCHEMA brasil_burguer FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA brasil_burguer FROM PUBLIC;
