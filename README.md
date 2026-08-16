# Node — Inventory System

## Fastify · CQRS · Event-Driven · Native SQLite

---

## The Core Idea

This project combines two patterns:

**CQRS** (Command Query Responsibility Segregation): strictly separates operations that _mutate_ state (Commands) from those that only _read_ (Queries). Each has its own flow, and they are never mixed.

**Event-Driven**: when a Command completes its action, it publishes an event on the bus. Multiple handlers react independently, without the Command knowing about them.

```
┌─────────────────────────────────────────────────────────────┐
│  HTTP REQUEST                                               │
│       ↓                                                     │
│  POST /inventory/items     →  CreateItemHandler (Command)   │
│                                      ↓                      │
│                              mutates the database           │
│                                      ↓                      │
│                         eventBus.publish('item.created')    │
│                                      ↓                      │
│                        ┌─────────────────────────┐          │
│                        │  EventLogHandler        │  ← persists event to DB
│                        │  ItemCreatedAuditHandler│  ← logs to console
│                        └─────────────────────────┘          │
│                                                             │
│  GET /inventory/items      →  GetAllItemsHandler (Query)    │
│                                      ↓                      │
│                              only reads, never mutates      │
│                              never publishes events         │
└─────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
node-fastify-cqrs/
├── src/
│   ├── server.js                          # Entry point + wiring
│   ├── commands/
│   │   └── handlers/
│   │       └── index.js                   # CreateItem, UpdateStock, UpdateItem, DeleteItem
│   ├── queries/
│   │   └── handlers/
│   │       └── index.js                   # GetAllItems, GetItemById, GetLowStock, GetMovements, GetEventLog
│   ├── events/
│   │   ├── bus/
│   │   │   └── EventBus.js                # Event bus (EventEmitter)
│   │   └── handlers/
│   │       ├── index.js                   # eventLogHandler, stockAlertHandler, auditHandlers
│   │       └── register.js                # Registers handlers on the bus at startup
│   ├── infrastructure/
│   │   ├── database/
│   │   │   └── sqlite.js                  # Native SQLite Node 22
│   │   └── repositories/
│   │       └── ItemRepository.js          # Data access: items, movements, event_log
│   └── interfaces/
│       ├── routes/
│       │   └── inventory.js               # Fastify routes — GET=queries, POST/PUT/DELETE=commands
│       └── middleware/
│           └── errorHandler.js
```

---

## Database Tables

| Table             | Purpose                                           |
| ----------------- | -------------------------------------------------- |
| `items`           | Inventory item catalog                            |
| `stock_movements` | History of every stock in/out/adjustment           |
| `event_log`       | Persistent log of all events on the bus           |

---

## Prerequisites

- **Node.js 22+**
  Check with: `node --version`

> Uses Node 22's native SQLite module (`node:sqlite`). No additional drivers needed.

---

## How to Run the Project

### 1. Install dependencies

```bash
npm install
```

### 2. Run the server

```bash
# Development mode (restarts on save)
npm run dev

# Or normal mode
npm start
```

The server starts at: **http://localhost:3001**

> The `inventory.db` database is created automatically on first startup.

### 3. Verify it's working

```
GET http://localhost:3001/
```

Response:

```json
{
  "status": "ok",
  "project": "Node - Fastify CQRS + Event-Driven",
  "architecture": "CQRS + EventEmitter Bus"
}
```

In the server console you will see:

```
✅ [EventBus] 4 handlers registrados
🚀 Servidor CQRS corriendo en http://localhost:3001
📡 Bus de eventos activo
```

---

## How to Test It in Postman

### Base URL

```
http://localhost:3001
```

---

### COMMANDS (mutate state + trigger events)

#### 1. Create an item

**POST** `/inventory/items`

```json
{
  "sku": "LAP-001",
  "name": "Laptop Pro 15",
  "description": "Laptop de alto rendimiento",
  "quantity": 10,
  "minStock": 5,
  "unitPrice": 25999.99,
  "category": "electronica"
}
```

