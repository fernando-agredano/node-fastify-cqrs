const { eventBus } = require('../../events/bus/EventBus')

/**
 * COMMANDS — mutan el estado del sistema.
 * Cada handler ejecuta la acción y publica un evento.
 * Los eventos disparan los handlers registrados en el bus
 * sin que el command sepa nada de ellos.
 */

class CreateItemHandler {
  constructor(repository) {
    this.repository = repository
  }

  /**
   * @param {{ sku, name, description, quantity, minStock, unitPrice, category }} cmd
   */
  execute(cmd) {
    const existing = this.repository.findBySku(cmd.sku)
    if (existing) {
      throw Object.assign(new Error(`El SKU "${cmd.sku}" ya existe`), { statusCode: 409 })
    }

    const item = this.repository.create(cmd)

    // Publicar evento — el EventLogHandler y el AuditHandler reaccionarán
    eventBus.publish('item.created', {
      itemId: item.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      initialQuantity: item.quantity,
    })

    return item
  }
}

class UpdateStockHandler {
  constructor(repository) {
    this.repository = repository
  }

  /**
   * @param {{ itemId, type: 'in'|'out'|'adjust', quantity, reason }} cmd
   */
  execute({ itemId, type, quantity, reason }) {
    const item = this.repository.findById(itemId)
    if (!item) throw Object.assign(new Error(`Ítem "${itemId}" no encontrado`), { statusCode: 404 })

    const before = item.quantity
    let after

    if (type === 'in') {
      after = before + quantity
    } else if (type === 'out') {
      if (before < quantity) {
        throw Object.assign(
          new Error(`Stock insuficiente. Disponible: ${before}, solicitado: ${quantity}`),
          { statusCode: 409 }
        )
      }
      after = before - quantity
    } else if (type === 'adjust') {
      if (quantity < 0) throw Object.assign(new Error('El ajuste no puede ser negativo'), { statusCode: 422 })
      after = quantity
    } else {
      throw Object.assign(new Error(`Tipo inválido: "${type}". Válidos: in, out, adjust`), { statusCode: 422 })
    }

    const updated = this.repository.updateQuantity(itemId, after)

    // Registrar movimiento en historial
    this.repository.recordMovement({ itemId, type, quantity, reason, before, after })

    // Publicar evento — StockAlertHandler y EventLogHandler reaccionarán
    eventBus.publish('stock.updated', {
      itemId: updated.id,
      sku: updated.sku,
      name: updated.name,
      type,
      quantityChanged: quantity,
      before,
      after,
      newQuantity: after,
      minStock: updated.minStock,
      reason,
    })

    return { item: updated, movement: { type, before, after, quantity, reason } }
  }
}

class UpdateItemHandler {
  constructor(repository) {
    this.repository = repository
  }

  execute({ itemId, ...fields }) {
    const item = this.repository.findById(itemId)
    if (!item) throw Object.assign(new Error(`Ítem "${itemId}" no encontrado`), { statusCode: 404 })

    const updated = this.repository.update(itemId, fields)

    eventBus.publish('item.updated', {
      itemId: updated.id,
      sku: updated.sku,
      changes: fields,
    })

    return updated
  }
}

class DeleteItemHandler {
  constructor(repository) {
    this.repository = repository
  }

  execute(itemId) {
    const item = this.repository.findById(itemId)
    if (!item) throw Object.assign(new Error(`Ítem "${itemId}" no encontrado`), { statusCode: 404 })

    this.repository.delete(itemId)

    eventBus.publish('item.deleted', {
      itemId: item.id,
      sku: item.sku,
      name: item.name,
    })

    return { message: `Ítem "${item.name}" eliminado correctamente` }
  }
}

module.exports = {
  CreateItemHandler,
  UpdateStockHandler,
  UpdateItemHandler,
  DeleteItemHandler,
}
