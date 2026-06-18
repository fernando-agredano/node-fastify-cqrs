const { eventBus } = require('../bus/EventBus')
const {
  eventLogHandler,
  stockAlertHandler,
  itemCreatedAuditHandler,
  itemDeletedAuditHandler,
} = require('./index')

/**
 * Registra todos los handlers en el bus de eventos.
 * Se llama una sola vez al iniciar la app.
 *
 * Aquí está el mapa completo de qué evento dispara qué handler.
 * El desacoplamiento es total: los comandos solo publican,
 * nunca saben quién está escuchando.
 */
function registerEventHandlers() {
  // Todos los eventos → log persistente en DB
  eventBus.subscribe('*', eventLogHandler)

  // item.created → auditoría
  eventBus.subscribe('item.created', itemCreatedAuditHandler)

  // stock.updated → alerta si stock bajo
  eventBus.subscribe('stock.updated', stockAlertHandler)

  // item.deleted → auditoría
  eventBus.subscribe('item.deleted', itemDeletedAuditHandler)

  console.info(`✅ [EventBus] ${eventBus.getRegisteredHandlers().length} handlers registrados`)
}

module.exports = { registerEventHandlers }