In the console you will see: `📦 [AUDIT] Nuevo ítem creado: "Laptop Pro 15" | SKU: LAP-001`

#### 2. Stock in

**PUT** `/inventory/items/{id}/stock`

```json
{
  "type": "in",
  "quantity": 20,
  "reason": "Reposición de mercancía"
}
```

#### 3. Stock out

**PUT** `/inventory/items/{id}/stock`

```json
{
  "type": "out",
  "quantity": 8,
  "reason": "Venta al cliente #1042"
}
```

If stock drops below `minStock`, you will see in the console:
`⚠️  [STOCK ALERT] "Laptop Pro 15" (SKU: LAP-001) | Stock actual: 2 | Mínimo: 5`

#### 4. Stock adjustment (physical inventory)

**PUT** `/inventory/items/{id}/stock`

```json
{
  "type": "adjust",
  "quantity": 15,
  "reason": "Ajuste tras conteo físico"
}
```

Valid values for `type`: `"in"` · `"out"` · `"adjust"`

#### 5. Update item data

**PUT** `/inventory/items/{id}`

```json
{
  "name": "Laptop Pro 15 v2",
  "unitPrice": 23999.99,
  "minStock": 8
}
```

All fields are optional.

#### 6. Delete item

**DELETE** `/inventory/items/{id}`

---

### QUERIES (read-only, no side effects)

#### 7. List all items

**GET** `/inventory/items`

Optional query params:

- `category` → filters by category
- `lowStock=true` → only items with low or minimum stock
- `skip` / `take` → pagination

```
GET /inventory/items
GET /inventory/items?category=electronica
GET /inventory/items?lowStock=true
GET /inventory/items?skip=0&take=10
```

#### 8. View a specific item

**GET** `/inventory/items/{id}`

#### 9. Low stock items

**GET** `/inventory/items/low-stock`

Returns all items where `quantity <= minStock`.

#### 10. Movement history for an item

**GET** `/inventory/items/{id}/movements`

Shows the complete history of stock-ins, stock-outs, and adjustments for that item.

#### 11. System event log

**GET** `/inventory/events/log`

Query params:

- `limit` → maximum number of events (default 50)

Shows all events that have passed through the bus, in descending chronological order. You will see `item.created`, `stock.updated`, `item.deleted`, etc. along with their full payload.

---

## Recommended Full Flow in Postman

1. `POST /inventory/items` — create an item with `quantity: 8` and `minStock: 5`
2. `GET /inventory/items` — confirm it appears with `isLowStock: false`
3. `PUT /inventory/items/{id}/stock` with `type: "out", quantity: 4` — drops to 4 (below minimum)
4. Check the console — you will see the `⚠️ STOCK ALERT`
5. `GET /inventory/items/low-stock` — it appears in the low stock list
6. `PUT /inventory/items/{id}/stock` with `type: "in", quantity: 20` — restock
7. `GET /inventory/items/{id}/movements` — see the history of the 2 movements
8. `GET /inventory/events/log` — see all events: `item.created`, `stock.updated` x2

---

## Error Scenarios to Test

| Scenario           | Request                                | Expected Error |
| ------------------ | --------------------------------------- | -------------- |
| Duplicate SKU       | POST with the same sku                 | 409            |
| Insufficient stock  | type: "out" with more quantity than stock | 409         |
| Item doesn't exist  | GET /inventory/items/id-falso          | 404            |
| Invalid type        | PUT stock with type: "entrada"         | 422            |
| Missing fields      | POST without sku or category           | 422            |

---

## Postman Collection (import)

Save as `n2-inventory.postman_collection.json`:

