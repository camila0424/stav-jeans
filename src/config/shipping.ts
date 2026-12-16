// Reglas de envío mostradas al cliente.
// El importe real que se cobra lo calcula el servidor (server/src/services/pricing.service.ts):
// mantener ambos archivos con los mismos valores.
export const FREE_SHIPPING_FROM = 80;
export const SHIPPING_COST = 5.99;

export function getShipping(subtotal: number): number {
  return subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_COST;
}
