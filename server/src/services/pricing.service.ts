import pool from '../db/connection'

// Reglas de envío: única fuente de verdad en el servidor.
// (El frontend tiene una copia en src/config/shipping.ts, mantenerlas iguales.)
export const FREE_SHIPPING_FROM = 80
export const SHIPPING_COST = 5.99

export class CartError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export interface PricedLine {
  product_id: string
  variant_id: string
  quantity: number
  unit_price: number
  product_name: string
}

export interface PricedCart {
  lines: PricedLine[]
  subtotal: number
  shipping: number
  total: number
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_QTY_PER_LINE = 20

/**
 * Recalcula el carrito usando SOLO datos de la base de datos.
 * Del cliente solo se aceptan variant_id y quantity: los precios nunca.
 */
export async function priceCart(rawItems: unknown): Promise<PricedCart> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new CartError('El carrito está vacío')
  }

  // Une líneas repetidas de la misma variante
  const wanted = new Map<string, number>()
  for (const raw of rawItems) {
    const variantId = raw?.variant_id
    const quantity = raw?.quantity
    if (typeof variantId !== 'string' || !UUID_RE.test(variantId)) {
      throw new CartError('Producto inválido en el carrito. Recarga la página e inténtalo de nuevo.')
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_LINE) {
      throw new CartError('Cantidad inválida en el carrito')
    }
    wanted.set(variantId, (wanted.get(variantId) ?? 0) + quantity)
  }

  const { rows } = await pool.query(
    `SELECT v.id AS variant_id, v.stock, v.size, v.color,
            p.id AS product_id, p.name, p.is_active,
            COALESCE(NULLIF(p.sale_price, 0), p.price) AS unit_price
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     WHERE v.id = ANY($1::uuid[])`,
    [Array.from(wanted.keys())]
  )

  const byVariant = new Map(rows.map(r => [r.variant_id as string, r]))
  const lines: PricedLine[] = []
  let subtotalCents = 0

  for (const [variantId, quantity] of wanted) {
    const row = byVariant.get(variantId)
    if (!row || !row.is_active) {
      throw new CartError('Algún producto de tu carrito ya no está disponible. Revisa tu carrito.')
    }
    if (row.stock < quantity) {
      throw new CartError(
        `No hay stock suficiente de "${row.name}" (talla ${row.size}, ${row.color}). Quedan ${Math.max(row.stock, 0)}.`,
        409
      )
    }
    const unitCents = Math.round(parseFloat(row.unit_price) * 100)
    subtotalCents += unitCents * quantity
    lines.push({
      product_id: row.product_id,
      variant_id: variantId,
      quantity,
      unit_price: unitCents / 100,
      product_name: row.name,
    })
  }

  const subtotal = subtotalCents / 100
  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_COST
  const total = Math.round((subtotal + shipping) * 100) / 100

  return { lines, subtotal, shipping, total }
}
