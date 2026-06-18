const { DatabaseSync } = require('node:sqlite')
const path = require('path')

const DB_PATH = path.join(__dirname, '..', '..', '..', 'inventory.db')

function createDatabase() {
  const db = new DatabaseSync(DB_PATH)

  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id           TEXT PRIMARY KEY,
      sku          TEXT NOT NULL UNIQUE,
      name         TEXT NOT NULL,
      description  TEXT,
      quantity     INTEGER NOT NULL DEFAULT 0,
      min_stock    INTEGER NOT NULL DEFAULT 5,
      unit_price   REAL NOT NULL,
      category     TEXT NOT NULL,
      created_at   TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id          TEXT PRIMARY KEY,
      item_id     TEXT NOT NULL,
      type        TEXT NOT NULL,
      quantity    INTEGER NOT NULL,
      reason      TEXT,
      before      INTEGER NOT NULL,
      after       INTEGER NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (item_id) REFERENCES items(id)
    );

    CREATE TABLE IF NOT EXISTS event_log (
      id          TEXT PRIMARY KEY,
      event_name  TEXT NOT NULL,
      payload     TEXT NOT NULL,
      occurred_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)

  return db
}

const db = createDatabase()
module.exports = { db }
