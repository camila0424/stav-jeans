import { Request, Response } from 'express'
import { createPaymentIntent, constructWebhookEvent } from '../services/stripe.service'
import { priceCart, CartError } from '../services/pricing.service'
import { isValidCustomer, savePendingCheckout, ensureOrderForPayment } from '../services/order.service'

export async function initiatePayment(req: Request, res: Response) {
  try {
    const { items, customer, notes } = req.body ?? {}

    if (!isValidCustomer(customer)) {
      return res.status(400).json({ error: 'Faltan datos del cliente' })
    }

    // El importe se calcula en el servidor a partir de los productos; nunca del cliente
    const cart = await priceCart(items)
    const paymentIntent = await createPaymentIntent(cart.total)

    // Se guardan los datos del pedido: si el cliente paga y cierra la pestaña, el webhook crea el pedido
    await savePendingCheckout(
      paymentIntent.id,
      customer,
      cart.lines.map(l => ({ variant_id: l.variant_id, quantity: l.quantity })),
      typeof notes === 'string' ? notes : ''
    )

    res.json({
      clientSecret: paymentIntent.client_secret,
      subtotal: cart.subtotal,
      shipping: cart.shipping,
      total: cart.total,
    })
  } catch (error) {
    if (error instanceof CartError) {
      return res.status(error.status).json({ error: error.message })
    }
    console.error('Error al iniciar el pago:', error)
    res.status(500).json({ error: 'Error al iniciar el pago' })
  }
}

export async function handleWebhook(req: Request, res: Response) {
  const signature = req.headers['stripe-signature'] as string

  let event
  try {
    event = await constructWebhookEvent(req.body, signature)
  } catch (error) {
    return res.status(400).json({ error: 'Webhook error' })
  }

  try {
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as any
      // Si el navegador ya creó el pedido no hace nada; si no, lo crea con los datos guardados
      await ensureOrderForPayment(paymentIntent.id, paymentIntent.amount)
    }

    res.json({ received: true })
  } catch (error) {
    console.error('Error procesando webhook:', error)
    // 500 hace que Stripe reintente el webhook más tarde
    res.status(500).json({ error: 'Error procesando webhook' })
  }
}
