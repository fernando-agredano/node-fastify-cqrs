/**
 * Rutas de inventario.
 * Nomenclatura clara de qué es command y qué es query:
 *   POST/PUT/DELETE → commands (mutan)
 *   GET             → queries (solo leen)
 */
async function inventoryRoutes(fastify, opts) {
  const {
    createItem,
    updateStock,
    updateItem,
    deleteItem,
    getAllItems,
    getItemById,
    getLowStock,
    getMovements,
    getEventLog,
  } = fastify.handlers

  // ─── QUERIES ────────────────────────────────────────────────

  // Listar todos los ítems
  fastify.get('/inventory/items', async (req, reply) => {
    const { category, lowStock, skip, take } = req.query
    return getAllItems.execute({
      category,
      lowStock: lowStock === 'true',
      skip,
      take,
    })
  })

  // Ver ítem por ID
  fastify.get('/inventory/items/:id', async (req, reply) => {
    return getItemById.execute(req.params.id)
  })

  // Ítems con stock bajo o en mínimo
  fastify.get('/inventory/items/low-stock', async (req, reply) => {
    const { skip, take } = req.query
    return getLowStock.execute({ skip, take })
  })

  // Historial de movimientos de un ítem
  fastify.get('/inventory/items/:id/movements', async (req, reply) => {
    return getMovements.execute(req.params.id)
  })

  // Log de eventos del sistema
  fastify.get('/inventory/events/log', async (req, reply) => {
    const { limit } = req.query
    return getEventLog.execute({ limit })
  })

  // ─── COMMANDS ───────────────────────────────────────────────

  // Crear ítem
  fastify.post('/inventory/items', async (req, reply) => {
    const { sku, name, description, quantity = 0, minStock = 5, unitPrice, category } = req.body ?? {}

    if (!sku || !name || !unitPrice || !category) {
      return reply.status(422).send({
        error: 'ValidationError',
        message: 'Campos requeridos: sku, name, unitPrice, category',
      })
    }

    const item = createItem.execute({ sku, name, description, quantity, minStock, unitPrice, category })
    return reply.status(201).send(item)
  })

  // Actualizar stock (entrada, salida o ajuste)
  fastify.put('/inventory/items/:id/stock', async (req, reply) => {
    const { type, quantity, reason } = req.body ?? {}

    if (!type || quantity === undefined) {
      return reply.status(422).send({
        error: 'ValidationError',
        message: 'Campos requeridos: type (in|out|adjust), quantity',
      })
    }
    if (typeof quantity !== 'number' || quantity < 0) {
      return reply.status(422).send({ error: 'ValidationError', message: 'quantity debe ser un número >= 0' })
    }

    return updateStock.execute({ itemId: req.params.id, type, quantity, reason })
  })

  // Actualizar datos del ítem (sin stock)
  fastify.put('/inventory/items/:id', async (req, reply) => {
    const { name, description, unitPrice, minStock, category } = req.body ?? {}
    return updateItem.execute({ itemId: req.params.id, name, description, unitPrice, minStock, category })
  })

  // Eliminar ítem
  fastify.delete('/inventory/items/:id', async (req, reply) => {
    return deleteItem.execute(req.params.id)
  })
}

module.exports = { inventoryRoutes }
