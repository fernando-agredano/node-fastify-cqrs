const { EventEmitter } = require('node:events')

/**
 * Bus de eventos interno.
 * Desacopla comandos de sus efectos secundarios.
 * Un comando dispara un evento → múltiples handlers reaccionan
 * sin saber nada el uno del otro.
 *
 * Ejemplo de flujo:
 *   StockUpdated command
 *     → emite 'stock.updated'
 *       → StockAlertHandler: revisa si stock está bajo
 *       → EventLogHandler: persiste el evento en DB
 */
class EventBus extends EventEmitter {
  constructor() {
    super()
    this.setMaxListeners(20)
    this._registeredHandlers = []
  }

  /**
   * Publica un evento en el bus.
   * @param {string} eventName  Nombre del evento (e.g. 'item.created')
   * @param {object} payload    Datos del evento
   */
  publish(eventName, payload) {
    const event = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: eventName,
      payload,
      occurredAt: new Date().toISOString(),
    }
    // Emitir de forma síncrona — todos los listeners reaccionan
    this.emit(eventName, event)
    // También emitir en el canal wildcard para el event log
    this.emit('*', event)
  }

  /**
   * Suscribe un handler a un evento.
   * @param {string}   eventName  Nombre del evento
   * @param {Function} handler    Función que recibe el evento
   */
  subscribe(eventName, handler) {
    this.on(eventName, handler)
    this._registeredHandlers.push({ eventName, handler: handler.name || 'anonymous' })
  }

  getRegisteredHandlers() {
    return this._registeredHandlers
  }
}

// Singleton — un solo bus para toda la app
const eventBus = new EventBus()
module.exports = { eventBus }
