const { Pool } = require("pg");

const connectionString =
  process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.DB_URL;

if (!connectionString) {
  throw new Error("Missing POSTGRES_URL, DATABASE_URL, or DB_URL in server environment");
}

const pool = new Pool({ connectionString });

const initDb = async () => {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      plots TEXT[] DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS farms (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      size NUMERIC,
      crop_type TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS farm_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      farm_id UUID REFERENCES farms(id) ON DELETE SET NULL,
      plot_name TEXT NOT NULL,
      water_quantity NUMERIC NOT NULL,
      log_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      applied_by TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
      inventory_restored_on_delete BOOLEAN NOT NULL DEFAULT FALSE,
      deleted_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS farm_log_fertilizers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      log_id UUID NOT NULL REFERENCES farm_logs(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      quantity NUMERIC NOT NULL,
      unit TEXT NOT NULL CHECK (unit IN ('ltr', 'kg', 'ml', 'gm')),
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      fertilizer_name TEXT NOT NULL,
      unit TEXT NOT NULL CHECK (unit IN ('ltr', 'kg', 'ml', 'gm')),
      current_stock NUMERIC NOT NULL DEFAULT 0,
      low_stock_threshold NUMERIC NOT NULL DEFAULT 0,
      supplier TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS inventory_items_user_name_unit_idx
      ON inventory_items (user_id, fertilizer_name, unit);

    CREATE TABLE IF NOT EXISTS inventory_purchases (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      inventory_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
      quantity NUMERIC NOT NULL,
      unit TEXT NOT NULL CHECK (unit IN ('ltr', 'kg', 'ml', 'gm')),
      cost NUMERIC NOT NULL DEFAULT 0,
      supplier TEXT DEFAULT '',
      purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS applicators (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS applicators_user_name_idx
      ON applicators (user_id, LOWER(name));

    CREATE TABLE IF NOT EXISTS activity_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_name TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    ALTER TABLE farm_log_fertilizers
      ADD COLUMN IF NOT EXISTS inventory_id UUID REFERENCES inventory_items(id) ON DELETE SET NULL;

    ALTER TABLE farm_logs
      ADD COLUMN IF NOT EXISTS inventory_restored_on_delete BOOLEAN NOT NULL DEFAULT FALSE;
  `);
};

module.exports = { pool, initDb };
