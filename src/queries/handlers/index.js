/**
 * QUERIES — solo leen datos, nunca mutan estado, nunca publican eventos.
 * En CQRS el modelo de lectura puede ser completamente distinto
 * al modelo de escritura. Aquí ambos usan la misma DB (CQRS simplificado),
 * pero el contrato de separación es estricto:
 *   - Commands → mutan + publican eventos
 *   - Queries  → solo leen
 */

class GetAllItemsHandler {
  constructor(repository) {
    this.repository = repository
  }

  execute({ category, lowStock, skip, take } = {}) {
    const items = this.repository.findAll({ category, lowStock, skip, take })
    const total = this.repository.count({ lowStock })
    return { items, total, skip: Number(skip ?? 0), take: Number(take ?? 20) }
  }
}

class GetItemByIdHandler {
  constructor(repository) {
    this.repository = repository
  }

  execute(id) {
    const item = this.repository.findById(id)
    if (!item) throw Object.assign(new Error(`Ítem "${id}" no encontrado`), { statusCode: 404 })
    return item
  }
}

class GetLowStockItemsHandler {
  constructor(repository) {
    this.repository = repository
  }

  execute({ skip, take } = {}) {
    const items = this.repository.findAll({ lowStock: true, skip, take })
    const total = this.repository.count({ lowStock: true })
    return {
      items,
      total,
      message: total === 0
        ? 'Todos los ítems tienen stock suficiente'
        : `${total} ítem(s) con stock bajo o en mínimo`,
    }
  }
}

class GetStockMovementsHandler {
  constructor(repository) {
    this.repository = repository
  }

  execute(itemId) {
    const item = this.repository.findById(itemId)
    if (!item) throw Object.assign(new Error(`Ítem "${itemId}" no encontrado`), { statusCode: 404 })
    const movements = this.repository.getMovements(itemId)
    return { item, movements, total: movements.length }
  }
}

class GetEventLogHandler {
  constructor(repository) {
    this.repository = repository
  }

  execute({ limit } = {}) {
    const events = this.repository.getEventLog({ limit })
    return {
      events: events.map(e => ({
        ...e,
        payload: JSON.parse(e.payload),
      })),
      total: events.length,
    }
  }
}

module.exports = {
  GetAllItemsHandler,
  GetItemByIdHandler,
  GetLowStockItemsHandler,
  GetStockMovementsHandler,
  GetEventLogHandler,
}
