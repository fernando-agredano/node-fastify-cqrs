const { pool } = require('../../infrastructure/database/pg')
const { v4: uuidv4 } = require('uuid')

async function eventLogHandler(event) {
  try {
    await pool.query(
      'INSERT INTO event_log (event_name, payload, occurred_at) VALUES ($1,$2,$3)',
      [event.name, JSON.stringify(event.payload), event.occurredAt]
    )
  } catch (err) {
    console.error('[EventLog] Error:', err.message)
  }
}

function stockAlertHandler(event) {
  const { name, sku, newQuantity, minStock } = event.payload
  if (newQuantity <= minStock) {
    console.warn(`⚠️  [STOCK ALERT] "${name}" (SKU: ${sku}) | Stock: ${newQuantity} | Mínimo: ${minStock}`)
  }
}

function itemCreatedAuditHandler(event) {
  const { sku, name, category } = event.payload
  console.info(`📦 [AUDIT] Nuevo ítem: "${name}" | SKU: ${sku} | Categoría: ${category}`)
}

function itemDeletedAuditHandler(event) {
  const { sku, name } = event.payload
  console.info(`🗑️  [AUDIT] Ítem eliminado: "${name}" (SKU: ${sku})`)
}

module.exports = { eventLogHandler, stockAlertHandler, itemCreatedAuditHandler, itemDeletedAuditHandler }
