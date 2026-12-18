import pool from '../db/connection'
import { priceCart, CartError } from './pricing.service'
import { confirmPayment, refundPayment } from './stripe.service'
import { sendOrderConfirmation, sendNewOrderNotification } from './email.service'

export interface CheckoutCustomer {
  name: string
  email: string
  phone: string
  address: string
  city: string
  postal_code: string
}

// Los datos del pedido (cliente, productos, notas) NO vienen de quien llama: se leen de lo que el
// servidor guardó al iniciar el pago. Así nadie puede cambiar qué se compra después de pagar.
export interface PaidOrderInput {
  paymentIntentId: string
  paymentMethod?: string
}

export function isValidCustomer(c: any): c is CheckoutCustomer {
  return Boolean(c?.name && c?.email && c?.phone && c?.address && c?.city && c?.postal_code)
}

/**
 * Guarda los datos del checkout al iniciar el pago. Si el cliente paga pero cierra la
 * pestaña antes de que el navegador cree el pedido, el webhook de Stripe usa estos datos
 * para crearlo igualmente.
 */
export async function savePendingCheckout(
  paymentIntentId: string,
  customer: CheckoutCustomer,
  items: { variant_id: string; quantity: number }[],
  notes: string
) {
  await pool.query(
    `INSERT INTO pending_checkouts (payment_intent_id, customer, items, notes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (payment_intent_id) DO NOTHING`,
    [paymentIntentId, JSON.stringify(customer), JSON.stringify(items), notes]
  )
  // Limpieza de checkouts abandonados de hace más de 30 días
  await pool.query(`DELETE FROM pending_checkouts WHERE created_at < NOW() - INTERVAL '30 days'`)
}

/**
 * Crea el pedido de un pago YA cobrado. Es idempotente: si ese pago ya tiene pedido
 * (porque llegó antes el navegador o el webhook) devuelve el existente sin duplicar.
 * Si no se puede crear el pedido después de cobrar, reembolsa el pago.
 */