```json
{
  "info": {
    "name": "Node - Fastify CQRS + Event-Driven",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "variable": [
    { "key": "base_url", "value": "http://localhost:3001" },
    { "key": "item_id", "value": "" }
  ],
  "item": [
    {
      "name": "Health Check",
      "request": { "method": "GET", "url": "{{base_url}}/" }
    },
    {
      "name": "Commands",
      "item": [
        {
          "name": "Create Item",
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "const r = pm.response.json(); if(r.id) pm.collectionVariables.set('item_id', r.id);"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "url": "{{base_url}}/inventory/items",
            "header": [{ "key": "Content-Type", "value": "application/json" }],
            "body": {
              "mode": "raw",
              "raw": "{\"sku\": \"LAP-001\", \"name\": \"Laptop Pro\", \"quantity\": 10, \"minStock\": 5, \"unitPrice\": 25999.99, \"category\": \"electronica\"}"
            }
          }
        },
        {
          "name": "Stock IN",
          "request": {
            "method": "PUT",
            "url": "{{base_url}}/inventory/items/{{item_id}}/stock",
            "header": [{ "key": "Content-Type", "value": "application/json" }],
            "body": {
              "mode": "raw",
              "raw": "{\"type\": \"in\", \"quantity\": 20, \"reason\": \"Reposicion\"}"
            }
          }
        },
        {
          "name": "Stock OUT",
          "request": {
            "method": "PUT",
            "url": "{{base_url}}/inventory/items/{{item_id}}/stock",
            "header": [{ "key": "Content-Type", "value": "application/json" }],
            "body": {
              "mode": "raw",
              "raw": "{\"type\": \"out\", \"quantity\": 8, \"reason\": \"Venta al cliente\"}"
            }
          }
        },
        {
          "name": "Stock ADJUST",
          "request": {
            "method": "PUT",
            "url": "{{base_url}}/inventory/items/{{item_id}}/stock",
            "header": [{ "key": "Content-Type", "value": "application/json" }],
            "body": {
              "mode": "raw",
              "raw": "{\"type\": \"adjust\", \"quantity\": 15, \"reason\": \"Conteo fisico\"}"
            }
          }
        },
        {
          "name": "Update Item",
          "request": {
            "method": "PUT",
            "url": "{{base_url}}/inventory/items/{{item_id}}",
            "header": [{ "key": "Content-Type", "value": "application/json" }],
            "body": {
              "mode": "raw",
              "raw": "{\"unitPrice\": 23999.99, \"minStock\": 8}"
            }
          }
        },
        {
          "name": "Delete Item",
          "request": {
            "method": "DELETE",
            "url": "{{base_url}}/inventory/items/{{item_id}}"
          }
        }
      ]
    },
    {
      "name": "Queries",
      "item": [
        {
          "name": "List All Items",
          "request": { "method": "GET", "url": "{{base_url}}/inventory/items" }
        },
        {
          "name": "Filter by Category",
          "request": {
            "method": "GET",
            "url": "{{base_url}}/inventory/items?category=electronica"
          }
        },
        {
          "name": "Get Item",
          "request": {
            "method": "GET",
            "url": "{{base_url}}/inventory/items/{{item_id}}"
          }
        },
        {
          "name": "Low Stock Items",
          "request": {
            "method": "GET",
            "url": "{{base_url}}/inventory/items/low-stock"
          }
        },
        {
          "name": "Stock Movements",
          "request": {
            "method": "GET",
            "url": "{{base_url}}/inventory/items/{{item_id}}/movements"
          }
        },
        {
          "name": "Event Log",
          "request": {
            "method": "GET",
            "url": "{{base_url}}/inventory/events/log"
          }
        }
      ]
    }
  ]
}
```

---

## Deployment on Render

This project is deployed as a **Web Service** on [Render](https://render.com).

### Deployment steps

1. In the Render dashboard, create a new **Web Service** and connect the repository.

2. Configure the service:

   | Field | Value |
   |-------|-------|
   | **Environment** | `Node` |
   | **Build Command** | `npm install` |
   | **Start Command** | `npm start` |

3. No environment variables are required. The `inventory.db` database is created automatically on first startup in the container's filesystem.

> Render's free plan uses an **ephemeral filesystem**: the event log and inventory reset with every new deploy. For real production use, an external database is recommended.

4. Once deployed, copy the public URL (e.g. `https://node-fastify-cqrs.onrender.com`) and paste it into the **API Explorer** settings panel to point to the production environment.
