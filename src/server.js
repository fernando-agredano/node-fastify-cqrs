require('dotenv').config()
const Fastify = require('fastify')
const { pool, setupDatabase } = require('./infrastructure/database/pg')
const { ItemRepository } = require('./infrastructure/repositories/ItemRepository')
const { registerEventHandlers } = require('./events/handlers/register')

const { CreateItemHandler, UpdateStockHandler, UpdateItemHandler, DeleteItemHandler } = require('./commands/handlers')
const { GetAllItemsHandler, GetItemByIdHandler, GetLowStockItemsHandler, GetStockMovementsHandler, GetEventLogHandler } = require('./queries/handlers')

const { inventoryRoutes } = require('./interfaces/routes/inventory')
const { errorHandler } = require('./interfaces/middleware/errorHandler')

const PORT = process.env.PORT || 3001

async function bootstrap() {
  await setupDatabase()
  registerEventHandlers()

  const repository = new ItemRepository(pool)

  const handlers = {
    createItem:   new CreateItemHandler(repository),
    updateStock:  new UpdateStockHandler(repository),
    updateItem:   new UpdateItemHandler(repository),
    deleteItem:   new DeleteItemHandler(repository),
    getAllItems:   new GetAllItemsHandler(repository),
    getItemById:  new GetItemByIdHandler(repository),
    getLowStock:  new GetLowStockItemsHandler(repository),
    getMovements: new GetStockMovementsHandler(repository),
    getEventLog:  new GetEventLogHandler(repository),
  }

  const app = Fastify({ logger: false })
  await app.register(require('@fastify/cors'), { origin: '*' })
  app.decorate('handlers', handlers)
  app.setErrorHandler(errorHandler)

  app.get('/', async () => ({
    status: 'ok',
    project: 'Node - Fastify CQRS + Event-Driven',
    db: 'PostgreSQL',
  }))

  app.register(inventoryRoutes)
  await app.listen({ port: PORT, host: '0.0.0.0' })
  console.log(`🚀 Servidor CQRS corriendo en http://localhost:${PORT}`)
}

bootstrap().catch(err => { console.error('Error al iniciar:', err); process.exit(1) })
