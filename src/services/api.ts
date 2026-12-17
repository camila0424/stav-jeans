import type { CartItem, Order, Product, User } from '../types/index';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('stav_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function getAdminAuthHeaders(): HeadersInit {
  const stored = localStorage.getItem('stav_admin');
  if (!stored) return {};
  try {
    const { token } = JSON.parse(stored) as { token: string };
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    let message = `API error ${res.status}`;
    try {
      const body = await res.json();
      message = body?.detail ?? body?.message ?? body?.error ?? JSON.stringify(body) ?? message;
    } catch {
      // body is not JSON, keep default message
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

// ── Productos (público) ────────────────────────────────────────────────────

export function getProducts(filters?: {
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string;
  sort?: string;
}): Promise<Product[]> {
  const params = new URLSearchParams();
  if (filters?.category) params.set('category', filters.category);
  if (filters?.minPrice != null) params.set('min_price', String(filters.minPrice));
  if (filters?.maxPrice != null) params.set('max_price', String(filters.maxPrice));
  if (filters?.size) params.set('size', filters.size);
  if (filters?.sort) params.set('sort', filters.sort);
  const qs = params.toString();
  return request<Product[]>(`/products/${qs ? `?${qs}` : ''}`);
}

export function getProductById(id: string): Promise<Product> {
  return request<Product>(`/products/${id}/`);
}

export function getProduct(slug: string): Promise<Product> {
  return request<Product>(`/products/${slug}/`);
}

export function getProductsByCategory(category: string): Promise<Product[]> {
  return getProducts({ category });
}

export function getFeaturedProducts(): Promise<Product[]> {
  return request<Product[]>('/products/?featured=true');
}

export function getCategories() {
  return request('/categories/');
}

// ── Productos (admin) ──────────────────────────────────────────────────────

export interface ProductPayload {
  name: string;
  description: string;
  price: number;
  sale_price?: number | null;
  category: string;
  is_active: boolean;
  is_featured: boolean;
  images: string[];
  variants: Array<{ size: string; color: string; color_hex: string; stock: number }>;
}

export function adminCreateProduct(data: ProductPayload): Promise<Product> {
  return request<Product>('/products/', {
    method: 'POST',
    body: JSON.stringify(data),
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    },
  });
}

export function adminUpdateProduct(id: string, data: ProductPayload): Promise<Product> {
  return request<Product>(`/products/${id}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
    headers: {
      'Content-Type': 'application/json',
      ...getAdminAuthHeaders(),
    },
  });
}

export function adminDeleteProduct(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/products/${id}/`, {
    method: 'DELETE',
    headers: getAdminAuthHeaders(),
  });
}

export function adminUploadImage(
  base64: string,
  folder = 'stavjeans/products'
): Promise<{ url: string; public_id: string }> {
  return request<{ url: string; public_id: string }>('/admin/upload', {
    method: 'POST',
    body: JSON.stringify({ image: base64, folder }),
    headers: getAdminAuthHeaders(),
  });
}

const CLOUDINARY_CLOUD_NAME: string = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? 'dh5xe3fva';
const CLOUDINARY_UPLOAD_PRESET: string | undefined = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

// Las fotos de móvil pesan varios MB: se reducen antes de subirlas (más rápido y sin fallos por tamaño)
async function shrinkImage(file: File, maxSide = 2000, quality = 0.85): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    // Formato que el navegador no puede decodificar: se sube el original
    return file;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadImageToCloudinary(file: File): Promise<string> {
  const image = await shrinkImage(file);

  // Sin upload preset configurado se sube a través del backend (que tiene las claves de Cloudinary)
  if (!CLOUDINARY_UPLOAD_PRESET) {
    const { url } = await adminUploadImage(await blobToDataUrl(image));
    return url;
  }

  const formData = new FormData();
  formData.append('file', image, file.name);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body?.error?.message ?? '';
    } catch { /* ignore */ }
    throw new Error(`Error subiendo imagen a Cloudinary${detail ? `: ${detail}` : ` (HTTP ${res.status})`}`);
  }
  const data = await res.json();
  if (!data.secure_url) throw new Error('Cloudinary no devolvió URL de imagen. Verifica el upload preset.');
  return data.secure_url;
}

