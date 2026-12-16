import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import useCart from '../hooks/useCart';
import Button from '../components/common/Button';
import { createOrder, createPaymentIntent } from '../services/api';
import { getStripe, isStripeConfigured } from '../lib/stripe';
import { getShipping } from '../config/shipping';
import type { CheckoutFormData, OrderPaymentInfo } from '../services/api';
import type { CartItem, Order } from '../types';

const CHECKOUT_FORM_STORAGE_KEY = 'stav_checkout_form';

function formatPrice(n: number) {
  return n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

function CheckoutPage() {
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  // Importes confirmados por el servidor al iniciar el pago
  const [amounts, setAmounts] = useState<{ subtotal: number; shipping: number; total: number } | null>(null);
  const stripeReady = isStripeConfigured();
  const orderCompleted = useRef(false);

  const [form, setForm] = useState<CheckoutFormData>(() => {
    const saved = sessionStorage.getItem(CHECKOUT_FORM_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved) as CheckoutFormData;
      } catch {
        // ignore malformed storage
      }
    }
    return { name: '', email: '', phone: '', address: '', city: '', postal_code: '', notes: '' };
  });

  // Tras una redirección de pago (p. ej. Bizum), Stripe vuelve aquí con el
  // resultado en la query string en lugar de invocar directamente onSuccess.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const redirectSecret = params.get('payment_intent_client_secret');
    const savedFormRaw = sessionStorage.getItem(CHECKOUT_FORM_STORAGE_KEY);
    if (!redirectSecret || !savedFormRaw) return;

    (async () => {
      const stripe = await getStripe();
      if (!stripe) return;

      setLoading(true);
      const { paymentIntent } = await stripe.retrievePaymentIntent(redirectSecret);

      if (paymentIntent?.status === 'succeeded') {
        try {
          const savedForm = JSON.parse(savedFormRaw) as CheckoutFormData;
          const order = await createOrder(savedForm, items, {
            method: 'stripe',
            paymentIntentId: paymentIntent.id,
          });
          orderCompleted.current = true;
          sessionStorage.removeItem(CHECKOUT_FORM_STORAGE_KEY);
          clearCart();
          navigate('/pedido-confirmado', { state: { orderId: order.id }, replace: true });
          return;
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Error al procesar el pedido tras el pago.');
        }
      } else {
        setError('El pago no se completó. Inténtalo de nuevo.');
      }
      window.history.replaceState({}, '', '/checkout');
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (items.length === 0 && !orderCompleted.current) {
      navigate('/carrito');
    }
  }, [items, navigate]);

  if (items.length === 0 && !orderCompleted.current) return null;

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  }

  async function handleContinueToPayment(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      sessionStorage.setItem(CHECKOUT_FORM_STORAGE_KEY, JSON.stringify(form));
      const result = await createPaymentIntent(form, items);
      setAmounts({ subtotal: result.subtotal, shipping: result.shipping, total: result.total });
      setClientSecret(result.clientSecret);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al iniciar el pago. Por favor, inténtalo de nuevo.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleOrderSuccess(order: Order) {
    orderCompleted.current = true;
    sessionStorage.removeItem(CHECKOUT_FORM_STORAGE_KEY);
    clearCart();
    navigate('/pedido-confirmado', { state: { orderId: order.id } });
  }

  if (clientSecret) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10">
        <h1 className="font-heading text-4xl text-navy mb-8">Finalizar compra</h1>
        <Elements stripe={getStripe()} options={{ clientSecret, locale: 'es' }}>
          <StripePaymentStep
            formData={form}
            items={items}
            total={amounts?.total ?? total + getShipping(total)}
            error={error}
            onError={setError}
            onBack={() => setClientSecret(null)}
            onSuccess={handleOrderSuccess}
          />
        </Elements>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="font-heading text-4xl text-navy mb-8">Finalizar compra</h1>

      <form onSubmit={handleContinueToPayment} className="flex flex-col gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Nombre completo</label>
          <input
            name="name"
            required
            value={form.name}
            onChange={handleChange}
            className="w-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input
            name="email"
            type="email"
            required
            value={form.email}
            onChange={handleChange}
            className="w-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Teléfono</label>
          <input
            name="phone"
            type="tel"
            required
            value={form.phone}
            onChange={handleChange}
            className="w-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Dirección (calle y número)</label>
          <input
            name="address"
            required
            value={form.address}
            onChange={handleChange}
            className="w-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Ciudad</label>
            <input
              name="city"
              required
              value={form.city}
              onChange={handleChange}
              className="w-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Código postal</label>
            <input
              name="postal_code"
              required
              value={form.postal_code}
              onChange={handleChange}
              className="w-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Notas <span className="text-gray-400 font-normal">(opcional)</span>
          </label>
          <textarea
            name="notes"
            rows={3}
            value={form.notes}
            onChange={handleChange}
            placeholder="Instrucciones especiales de entrega, referencias..."
            className="w-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-navy resize-none"
          />
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-4 py-3">
            {error}
          </p>
        )}

        {!stripeReady && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-4 py-3">
            El pago online no está disponible en este momento. Inténtalo más tarde o escríbenos por WhatsApp.
          </p>
        )}

        <div className="border-t pt-4 flex flex-col gap-3">
          <dl className="text-sm text-gray-600 flex flex-col gap-1">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatPrice(total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Envío</dt>
              <dd>{getShipping(total) === 0 ? 'Gratis' : formatPrice(getShipping(total))}</dd>
            </div>
          </dl>
          <div className="flex justify-between items-center">
            <span className="font-semibold text-lg text-navy">
              Total: {formatPrice(total + getShipping(total))}
            </span>
            <Button type="submit" loading={loading} disabled={!stripeReady} size="lg">
              Continuar al pago
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface StripePaymentStepProps {
  formData: CheckoutFormData;
  items: CartItem[];
  total: number;
  error: string | null;
  onError: (message: string | null) => void;
  onBack: () => void;
  onSuccess: (order: Order) => void;
}

function StripePaymentStep({
  formData,
  items,
  total,
  error,
  onError,
  onBack,
  onSuccess,
}: StripePaymentStepProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    onError(null);

    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/checkout`,
      },
      redirect: 'if_required',
    });

    if (confirmError) {
      onError(confirmError.message ?? 'Error al procesar el pago.');
      setLoading(false);
      return;
    }

    if (paymentIntent?.status === 'succeeded') {
      const payment: OrderPaymentInfo = { method: 'stripe', paymentIntentId: paymentIntent.id };
      try {
        const order = await createOrder(formData, items, payment);
        onSuccess(order);
        return;
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Error al crear el pedido.');
      }
    }

    setLoading(false);
  }

  return (
    <form onSubmit={handlePay} className="flex flex-col gap-4">
      <PaymentElement />

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-4 py-3">
          {error}
        </p>
      )}

      <div className="border-t pt-4 flex justify-between items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          disabled={loading}
          className="text-sm text-navy underline disabled:opacity-50 cursor-pointer"
        >
          Volver
        </button>
        <span className="font-semibold text-lg text-navy">
          Total: {formatPrice(total)}
        </span>
        <Button type="submit" loading={loading} disabled={!stripe || !elements} size="lg">
          Pagar
        </Button>
      </div>
    </form>
  );
}

export default CheckoutPage;