export async function createPaidOrder(
  input: PaidOrderInput
): Promise<{ order: any; created: boolean }> {
  const { paymentIntentId } = input

  const client = await pool.connect()
  let paymentVerified = false
  try {
    await client.query('BEGIN')
    // Bloqueo por pago: navegador y webhook pueden llegar a la vez, solo uno crea el pedido
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [paymentIntentId])

    const existing = await client.query(
      'SELECT * FROM orders WHERE stripe_payment_id = $1', [paymentIntentId]
    )
    if (existing.rows.length > 0) {
      await client.query('COMMIT')
      return { order: existing.rows[0], created: false }
    }

    // Datos guardados por el servidor al iniciar este pago. Si no existen, el pago no es de esta tienda
    // (o ya se reembolsó): no se crea ningún pedido.
    const pending = await client.query(
      'SELECT * FROM pending_checkouts WHERE payment_intent_id = $1', [paymentIntentId]
    )
    if (pending.rows.length === 0) {
      throw new CartError('No se reconoce este pago. Si te han cobrado, contacta con nosotros.', 400)
    }
    const customer = pending.rows[0].customer as CheckoutCustomer
    const items = pending.rows[0].items
    const notes: string = pending.rows[0].notes ?? ''

    // Verifica con Stripe que el pago está cobrado. Desde aquí, cualquier fallo implica reembolso.
    const paymentIntent = await confirmPayment(paymentIntentId)
    if (paymentIntent.status !== 'succeeded') {
      throw new CartError('El pago no se ha completado', 402)
    }
    paymentVerified = true

    // Precios y total SIEMPRE recalculados en el servidor; deben coincidir con lo cobrado
    const cart = await priceCart(items)
    if (paymentIntent.amount !== Math.round(cart.total * 100)) {
      throw new CartError('El importe pagado no coincide con el pedido.', 409)
    }

    let customerResult = await client.query(
      'SELECT id FROM customers WHERE email = $1', [customer.email]
    )
    if (customerResult.rows.length === 0) {
      customerResult = await client.query(`
        INSERT INTO customers (name, email, phone, address, city, postal_code)
        VALUES ($1, $2, $3, $4, $5, $6) RETURNING id
      `, [customer.name, customer.email, customer.phone, customer.address, customer.city, customer.postal_code])
    } else {
      // Actualiza con los datos de envío más recientes
      await client.query(`
        UPDATE customers SET name=$1, phone=$2, address=$3, city=$4, postal_code=$5 WHERE id=$6
      `, [customer.name, customer.phone, customer.address, customer.city, customer.postal_code, customerResult.rows[0].id])
    }
    const customerId = customerResult.rows[0].id

    const orderResult = await client.query(`
      INSERT INTO orders (customer_id, payment_method, payment_status, status, stripe_payment_id, subtotal, shipping, total, notes)
      VALUES ($1, $2, 'paid', 'confirmed', $3, $4, $5, $6, $7) RETURNING *
    `, [customerId, input.paymentMethod ?? 'stripe', paymentIntentId, cart.subtotal, cart.shipping, cart.total, notes])
    const order = orderResult.rows[0]

    for (const line of cart.lines) {
      await client.query(`
        INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price)
        VALUES ($1, $2, $3, $4, $5)
      `, [order.id, line.product_id, line.variant_id, line.quantity, line.unit_price])

      // Descuento condicional: nunca deja el stock en negativo
      const stockUpdate = await client.query(
        'UPDATE product_variants SET stock = stock - $1 WHERE id = $2 AND stock >= $1',
        [line.quantity, line.variant_id]
      )
      if (stockUpdate.rowCount === 0) {
        throw new CartError(`Se agotó el stock de "${line.product_name}" mientras pagabas.`, 409)
      }
    }

    await client.query('COMMIT')
    await pool.query('DELETE FROM pending_checkouts WHERE payment_intent_id = $1', [paymentIntentId])

    // Emails: un fallo aquí no debe romper el pedido ya cobrado
    try {
      await sendOrderConfirmation(customer.email, customer.name, order.id, cart.lines, cart.total)
      await sendNewOrderNotification(order.id, customer.name, cart.total, cart.lines)
    } catch (emailError) {
      console.error('Error enviando emails del pedido:', emailError)
    }

    return { order, created: true }
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)

    // Si el pago ya estaba cobrado y no se pudo crear el pedido, se devuelve el dinero
    if (paymentVerified) {
      try {
        await refundPayment(paymentIntentId)
        console.error(`Pedido fallido tras el cobro, pago reembolsado: ${paymentIntentId}`, error)
        await pool.query('DELETE FROM pending_checkouts WHERE payment_intent_id = $1', [paymentIntentId])
        if (error instanceof CartError) {
          throw new CartError(`${error.message} Tu pago ha sido reembolsado.`, error.status)
        }
        throw new CartError('No se pudo crear el pedido. Tu pago ha sido reembolsado.', 500)
      } catch (refundError) {
        if (refundError instanceof CartError) throw refundError
        console.error(`PAGO SIN PEDIDO Y SIN REEMBOLSO: ${paymentIntentId}`, error, refundError)
        throw new CartError(
          'No se pudo crear el pedido. Contacta con nosotros indicando tu email y no repitas el pago.',
          500
        )
      }
    }
    throw error
  } finally {
    client.release()
  }
}

/**
 * Para el webhook: asegura que un pago cobrado tenga pedido.
 * Usa los datos guardados al iniciar el pago si el navegador no llegó a crear el pedido.
 */
export async function ensureOrderForPayment(paymentIntentId: string, amountCents: number) {
  const existing = await pool.query(
    'SELECT * FROM orders WHERE stripe_payment_id = $1', [paymentIntentId]
  )
  if (existing.rows.length > 0) {
    // Pedido ya creado por el navegador. Solo se asegura que figure como pagado.
    await pool.query(
      `UPDATE orders SET payment_status='paid', status=CASE WHEN status='pending' THEN 'confirmed' ELSE status END, updated_at=NOW()
       WHERE stripe_payment_id=$1 AND payment_status <> 'paid'`,
      [paymentIntentId]
    )
    return
  }

  try {
    const { created } = await createPaidOrder({ paymentIntentId })
    if (created) console.log(`Pedido recuperado por webhook para el pago ${paymentIntentId}`)
  } catch (error) {
    console.error(
      `El webhook no pudo crear el pedido del pago ${paymentIntentId} (${(amountCents / 100).toFixed(2)} EUR). Revisar en Stripe:`,
      error
    )
  }
}