// ── Auth ───────────────────────────────────────────────────────────────────

export function loginAdmin(data: {
  email: string;
  password: string;
}): Promise<{ token: string; email: string }> {
  return request<{ token: string; email: string }>('/auth/login/', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function loginUser(data: {
  email: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  return request<{ token: string; user: User }>('/auth/login/', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function registerUser(data: {
  name: string;
  email: string;
  password: string;
}): Promise<{ message: string }> {
  const [firstName, ...rest] = data.name.trim().split(' ');
  return request<{ message: string }>('/auth/register/', {
    method: 'POST',
    body: JSON.stringify({
      firstName,
      lastName: rest.join(' '),
      email: data.email,
      password: data.password,
    }),
  });
}

export function getMe(): Promise<User> {
  return request<User>('/auth/me/', { headers: getAuthHeaders() });
}

export function getProfile(): Promise<User> {
  return getMe();
}

// ── Órdenes ────────────────────────────────────────────────────────────────

export interface CheckoutFormData {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postal_code: string;
  notes?: string;
}

export interface OrderPaymentInfo {
  method: string;
  paymentIntentId?: string;
}

// Convierte el carrito en {variante, cantidad}; el precio nunca viaja desde el navegador
function toOrderItems(items: CartItem[]): { variant_id: string; quantity: number }[] {
  return items.map(item => {
    const variants = item.product.variants;
    if (!variants || variants.length === 0) {
      throw new Error(
        `El producto "${item.product.name}" no tiene variantes disponibles. Recarga la página e inténtalo de nuevo.`
      );
    }
    const variant = variants.find(v => v.size === item.size && v.color === item.color);
    if (!variant) {
      throw new Error(
        `No se encontró la variante talla ${item.size} / color ${item.color} para "${item.product.name}".`
      );
    }
    if (variant.id == null) {
      throw new Error(
        `La variante de "${item.product.name}" no tiene un ID válido. Recarga la página e inténtalo de nuevo.`
      );
    }
    // Solo se envía variante y cantidad: el precio lo calcula el servidor
    return { variant_id: String(variant.id), quantity: item.quantity };
  });
}

export function createOrder(
  formData: CheckoutFormData,
  items: CartItem[],
  payment: OrderPaymentInfo
): Promise<Order> {
  const orderItems = toOrderItems(items);

  const payload = {
    customer: {
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      address: formData.address,
      city: formData.city,
      postal_code: formData.postal_code,
    },
    items: orderItems,
    payment_method: payment.method,
    payment_intent_id: payment.paymentIntentId,
    notes: formData.notes ?? '',
  };

  return request<Order>('/orders/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ── Pagos (Stripe) ────────────────────────────────────────────────────────

export interface PaymentIntentResult {
  clientSecret: string;
  subtotal: number;
  shipping: number;
  total: number;
}

export function createPaymentIntent(
  formData: CheckoutFormData,
  items: CartItem[]
): Promise<PaymentIntentResult> {
  return request<PaymentIntentResult>('/payments/create-intent', {
    method: 'POST',
    body: JSON.stringify({
      items: toOrderItems(items),
      customer: {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        postal_code: formData.postal_code,
      },
      notes: formData.notes ?? '',
    }),
  });
}

export function getMyOrders(): Promise<Order[]> {
  return request<Order[]>('/orders/', { headers: getAuthHeaders() });
}

export function getOrderById(id: string): Promise<Order> {
  return request<Order>(`/orders/${id}/`, { headers: getAuthHeaders() });
}

// ── Suscriptores ───────────────────────────────────────────────────────────

export function subscribeEmail(email: string): Promise<{ message: string }> {
  return request<{ message: string }>('/subscribers/', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

// ── Códigos de descuento ───────────────────────────────────────────────────

export function validatePromoCode(code: string) {
  return request(`/promotions/validate/?code=${code}`);
}

// ── Contenido editable del sitio (textos e imágenes) ───────────────────────

export function getSiteContent(key: string): Promise<unknown> {
  return request<unknown>(`/content/${key}`);
}

export function updateSiteContent(key: string, data: unknown): Promise<unknown> {
  return request<unknown>(`/content/${key}`, {
    method: 'PUT',
    body: JSON.stringify(data),
    headers: getAdminAuthHeaders(),
  });
}

// ── Instagram ──────────────────────────────────────────────────────────────

export interface InstagramMediaItem {
  id: string;
  caption?: string;
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  media_url: string;
  thumbnail_url?: string;
  permalink: string;
  timestamp: string;
}

export function getInstagramFeed(): Promise<InstagramMediaItem[]> {
  return request<InstagramMediaItem[]>('/instagram/');
}

// ── Hero ───────────────────────────────────────────────────────────────────

export interface HeroConfig {
  title: string;
  subtitle: string;
  cta_text: string;
  image_url: string;
  position_x: number;
  position_y: number;
}

export function getHeroConfig(): Promise<HeroConfig> {
  return request<HeroConfig>('/hero/');
}

export function updateHeroConfig(data: HeroConfig): Promise<HeroConfig> {
  return request<HeroConfig>('/hero/', {
    method: 'PUT',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
  });
}

// ── Oferta ─────────────────────────────────────────────────────────────────

export interface OfertaConfig {
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  hero_image_url: string;
  products: Array<{
    id: number;
    name: string;
    image: string;
    originalPrice: string;
    offerPrice: string;
    sizes: string[];
  }>;
}

export function getOfertaConfig(): Promise<OfertaConfig> {
  return request<OfertaConfig>('/oferta/');
}

export function updateOfertaConfig(data: OfertaConfig): Promise<OfertaConfig> {
  return request<OfertaConfig>('/oferta/', {
    method: 'PUT',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
  });
}

// ── Colección ──────────────────────────────────────────────────────────────

export interface ColeccionConfig {
  name: string;
  start_date: string;
  end_date: string;
  prendas: Array<{
    id: number;
    name: string;
    image: string;
    price: string;
    sizes: string[];
  }>;
}

export function getColeccionConfig(): Promise<ColeccionConfig> {
  return request<ColeccionConfig>('/coleccion/');
}

export function updateColeccionConfig(data: ColeccionConfig): Promise<ColeccionConfig> {
  return request<ColeccionConfig>('/coleccion/', {
    method: 'PUT',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
  });
}

// ── Catálogo ───────────────────────────────────────────────────────────────

export function getCatalogoConfig(): Promise<{ sections: unknown[] }> {
  return request<{ sections: unknown[] }>('/catalogo/');
}

export function updateCatalogoConfig(data: { sections: unknown[] }): Promise<{ sections: unknown[] }> {
  return request<{ sections: unknown[] }>('/catalogo/', {
    method: 'PUT',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
  });
}

// ── Dashboard ──────────────────────────────────────────────────────────────

export interface DashboardStats {
  total_products: number;
  total_orders: number;
  total_revenue: number;
  recent_orders: Array<{
    id: string;
    customer_name: string;
    created_at: string;
    total: number;
    status: string;
  }>;
}

export function getDashboardStats(): Promise<DashboardStats> {
  return request<DashboardStats>('/dashboard/stats', { headers: getAdminAuthHeaders() });
}

// ── Seguimiento público de pedido ─────────────────────────────────────────

export interface TrackedOrder {
  id: string;
  short_code: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  created_at: string;
  items: Array<{ product_name: string; quantity: number; unit_price: number; size: string; color: string }>;
  subtotal: number;
  shipping: number;
  total: number;
}

export function trackOrder(code: string, email: string): Promise<TrackedOrder> {
  return request<TrackedOrder>(
    `/orders/track?code=${encodeURIComponent(code.trim())}&email=${encodeURIComponent(email.trim())}`
  );
}

// ── Pedidos (admin) ────────────────────────────────────────────────────────

export interface AdminOrder {
  id: string;
  customer_name: string;
  customer_email: string;
  created_at: string;
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  items: Array<{ id: number; product_name: string; quantity: number; unit_price: number; size?: string; color?: string }>;
}

export function getAdminOrders(): Promise<AdminOrder[]> {
  return request<AdminOrder[]>('/orders/', { headers: getAdminAuthHeaders() });
}

export function updateAdminOrderStatus(id: string, status: string): Promise<AdminOrder> {
  return request<AdminOrder>(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
    headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
  });
}
