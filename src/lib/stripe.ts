import { loadStripe } from '@stripe/stripe-js';
import type { Stripe } from '@stripe/stripe-js';

const publicKey: string | undefined = import.meta.env.VITE_STRIPE_PUBLIC_KEY;

let stripePromise: Promise<Stripe | null> | null = null;

/** Indica si la clave pública de Stripe está configurada en este despliegue. */
export function isStripeConfigured(): boolean {
  return Boolean(publicKey);
}

/**
 * Carga Stripe solo cuando se necesita (checkout), nunca al arrancar la web.
 * Devuelve null si falta la clave, en vez de lanzar un error en consola.
 */
export function getStripe(): Promise<Stripe | null> {
  if (!publicKey) return Promise.resolve(null);
  if (!stripePromise) stripePromise = loadStripe(publicKey);
  return stripePromise;
}
