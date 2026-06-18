const { Pool } = require('pg')

const DATABASE_URL = process.env.DATABASE_URL || ''

const pool = new Pool({
  connectionString: DATABASE_URL || undefined,
  ssl: DATABASE_URL && !DATABASE_URL.includes('localhost')
    ? { rejectUnauthorized: false }
    : false,
})

async function setupDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      sku         TEXT NOT NULL UNIQUE,
      name        TEXT NOT NULL,
      description TEXT,
      quantity    INTEGER NOT NULL DEFAULT 0,
      min_stock   INTEGER NOT NULL DEFAULT 5,
      unit_price  NUMERIC(10,2) NOT NULL,
      category    TEXT NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      item_id     UUID NOT NULL REFERENCES items(id),
      type        TEXT NOT NULL,
      quantity    INTEGER NOT NULL,
      reason      TEXT,
      before      INTEGER NOT NULL,
      after       INTEGER NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS event_log (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      event_name  TEXT NOT NULL,
      payload     JSONB NOT NULL,
      occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `)
  console.log('✅ Base de datos PostgreSQL lista')
}

module.exports = { pool, setupDatabase }
