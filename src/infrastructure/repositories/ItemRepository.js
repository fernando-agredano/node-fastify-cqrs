const { v4: uuidv4 } = require('uuid')

class ItemRepository {
  constructor(pool) { this.pool = pool }

  async findAll({ category, lowStock, skip = 0, take = 20 } = {}) {
    const conditions = []; const params = []
    if (category) { conditions.push(`category = $${params.length+1}`); params.push(category) }
    if (lowStock) conditions.push('quantity <= min_stock')
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    params.push(Number(take), Number(skip))
    const { rows } = await this.pool.query(
      `SELECT * FROM items ${where} ORDER BY created_at DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    )
    return rows.map(this._toDto)
  }

  async findById(id) {
    const { rows } = await this.pool.query('SELECT * FROM items WHERE id = $1', [id])
    return rows[0] ? this._toDto(rows[0]) : null
  }

  async findBySku(sku) {
    const { rows } = await this.pool.query('SELECT * FROM items WHERE sku = $1', [sku])
    return rows[0] ? this._toDto(rows[0]) : null
  }

  async create({ sku, name, description, quantity, minStock, unitPrice, category }) {
    const { rows } = await this.pool.query(
      `INSERT INTO items (sku, name, description, quantity, min_stock, unit_price, category)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [sku, name, description ?? null, quantity, minStock, unitPrice, category]
    )
    return this._toDto(rows[0])
  }

  async update(id, fields) {
    const sets = []; const params = []
    const map = { unitPrice: 'unit_price', minStock: 'min_stock' }
    const allowed = ['name', 'description', 'unit_price', 'min_stock', 'category']
    for (const [key, val] of Object.entries(fields)) {
      const col = map[key] ?? key
      if (allowed.includes(col) && val !== undefined) {
        sets.push(`${col} = $${params.length+1}`)
        params.push(val)
      }
    }
    if (!sets.length) return this.findById(id)
    sets.push('updated_at = NOW()')
    params.push(id)
    const { rows } = await this.pool.query(
      `UPDATE items SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`, params
    )
    return this._toDto(rows[0])
  }

  async updateQuantity(id, newQuantity) {
    const { rows } = await this.pool.query(
      'UPDATE items SET quantity=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
      [newQuantity, id]
    )
    return this._toDto(rows[0])
  }

  async delete(id) {
    await this.pool.query('DELETE FROM items WHERE id = $1', [id])
  }

  async recordMovement({ itemId, type, quantity, reason, before, after }) {
    await this.pool.query(
      'INSERT INTO stock_movements (item_id, type, quantity, reason, before, after) VALUES ($1,$2,$3,$4,$5,$6)',
      [itemId, type, quantity, reason ?? null, before, after]
    )
  }

  async getMovements(itemId) {
    const { rows } = await this.pool.query(
      'SELECT * FROM stock_movements WHERE item_id = $1 ORDER BY created_at DESC',
      [itemId]
    )
    return rows
  }

  async getEventLog({ limit = 50 } = {}) {
    const { rows } = await this.pool.query(
      'SELECT * FROM event_log ORDER BY occurred_at DESC LIMIT $1',
      [Number(limit)]
    )
    return rows
  }

  async count({ lowStock } = {}) {
    const where = lowStock ? 'WHERE quantity <= min_stock' : ''
    const { rows } = await this.pool.query(`SELECT COUNT(*) as total FROM items ${where}`)
    return Number(rows[0].total)
  }

  _toDto(row) {
    return {
      id: row.id, sku: row.sku, name: row.name, description: row.description,
      quantity: row.quantity, minStock: row.min_stock,
      unitPrice: Number(row.unit_price), category: row.category,
      isLowStock: row.quantity <= row.min_stock,
      createdAt: row.created_at, updatedAt: row.updated_at,
    }
  }
}

module.exports = { ItemRepository }
