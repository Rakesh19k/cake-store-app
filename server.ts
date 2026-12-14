import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ADMIN_API_URL = (
  process.env.ADMIN_API_URL || 'https://sonali-cakes-inventory-manage.ai.studio'
).replace(/\/+$/, '');
const STOREFRONT_API_KEY = (process.env.STOREFRONT_API_KEY || '').trim();
const FIREBASE_CONFIG_FILE = path.resolve(__dirname, 'firebase-applet-config.json');
let FIREBASE_WEB_API_KEY = '';
try {
  const cfg = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf8')) as { apiKey?: string };
  FIREBASE_WEB_API_KEY = (cfg.apiKey || '').trim();
} catch (err) {
  console.warn('Unable to read firebase-applet-config.json:', err);
}

export interface VerifiedGoogleUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatar: string;
}

async function verifyFirebaseIdToken(req: Request, explicitToken?: string): Promise<VerifiedGoogleUser> {
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const idToken = bearerToken || (explicitToken || '').trim();

  if (!idToken) {
    const err = new Error('Google sign-in is required.') as Error & { status?: number };
    err.status = 401;
    throw err;
  }
  if (!FIREBASE_WEB_API_KEY) {
    const err = new Error('Firebase Web API key is not configured on the server.') as Error & {
      status?: number;
    };
    err.status = 500;
    throw err;
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
      displayName?: string;
      photoUrl?: string;
    }>;
    error?: { message?: string };
  };

  if (!res.ok || !Array.isArray(data.users) || data.users.length === 0) {
    const err = new Error('Invalid or expired Google session. Please sign in again.') as Error & {
      status?: number;
    };
    err.status = 401;
    throw err;
  }

  const user = data.users[0];
  const email = (user.email || '').trim();
  if (!user.localId || !email) {
    const err = new Error('Google account email could not be verified.') as Error & {
      status?: number;
    };
    err.status = 401;
    throw err;
  }
  if (!user.emailVerified) {
    const err = new Error('Please use a verified Google email address.') as Error & {
      status?: number;
    };
    err.status = 403;
    throw err;
  }

  return {
    uid: user.localId,
    email,
    emailVerified: Boolean(user.emailVerified),
    name: (user.displayName || '').trim() || email.split('@')[0],
    avatar: (user.photoUrl || '').trim(),
  };
}

async function optionalVerifiedGoogleUser(req: Request): Promise<VerifiedGoogleUser | null> {
  const authHeader = String(req.headers.authorization || '').trim();
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return null;
  }
  try {
    return await verifyFirebaseIdToken(req);
  } catch {
    return null;
  }
}

function extractSubscriber10Digits(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) {
    for (const cc of ['+1', '+91', '+44', '+61']) {
      if (trimmed.startsWith(cc)) {
        const rest = trimmed.slice(cc.length).replace(/\D/g, '');
        if (rest.length > 0) return rest;
      }
    }
    const generic = /^\+\d{1,3}[\s()-]+(.+)$/.exec(trimmed);
    if (generic) {
      return generic[1].replace(/\D/g, '');
    }
  }
  return trimmed.replace(/\D/g, '');
}

function isValid10DigitPhone(phone: string): boolean {
  return extractSubscriber10Digits(phone).length === 10;
}

const STOREFRONT_DATA_FILE = path.resolve(process.cwd(), '.storefront-data.json');

interface StoredReview {
  id: string;
  productId: string;
  orderId?: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  flavourPurchased?: string;
  verifiedOrder?: boolean;
  createdAt: string;
}

interface StoredCommission {
  id: string;
  eventType: string;
  tiers: number;
  guests: number;
  palette: string;
  flavour: string;
  eventDate: string;
  contactPhone: string;
  estimatedTotal: number;
  notes: string;
  submittedAt: string;
}

interface PersistedStorefrontData {
  reviews: StoredReview[];
  commissions: StoredCommission[];
  newsletterEmails: string[];
}

function readPersistedData(): PersistedStorefrontData {
  try {
    if (!fs.existsSync(STOREFRONT_DATA_FILE)) {
      return { reviews: [], commissions: [], newsletterEmails: [] };
    }
    const raw = fs.readFileSync(STOREFRONT_DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStorefrontData>;
    return {
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      commissions: Array.isArray(parsed.commissions) ? parsed.commissions : [],
      newsletterEmails: Array.isArray(parsed.newsletterEmails) ? parsed.newsletterEmails : [],
    };
  } catch {
    return { reviews: [], commissions: [], newsletterEmails: [] };
  }
}

function writePersistedData(data: PersistedStorefrontData) {
  try {
    fs.writeFileSync(STOREFRONT_DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.warn('Unable to persist storefront data:', err);
  }
}

interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  subtitle?: string;
  sku?: string;
  description?: string;
  price: number;
  originalPrice?: number | null;
  category?: string;
  image?: string;
  gallery?: string[];
  flavours?: string[];
  sizes?: Array<
    | string
    | {
        id: string;
        label: string;
        servings?: string;
        priceDelta?: number;
      }
  >;
  rating?: number;
  reviewCount?: number;
  stock?: number | string;
  inStock?: boolean;
  status?: string;
}

interface AdminTimelineStep {
  id?: string;
  title?: string;
  timestamp?: string;
  description?: string;
  completed?: boolean;
  active?: boolean;
}

interface AdminOrderItem {
  id?: string;
  productId?: string;
  name: string;
  description?: string;
  quantity: number;
  price: number;
  image?: string;
  tags?: string[];
  flavour?: string;
  size?: string;
}

interface AdminOrder {
  id: string;
  orderNumber?: string;
  customerId?: string;
  recipientName?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  shippingAddress?: string;
  deliveryVenue?: string;
  deliveryDate?: string;
  deliveryWindow?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  subtotal?: number;
  deliveryFee?: number;
  discount?: number;
  total: number;
  specialInstructions?: string;
  courierName?: string;
  status?: string;
  trackingStage?: {
    step?: number;
    label?: string;
    description?: string;
    timeline?: AdminTimelineStep[];
  };
  timeline?: AdminTimelineStep[];
  isPriority?: boolean;
  items?: AdminOrderItem[];
  createdAt?: string;
  orderedAt?: string;
  orderDate?: string;
  orderTime?: string;
  orderDateTime?: string;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function inferTags(p: AdminProduct): string[] {
  const tags = new Set<string>();
  const category = (p.category || 'Cakes').trim();
  const text = `${p.name} ${p.subtitle || ''} ${p.description || ''} ${category}`.toLowerCase();

  if (category) tags.add(category);
  if (category.toLowerCase() === 'bouquets' || text.includes('bouquet') || text.includes('floral')) {
    tags.add('Bouquets');
  }
  if (
    text.includes('seasonal') ||
    text.includes('strawberry') ||
    text.includes('harvest') ||
    text.includes('peon')
  ) {
    tags.add('Seasonal');
  }
  if (
    text.includes('signature') ||
    text.includes('bridal') ||
    text.includes('couture') ||
    text.includes('royale') ||
    text.includes('velvet') ||
    text.includes('atelier')
  ) {
    tags.add('Designer');
  }
  if (text.includes('petite') || text.includes('bento') || text.includes('macaron')) {
    tags.add('Bento');
  }
  if (text.includes('vegan')) {
    tags.add('Vegan');
  }
  if (category.toLowerCase() === 'cakes') {
    tags.add('Flavour');
  }
  return Array.from(tags);
}

function mapSizes(sizes: AdminProduct['sizes']) {
  if (!Array.isArray(sizes) || sizes.length === 0) {
    return [
      { id: 'standard', label: 'Standard (6")', servings: 'Serves 8–10 people', priceDelta: 0 },
    ];
  }
  return sizes.map((entry, idx) => {
    if (typeof entry === 'object' && entry !== null) {
      return {
        id: entry.id || slugify(entry.label || `size-${idx}`),
        label: entry.label,
        servings: entry.servings || 'Artisanal portion',
        priceDelta: Number(entry.priceDelta || 0),
        rawLabel: entry.label,
      };
    }
    const raw = String(entry).trim();
    const match = raw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    const label = match ? match[1].trim() : raw;
    const servings = match ? match[2].trim() : idx === 0 ? 'Boutique portion' : idx === 1 ? 'Celebration size' : 'Grand multi-tier';
    let priceDelta = 0;
    if (idx === 1) {
      priceDelta = raw.toLowerCase().includes('wrap') ? 22 : 24;
    } else if (idx >= 2) {
      priceDelta = raw.toLowerCase().includes('tier') ? 65 : 42;
    }
    return {
      id: slugify(raw) || `size-${idx}`,
      label,
      servings,
      priceDelta,
      rawLabel: raw,
    };
  });
}

function mapAdminProduct(p: AdminProduct, index: number, cakeCounter: { n: number }, bouquetCounter: { n: number }) {
  const categoryRaw = (p.category || 'Cakes').trim();
  const isBouquet = categoryRaw.toLowerCase().includes('bouquet');
  const tags = inferTags(p);

  let featuredSlot: string | undefined;
  if (isBouquet) {
    bouquetCounter.n += 1;
    if (bouquetCounter.n === 1) featuredSlot = 'bouquet-tall';
  } else {
    cakeCounter.n += 1;
    if (cakeCounter.n === 1) featuredSlot = 'hero';
    else if (cakeCounter.n === 2) featuredSlot = 'side';
    else if (cakeCounter.n === 3) featuredSlot = 'bento-1';
    else if (cakeCounter.n === 4) featuredSlot = 'bento-2';
    else if (cakeCounter.n === 5) featuredSlot = 'row-1';
    else if (cakeCounter.n === 6) featuredSlot = 'row-2';
  }

  const parsedStock =
    typeof p.stock === 'number' && !Number.isNaN(p.stock)
      ? Math.max(0, Math.floor(p.stock))
      : typeof p.stock === 'string' && p.stock.trim() !== '' && !Number.isNaN(Number(p.stock))
        ? Math.max(0, Math.floor(Number(p.stock)))
        : null;
  const inStock =
    p.inStock !== false &&
    p.status !== 'out_of_stock' &&
    (parsedStock === null || parsedStock > 0);
  let badge: string | undefined;
  if (!inStock || p.status === 'out_of_stock') badge = 'Sold Out';
  else if (p.status === 'low_stock' || (parsedStock !== null && parsedStock > 0 && parsedStock <= 5)) {
    badge = `Low Stock (${parsedStock ?? 'Few'} left)`;
  } else if (p.subtitle && /seasonal|bridal|signature|atelier/i.test(p.subtitle)) {
    badge = p.subtitle;
  }

  return {
    id: p.id,
    slug: p.slug || slugify(p.name),
    name: p.name,
    subtitle: p.subtitle || `${categoryRaw} Collection`,
    kicker: p.subtitle || categoryRaw,
    sku: p.sku,
    description:
      p.description ||
      'Handcrafted to order in our boutique kitchen using seasonal botanicals and French butter.',
    price: Number(p.price || 0),
    originalPrice: p.originalPrice ?? undefined,
    category: (isBouquet ? 'Bouquets' : 'Cakes') as 'Cakes' | 'Bouquets',
    tags,
    badge,
    image: p.image || '',
    gallery: Array.isArray(p.gallery) && p.gallery.length > 0 ? p.gallery : p.image ? [p.image] : [],
    flavours:
      Array.isArray(p.flavours) && p.flavours.length > 0
        ? p.flavours
        : isBouquet
          ? ['Seasonal Peonies', 'Garden Roses']
          : ['Madagascar Vanilla', 'Rose & Lychee'],
    sizes: mapSizes(p.sizes),
    rating: Number(p.rating || 4.9),
    reviewCount: Number(p.reviewCount || 18),
    stock: parsedStock !== null ? parsedStock : !inStock ? 0 : 10,
    inStock,
    stockStatus: p.status || (inStock ? 'in_stock' : 'out_of_stock'),
    featuredSlot: featuredSlot as
      | 'hero'
      | 'side'
      | 'bento-1'
      | 'bento-2'
      | 'bouquet-tall'
      | 'row-1'
      | 'row-2'
      | undefined,
    _idx: index,
  };
}

function mapAdminStatusToStorefront(rawStatus: string | undefined, step?: number) {
  const s = (rawStatus || '').toLowerCase();
  if (s === 'rejected' || s === 'cancelled' || step === 0) {
    return { status: 'Rejected' as const, stageIndex: 0, rawStatus: 'rejected' as const };
  }
  if (s === 'completed' || s === 'delivered' || step === 4) {
    return { status: 'Delivered' as const, stageIndex: 4, rawStatus: 'completed' as const };
  }
  if (s === 'out_for_delivery' || step === 3) {
    return {
      status: 'Out for Delivery' as const,
      stageIndex: 3,
      rawStatus: 'out_for_delivery' as const,
    };
  }
  if (s === 'baking' || step === 2) {
    return { status: 'Processing' as const, stageIndex: 2, rawStatus: 'baking' as const };
  }
  return { status: 'Processing' as const, stageIndex: 1, rawStatus: 'pending' as const };
}

function parseInstructionsAndPayment(
  rawInstructions: string | undefined,
  paymentMethodRaw: string | undefined,
  explicitPaymentStatus?: string
) {
  const text = rawInstructions || '';
  const match = text.match(/\[Payment Status:\s*([^\]]+)\]/i);
  const cleanInstructions = text.replace(/\s*\[Payment Status:\s*[^\]]+\]\s*/gi, '').trim();

  const methodLower = (paymentMethodRaw || 'Card').toLowerCase();
  let paymentMethod: 'card' | 'apple_pay' | 'cod' = 'card';
  if (methodLower.includes('apple')) paymentMethod = 'apple_pay';
  else if (methodLower.includes('cash') || methodLower.includes('cod')) paymentMethod = 'cod';

  const paymentStatus =
    explicitPaymentStatus ||
    (match ? match[1].trim() : null) ||
    (paymentMethod === 'cod'
      ? 'Pending (Cash on Delivery)'
      : paymentMethod === 'apple_pay'
        ? 'Paid (Apple Pay Demo)'
        : 'Paid (Demo Card)');

  return { cleanInstructions, paymentMethod, paymentStatus };
}

function mapAdminOrder(order: AdminOrder) {
  const cleanId = (order.orderNumber || order.id || '').replace(/^#/, '');
  const displayNumber = `#${cleanId}`;
  const mappedStatus = mapAdminStatusToStorefront(order.status, order.trackingStage?.step);
  const { cleanInstructions, paymentMethod, paymentStatus } = parseInstructionsAndPayment(
    order.specialInstructions,
    order.paymentMethod,
    order.paymentStatus
  );

  const timeline = order.trackingStage?.timeline || order.timeline || [];
  const stageTimestamps = [
    timeline[0]?.timestamp || '',
    timeline[1]?.timestamp || '',
    timeline[2]?.timestamp || '',
    timeline[3]?.timestamp || '',
    mappedStatus.stageIndex >= 4 ? timeline[3]?.timestamp || 'Delivered' : '',
  ];

  const items = (order.items || []).map((item, idx) => {
    const tags = Array.isArray(item.tags) ? item.tags : [];
    const descParts = (item.description || '').split('·').map((x) => x.trim()).filter(Boolean);
    const sizeLabel = item.size || tags[0] || descParts[0] || 'Standard';
    const flavour = item.flavour || tags[1] || descParts[1] || 'Signature';
    return {
      cartItemId: `${item.productId || item.id || idx}::${flavour}::${sizeLabel}`,
      productId: item.productId || item.id || `item-${idx}`,
      name: item.name,
      subtitle: item.description || `${sizeLabel} · ${flavour}`,
      image: item.image || '',
      flavour,
      sizeLabel,
      servings: sizeLabel,
      unitPrice: Number(item.price || 0),
      quantity: Number(item.quantity || 1),
    };
  });

  const primaryItem = items[0];
  const title =
    items.length > 1
      ? `${primaryItem.name} + ${items.length - 1} more`
      : primaryItem?.name || `Order ${displayNumber}`;

  const rawCreated = order.createdAt || order.orderedAt;
  const parsedCreated = rawCreated ? new Date(rawCreated) : null;
  const hasValidCreated = Boolean(parsedCreated && !Number.isNaN(parsedCreated.getTime()));

  const dateFormatted = hasValidCreated
    ? parsedCreated!.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : order.orderDate || order.deliveryDate || 'Recently';

  const orderDateFormatted =
    order.orderDate ||
    (hasValidCreated
      ? parsedCreated!.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : undefined);

  const orderTimeFormatted =
    order.orderTime ||
    (hasValidCreated
      ? parsedCreated!.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        })
      : undefined);

  return {
    id: cleanId,
    orderNumber: displayNumber,
    customerId: order.customerId,
    title,
    date: dateFormatted,
    deliveryDate: order.deliveryDate || 'Scheduled',
    subtotal: Number(order.subtotal ?? order.total ?? 0),
    deliveryFee: Number(order.deliveryFee ?? 0),
    discount: Number(order.discount ?? 0),
    total: Number(order.total ?? 0),
    status: mappedStatus.status,
    rawStatus: mappedStatus.rawStatus,
    trackingStageIndex: mappedStatus.stageIndex,
    trackingLabel: order.trackingStage?.label || mappedStatus.status,
    trackingDescription: order.trackingStage?.description || '',
    trackingTimeline: timeline.map((t, i) => ({
      id: t.id || `step-${i + 1}`,
      title: t.title || `Stage ${i + 1}`,
      description: t.description || '',
      timestamp: t.timestamp || '',
      completed: Boolean(t.completed),
      active: Boolean(t.active),
    })),
    image: primaryItem?.image || '',
    itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
    items,
    paymentMethod,
    paymentStatus,
    deliveryWindow: order.deliveryWindow || '',
    deliveryVenue: order.deliveryVenue || 'Private Residence',
    shippingAddress: order.shippingAddress || '',
    recipientName: order.recipientName || order.customerName || 'Customer',
    customerPhone: order.customerPhone || '',
    customerEmail: order.customerEmail || '',
    specialInstructions: cleanInstructions || undefined,
    courierName: order.courierName || undefined,
    stageTimestamps,
    createdAt: rawCreated,
    orderDate: orderDateFormatted,
    orderTime: orderTimeFormatted,
  };
}

async function adminFetch(endpointPath: string, init: RequestInit = {}) {
  if (!STOREFRONT_API_KEY) {
    const err = new Error(
      'STOREFRONT_API_KEY is not configured in AI Studio Secrets or environment variables.'
    ) as Error & { status?: number; code?: string };
    err.status = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const url = `${ADMIN_API_URL}${endpointPath}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      'x-storefront-key': STOREFRONT_API_KEY,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    const err = new Error(
      `Admin API returned non-JSON response (${response.status}). Check that the Admin Panel is published and exposes ${endpointPath}.`
    ) as Error & { status?: number };
    err.status = 502;
    throw err;
  }

  if (!response.ok) {
    const msg =
      (typeof parsed.error === 'string' && parsed.error) ||
      (typeof parsed.message === 'string' && parsed.message) ||
      `Admin API request failed (${response.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return parsed;
}

function sendRouteError(res: Response, error: unknown, fallbackMessage: string) {
  const err = error as Error & { status?: number; code?: string };
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || fallbackMessage,
    code: err.code,
  });
}

async function fetchAdminOrdersForEmailUser(params: {
  email: string;
  phone?: string;
  orderIds?: string[];
}): Promise<AdminOrder[]> {
  if (!STOREFRONT_API_KEY) return [];

  const merged = new Map<string, AdminOrder>();
  const addOrder = (ord: AdminOrder) => {
    const key = (ord.orderNumber || ord.id || '').replace(/^#/, '').toLowerCase();
    if (key) merged.set(key, ord);
  };

  const targetEmail = params.email.trim().toLowerCase();
  try {
    const byEmail = await adminFetch(
      `/api/storefront/orders?email=${encodeURIComponent(params.email.trim())}`
    );
    if (Array.isArray(byEmail.orders)) {
      (byEmail.orders as AdminOrder[]).forEach((ord) => {
        if (!ord.customerEmail || ord.customerEmail.trim().toLowerCase() === targetEmail) {
          addOrder(ord);
        }
      });
    }
  } catch {
    // Admin endpoint may filter strictly by phone; continue with phone and orderIds below
  }

  if (params.phone && isValid10DigitPhone(params.phone)) {
    try {
      const byPhone = await adminFetch(
        `/api/storefront/orders?phone=${encodeURIComponent(params.phone.trim())}`
      );
      if (Array.isArray(byPhone.orders)) {
        (byPhone.orders as AdminOrder[]).forEach((ord) => {
          if (!ord.customerEmail || ord.customerEmail.trim().toLowerCase() === targetEmail) {
            addOrder(ord);
          }
        });
      }
    } catch {
      // Ignore phone query errors
    }
  }

  if (Array.isArray(params.orderIds) && params.orderIds.length > 0) {
    const missingIds = params.orderIds
      .map((id) => id.replace(/^#/, '').trim())
      .filter((id) => id && !merged.has(id.toLowerCase()))
      .slice(0, 20);
    await Promise.all(
      missingIds.map(async (id) => {
        try {
          const single = await adminFetch(`/api/storefront/orders/${encodeURIComponent(`#${id}`)}`);
          if (single.order && typeof single.order === 'object') {
            const ord = single.order as AdminOrder;
            if (!ord.customerEmail || ord.customerEmail.trim().toLowerCase() === targetEmail) {
              addOrder(ord);
            }
          }
        } catch {
          // Order may not exist or belong to another session
        }
      })
    );
  }

  return Array.from(merged.values()).sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });
}

async function syncCustomerWithAdmin(payload: {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
}): Promise<{ syncedToAdmin: boolean; created: boolean; customer: Record<string, unknown> }> {
  if (!STOREFRONT_API_KEY) {
    return {
      syncedToAdmin: false,
      created: false,
      customer: {
        name: payload.name,
        email: payload.email,
        phone: payload.phone || '',
        address: payload.address || '',
        city: payload.city || '',
        postalCode: payload.postalCode || '',
      },
    };
  }

  const adminBody: Record<string, string> = {
    name: payload.name,
    email: payload.email,
  };
  if (payload.phone && payload.phone.trim()) adminBody.phone = payload.phone.trim();
  if (payload.address && payload.address.trim()) adminBody.address = payload.address.trim();
  if (payload.city && payload.city.trim()) adminBody.city = payload.city.trim();
  if (payload.postalCode && payload.postalCode.trim()) adminBody.postalCode = payload.postalCode.trim();

  try {
    const customerRes = await adminFetch('/api/storefront/customers', {
      method: 'POST',
      body: JSON.stringify(adminBody),
    });
    return {
      syncedToAdmin: true,
      created: Boolean(customerRes.created),
      customer: (customerRes.customer || adminBody) as Record<string, unknown>,
    };
  } catch (err) {
    const apiErr = err as Error & { status?: number };
    // If Admin API requires phone for initial Cloud SQL insert and none is saved yet,
    // allow Google login to succeed cleanly and sync once phone is added in Profile/Checkout.
    if (apiErr.status === 400 && !adminBody.phone) {
      return {
        syncedToAdmin: false,
        created: false,
        customer: adminBody,
      };
    }
    throw err;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      adminApiConfigured: Boolean(STOREFRONT_API_KEY),
      authProvider: 'google',
    });
  });

  app.get('/api/config', async (_req: Request, res: Response) => {
    let dynamicFlavours: string[] = [];
    if (STOREFRONT_API_KEY) {
      try {
        const data = await adminFetch('/api/storefront/products');
        const rawProducts = Array.isArray(data.products) ? (data.products as AdminProduct[]) : [];
        const flavourSet = new Set<string>();
        rawProducts.forEach((p) => {
          (p.flavours || []).forEach((f) => {
            if (f && f.trim()) flavourSet.add(f.trim());
          });
        });
        dynamicFlavours = Array.from(flavourSet);
      } catch {
        dynamicFlavours = [];
      }
    }

    res.json({
      adminApiConfigured: Boolean(STOREFRONT_API_KEY),
      authProvider: 'google',
      deliveryFee: 12,
      deliveryWindows: ['Morning (9am - 12pm)', 'Afternoon (1pm - 5pm)'],
      deliveryVenues: ['Private Residence', 'Hotel / Concierge', 'Event Venue', 'Office'],
      commissionOptions: {
        eventTypes: [
          'Wedding Celebration',
          'Milestone Birthday',
          'Editorial & Brand Gala',
          'Intimate Anniversary',
        ],
        palettes: [
          'Blush Peony & Ivory',
          'Midnight Cocoa & Gold Leaf',
          'Dusty Sage & Lavender',
          'Wild Berry Botanical',
        ],
        flavours:
          dynamicFlavours.length > 0
            ? dynamicFlavours
            : ['Rose & Pistachio', 'Wild Berry Elderflower', '70% Valrhona Truffle', 'Sicilian Lemon Curd'],
      },
      orderTimelineSteps: [
        {
          stage: 'Order Received',
          description: 'Confirmed by our boutique concierge and queued for preparation.',
        },
        {
          stage: 'Ingredients Sourced',
          description: 'Organic blooms, seasonal fruits, and cultured cream allocated.',
        },
        {
          stage: 'Baking In Progress',
          description: 'Handcrafted in our kitchen and entering finishing touches.',
        },
        {
          stage: 'Out for Delivery',
          description: 'Dispatched via refrigerated courier in your selected window.',
        },
        {
          stage: 'Delivered',
          description: 'Hand-delivered safely to your celebration doorstep.',
        },
      ],
      milestones: [
        {
          year: '2014',
          title: 'The First Buttercream Batch',
          copy: 'Sonali began distilling organic rosewater and baking small-batch sponge cakes for intimate neighborhood gatherings.',
        },
        {
          year: '2018',
          title: 'The Botanical Studio Opens',
          copy: 'We united pastry architecture with a dedicated in-house floral studio, pairing freshly cut stems with every celebration tier.',
        },
        {
          year: '2024',
          title: 'The Sensory Gallery',
          copy: 'Bespoke confections crafted daily with seasonal stone-milled flours, artisanal cacao, and local farm blooms.',
        },
      ],
    });
  });

  app.post('/api/auth/google', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        idToken?: string;
        name?: string;
        phone?: string;
        address?: string;
        city?: string;
        postalCode?: string;
        orderIds?: string[];
      };

      const verifiedUser = await verifyFirebaseIdToken(req, body.idToken);
      const phone = (body.phone || '').trim();
      const existingOrders = await fetchAdminOrdersForEmailUser({
        email: verifiedUser.email,
        phone: phone || undefined,
        orderIds: Array.isArray(body.orderIds) ? body.orderIds : undefined,
      });

      const latestOrder = existingOrders[0];
      const resolvedName =
        (body.name || '').trim() ||
        verifiedUser.name ||
        latestOrder?.customerName ||
        latestOrder?.recipientName ||
        verifiedUser.email.split('@')[0];

      const syncRes = await syncCustomerWithAdmin({
        name: resolvedName,
        email: verifiedUser.email,
        phone: phone || latestOrder?.customerPhone || undefined,
        address: (body.address || '').trim() || latestOrder?.shippingAddress || undefined,
        city: (body.city || '').trim() || undefined,
        postalCode: (body.postalCode || '').trim() || undefined,
      });

      res.json({
        ok: true,
        authenticated: true,
        syncedToAdmin: syncRes.syncedToAdmin,
        created: syncRes.created,
        uid: verifiedUser.uid,
        customer: {
          ...syncRes.customer,
          name:
            (typeof syncRes.customer.name === 'string' && syncRes.customer.name) || resolvedName,
          email: verifiedUser.email,
          avatar: verifiedUser.avatar,
        },
        orders: existingOrders.map(mapAdminOrder),
      });
    } catch (error) {
      sendRouteError(res, error, 'Unable to verify Google login.');
    }
  });

  app.get('/api/products', async (_req: Request, res: Response) => {
    try {
      const data = await adminFetch('/api/storefront/products');
      const rawProducts = Array.isArray(data.products) ? (data.products as AdminProduct[]) : [];
      const cakeCounter = { n: 0 };
      const bouquetCounter = { n: 0 };
      const products = rawProducts.map((p, idx) => {
        const mapped = mapAdminProduct(p, idx, cakeCounter, bouquetCounter);
        const { _idx: _ignored, ...rest } = mapped;
        return rest;
      });
      res.json({ products });
    } catch (error) {
      sendRouteError(res, error, 'Unable to load products from the bakery database.');
    }
  });

  app.post('/api/customers/sync', async (req: Request, res: Response) => {
    try {
      const verifiedUser = await verifyFirebaseIdToken(req);
      const body = req.body as {
        phone?: string;
        name?: string;
        email?: string;
        address?: string;
        city?: string;
        postalCode?: string;
        orderIds?: string[];
      };

      const rawPhone = (body.phone || '').trim();
      if (!isValid10DigitPhone(rawPhone)) {
        res.status(400).json({ error: 'Phone number must contain exactly 10 digits.' });
        return;
      }
      const rawPostalCode = (body.postalCode || '').trim();
      if (rawPostalCode && !/^\d{6}$/.test(rawPostalCode)) {
        res.status(400).json({ error: 'Postal code must contain exactly 6 digits.' });
        return;
      }

      const existingOrders = await fetchAdminOrdersForEmailUser({
        email: verifiedUser.email,
        phone: rawPhone || undefined,
        orderIds: Array.isArray(body.orderIds) ? body.orderIds : undefined,
      });

      const latestOrder = existingOrders[0];
      const resolvedName =
        (body.name || '').trim() ||
        verifiedUser.name ||
        latestOrder?.customerName ||
        latestOrder?.recipientName ||
        verifiedUser.email.split('@')[0];

      const syncRes = await syncCustomerWithAdmin({
        name: resolvedName,
        email: verifiedUser.email,
        phone: rawPhone || latestOrder?.customerPhone || undefined,
        address: (body.address || '').trim() || latestOrder?.shippingAddress || undefined,
        city: (body.city || '').trim() || undefined,
        postalCode: (body.postalCode || '').trim() || undefined,
      });

      res.json({
        created: syncRes.created,
        syncedToAdmin: syncRes.syncedToAdmin,
        customer: {
          ...syncRes.customer,
          email: verifiedUser.email,
          avatar: verifiedUser.avatar,
        },
        orders: existingOrders.map(mapAdminOrder),
      });
    } catch (error) {
      sendRouteError(res, error, 'Unable to sync customer profile with database.');
    }
  });

  app.get('/api/orders', async (req: Request, res: Response) => {
    try {
      const verifiedUser = await verifyFirebaseIdToken(req);
      const phone = String(req.query.phone || '').trim();
      if (phone && !isValid10DigitPhone(phone)) {
        res.status(400).json({ error: 'Phone number must contain exactly 10 digits.' });
        return;
      }
      const orderIdsParam = String(req.query.orderIds || '').trim();
      const orderIds = orderIdsParam
        ? orderIdsParam
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const rawOrders = await fetchAdminOrdersForEmailUser({
        email: verifiedUser.email,
        phone: phone || undefined,
        orderIds,
      });
      res.json({ orders: rawOrders.map(mapAdminOrder) });
    } catch (error) {
      sendRouteError(res, error, 'Unable to load customer orders.');
    }
  });

  app.get('/api/orders/:id', async (req: Request, res: Response) => {
    try {
      const verifiedUser = await verifyFirebaseIdToken(req);
      const rawId = decodeURIComponent(req.params.id || '').trim();
      if (!rawId) {
        res.status(400).json({ error: 'Order ID is required.' });
        return;
      }
      const adminOrderId = rawId.startsWith('#') ? rawId : `#${rawId}`;
      const data = await adminFetch(
        `/api/storefront/orders/${encodeURIComponent(adminOrderId)}`
      );
      if (!data.order || typeof data.order !== 'object') {
        res.status(404).json({ error: `Order ${adminOrderId} not found.` });
        return;
      }
      const ord = data.order as AdminOrder;
      if (
        ord.customerEmail &&
        ord.customerEmail.trim().toLowerCase() !== verifiedUser.email.toLowerCase()
      ) {
        res.status(403).json({ error: 'This order belongs to a different email account.' });
        return;
      }
      res.json({ order: mapAdminOrder(ord) });
    } catch (error) {
      sendRouteError(res, error, 'Unable to fetch order status.');
    }
  });

  app.post('/api/orders', async (req: Request, res: Response) => {
    try {
      const verifiedUser = await verifyFirebaseIdToken(req);
      const body = req.body as {
        recipientName?: string;
        customerPhone?: string;
        customerEmail?: string;
        shippingAddress?: string;
        city?: string;
        postalCode?: string;
        deliveryVenue?: string;
        deliveryDate?: string;
        deliveryWindow?: string;
        paymentMethod?: 'card' | 'apple_pay' | 'cod';
        paymentLast4?: string;
        subtotal?: number;
        deliveryFee?: number;
        discount?: number;
        total?: number;
        specialInstructions?: string;
        orderCreatedAt?: string;
        orderDate?: string;
        orderTime?: string;
        items?: Array<{
          productId: string;
          name: string;
          quantity: number;
          unitPrice: number;
          flavour: string;
          sizeLabel: string;
        }>;
      };

      if (!body.recipientName || !body.customerPhone || !Array.isArray(body.items) || body.items.length === 0) {
        res.status(400).json({ error: 'Order recipient, phone, and at least one item are required.' });
        return;
      }
      if (!isValid10DigitPhone(body.customerPhone)) {
        res.status(400).json({ error: 'Customer phone number must contain exactly 10 digits.' });
        return;
      }
      const rawOrderPostal = (body.postalCode || '').trim();
      if (rawOrderPostal && !/^\d{6}$/.test(rawOrderPostal)) {
        res.status(400).json({ error: 'Postal code must contain exactly 6 digits.' });
        return;
      }

      const requestedByProduct = new Map<string, { quantity: number; name: string }>();
      for (const item of body.items) {
        const qty = Math.floor(Number(item.quantity));
        if (!Number.isFinite(qty) || qty < 1) {
          res.status(400).json({ error: `Invalid quantity for ${item.name || 'item'}.` });
          return;
        }
        const key = String(item.productId || '').trim();
        if (key) {
          const prev = requestedByProduct.get(key);
          requestedByProduct.set(key, {
            quantity: (prev?.quantity || 0) + qty,
            name: prev?.name || item.name || key,
          });
        }
      }

      if (STOREFRONT_API_KEY) {
        try {
          const liveCatalog = await adminFetch('/api/storefront/products');
          const liveProducts = Array.isArray(liveCatalog.products)
            ? (liveCatalog.products as AdminProduct[])
            : [];
          const byId = new Map<string, AdminProduct>();
          liveProducts.forEach((p) => {
            if (p.id) byId.set(String(p.id), p);
          });

          for (const [productId, reqInfo] of requestedByProduct.entries()) {
            const liveProd = byId.get(productId);
            if (!liveProd) continue;
            const parsedLiveStock =
              typeof liveProd.stock === 'number' && !Number.isNaN(liveProd.stock)
                ? Math.max(0, Math.floor(liveProd.stock))
                : typeof liveProd.stock === 'string' &&
                    liveProd.stock.trim() !== '' &&
                    !Number.isNaN(Number(liveProd.stock))
                  ? Math.max(0, Math.floor(Number(liveProd.stock)))
                  : null;
            const availableStock =
              liveProd.inStock === false || liveProd.status === 'out_of_stock'
                ? 0
                : parsedLiveStock;

            if (availableStock !== null && reqInfo.quantity > availableStock) {
              res.status(400).json({
                error:
                  availableStock <= 0
                    ? `${liveProd.name || reqInfo.name} is currently out of stock.`
                    : `Only ${availableStock} unit${availableStock === 1 ? '' : 's'} of ${liveProd.name || reqInfo.name} available in stock (requested ${reqInfo.quantity}).`,
              });
              return;
            }
          }
        } catch {
          // If product lookup fails, let Admin order creation handle final inventory authority
        }
      }

      const method = body.paymentMethod || 'card';
      const paymentMethodLabel =
        method === 'apple_pay'
          ? 'Apple Pay'
          : method === 'cod'
            ? 'Cash on Delivery'
            : 'Card';

      const paymentStatusLabel =
        method === 'apple_pay'
          ? 'Paid (Apple Pay Demo)'
          : method === 'cod'
            ? 'Pending (Cash on Delivery)'
            : `Paid (Demo Card${body.paymentLast4 ? ` •••• ${body.paymentLast4}` : ''})`;

      const userNotes = (body.specialInstructions || '').trim();
      const combinedInstructions = userNotes
        ? `${userNotes} [Payment Status: ${paymentStatusLabel}]`
        : `[Payment Status: ${paymentStatusLabel}]`;

      const customerEmail = verifiedUser.email;

      const parsedClientTime = body.orderCreatedAt ? new Date(body.orderCreatedAt) : null;
      const nowMs = Date.now();
      const resolvedNow =
        parsedClientTime &&
        !Number.isNaN(parsedClientTime.getTime()) &&
        Math.abs(parsedClientTime.getTime() - nowMs) <= 15 * 60 * 1000
          ? parsedClientTime
          : new Date(nowMs);
      const createdAtIso = resolvedNow.toISOString();
      const resolvedOrderDate =
        (body.orderDate || '').trim() ||
        resolvedNow.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
      const resolvedOrderTime =
        (body.orderTime || '').trim() ||
        resolvedNow.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
      const orderDateTime = `${resolvedOrderDate}, ${resolvedOrderTime}`;

      // Ensure customer exists / is updated in Admin DB with email & delivery details
      await syncCustomerWithAdmin({
        name: body.recipientName.trim(),
        email: customerEmail,
        phone: body.customerPhone.trim(),
        address: (body.shippingAddress || '').trim(),
        city: (body.city || '').trim(),
        postalCode: (body.postalCode || '').trim(),
      }).catch(() => undefined);

      const adminPayload = {
        recipientName: body.recipientName.trim(),
        customerPhone: body.customerPhone.trim(),
        customerEmail,
        shippingAddress: (body.shippingAddress || '').trim(),
        city: (body.city || '').trim(),
        postalCode: (body.postalCode || '').trim(),
        deliveryVenue: (body.deliveryVenue || 'Private Residence').trim(),
        deliveryDate: body.deliveryDate || '',
        deliveryWindow: body.deliveryWindow || '',
        paymentMethod: paymentMethodLabel,
        paymentStatus: paymentStatusLabel,
        subtotal: Number(body.subtotal || 0),
        deliveryFee: Number(body.deliveryFee || 0),
        discount: Number(body.discount || 0),
        total: Number(body.total || 0),
        specialInstructions: combinedInstructions,
        createdAt: createdAtIso,
        orderedAt: createdAtIso,
        orderDate: resolvedOrderDate,
        orderTime: resolvedOrderTime,
        orderDateTime,
        items: body.items.map((item) => ({
          productId: item.productId,
          name: item.name,
          quantity: Math.floor(Number(item.quantity || 1)),
          price: Number(item.unitPrice || 0),
          flavour: item.flavour,
          size: item.sizeLabel,
        })),
      };

      const data = await adminFetch('/api/storefront/orders', {
        method: 'POST',
        body: JSON.stringify(adminPayload),
      });

      if (!data.order || typeof data.order !== 'object') {
        res.status(502).json({ error: 'Admin database did not return the created order.' });
        return;
      }

      const rawCreatedOrder = data.order as AdminOrder;
      res.status(201).json({
        order: mapAdminOrder({
          ...rawCreatedOrder,
          createdAt: rawCreatedOrder.createdAt || createdAtIso,
          orderedAt: rawCreatedOrder.orderedAt || createdAtIso,
          orderDate: rawCreatedOrder.orderDate || resolvedOrderDate,
          orderTime: rawCreatedOrder.orderTime || resolvedOrderTime,
          orderDateTime: rawCreatedOrder.orderDateTime || orderDateTime,
        }),
      });
    } catch (error) {
      sendRouteError(res, error, 'Unable to place order in bakery database.');
    }
  });

  app.get('/api/analytics', async (req: Request, res: Response) => {
    try {
      const verifiedUser = await optionalVerifiedGoogleUser(req);
      const phone = String(req.query.phone || '').trim();
      const orderIdsParam = String(req.query.orderIds || '').trim();
      const orderIds = orderIdsParam
        ? orderIdsParam
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const prodData = await adminFetch('/api/storefront/products');
      const rawProducts = Array.isArray(prodData.products)
        ? (prodData.products as AdminProduct[])
        : [];
      const cakeCounter = { n: 0 };
      const bouquetCounter = { n: 0 };
      const mappedProducts = rawProducts.map((p, idx) =>
        mapAdminProduct(p, idx, cakeCounter, bouquetCounter)
      );

      let customerOrders: AdminOrder[] = [];
      if (verifiedUser) {
        customerOrders = await fetchAdminOrdersForEmailUser({
          email: verifiedUser.email,
          phone: phone || undefined,
          orderIds,
        });
      }

      // Compute category mix directly from live Admin products
      const catCounts = new Map<string, number>();
      mappedProducts.forEach((p) => {
        const primaryCat = p.tags[0] || p.category;
        catCounts.set(primaryCat, (catCounts.get(primaryCat) || 0) + 1);
      });
      const totalProducts = Math.max(mappedProducts.length, 1);
      const colors = [
        'var(--color-primary)',
        'var(--color-secondary)',
        '#c48390',
        'var(--color-tertiary)',
      ];
      const categoryMix = Array.from(catCounts.entries()).map(([cat, count], idx) => ({
        category: cat,
        label: cat === 'Bouquets' ? 'Floral Bouquets' : `${cat} Collection`,
        percent: Math.round((count / totalProducts) * 100),
        count,
        color: colors[idx % colors.length],
      }));

      // Top-reviewed / highest-demand items directly from Admin products
      const topProducts = [...mappedProducts]
        .sort((a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating)
        .slice(0, 5)
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          reviews: p.reviewCount,
          rating: p.rating,
          stock: p.stock,
          price: p.price,
          productSlug: p.slug,
        }));

      // Monthly series derived from real customer orders (if authenticated & has orders)
      const now = new Date();
      const monthlyMap = new Map<
        string,
        { month: string; orders: number; spend: number; itemsCount: number }
      >();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        monthlyMap.set(key, {
          month: d.toLocaleDateString('en-US', { month: 'short' }),
          orders: 0,
          spend: 0,
          itemsCount: 0,
        });
      }
      customerOrders.forEach((ord) => {
        const dt = ord.createdAt ? new Date(ord.createdAt) : new Date();
        const key = `${dt.getFullYear()}-${dt.getMonth()}`;
        const bucket = monthlyMap.get(key);
        if (bucket) {
          bucket.orders += 1;
          bucket.spend += Number(ord.total || 0);
          bucket.itemsCount += Array.isArray(ord.items)
            ? ord.items.reduce((s, it) => s + Number(it.quantity || 1), 0)
            : 1;
        }
      });

      res.json({
        categoryMix,
        topProducts,
        monthlyActivity: Array.from(monthlyMap.values()),
        totalCatalogCount: mappedProducts.length,
        customerOrdersCount: customerOrders.length,
      });
    } catch (error) {
      sendRouteError(res, error, 'Unable to compute analytics from live database.');
    }
  });

  app.get('/api/reviews', (_req: Request, res: Response) => {
    const data = readPersistedData();
    res.json({ reviews: data.reviews });
  });

  app.post('/api/reviews', (req: Request, res: Response) => {
    const body = req.body as Partial<StoredReview>;
    if (!body.productId || !body.authorName || !body.title || !body.comment || !body.rating) {
      res.status(400).json({ error: 'Rating, author name, headline, and feedback are required.' });
      return;
    }
    const ratingNum = Number(body.rating);
    if (Number.isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }

    const review: StoredReview = {
      id: `rev-${Date.now()}`,
      productId: String(body.productId),
      orderId: body.orderId ? String(body.orderId) : undefined,
      authorName: String(body.authorName).trim(),
      rating: ratingNum,
      title: String(body.title).trim(),
      comment: String(body.comment).trim(),
      flavourPurchased: body.flavourPurchased ? String(body.flavourPurchased) : undefined,
      verifiedOrder: Boolean(body.verifiedOrder),
      createdAt: new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    const data = readPersistedData();
    data.reviews.unshift(review);
    writePersistedData(data);
    res.status(201).json({ review });
  });

  app.get('/api/commissions', (_req: Request, res: Response) => {
    const data = readPersistedData();
    res.json({ commissions: data.commissions });
  });

  app.post('/api/commissions', (req: Request, res: Response) => {
    const body = req.body as Partial<StoredCommission>;
    if (!body.eventType || !body.eventDate || !body.contactPhone || !body.notes) {
      res.status(400).json({ error: 'Event type, date, 10-digit phone, and notes are required.' });
      return;
    }
    if (!isValid10DigitPhone(body.contactPhone)) {
      res.status(400).json({ error: 'Consultation phone number must contain exactly 10 digits.' });
      return;
    }
    if (String(body.notes).trim().length < 10) {
      res.status(400).json({ error: 'Vision & floral notes must be at least 10 characters.' });
      return;
    }

    const tiers = Math.max(1, Math.min(6, Number(body.tiers || 3)));
    const guests = Math.max(15, Math.min(300, Number(body.guests || 60)));
    const estimatedTotal = Math.round(140 + tiers * 75 + guests * 2.5);

    const commission: StoredCommission = {
      id: `COM-${crypto.randomInt(1000, 9999)}`,
      eventType: String(body.eventType).trim(),
      tiers,
      guests,
      palette: String(body.palette || '').trim(),
      flavour: String(body.flavour || '').trim(),
      eventDate: String(body.eventDate).trim(),
      contactPhone: String(body.contactPhone).trim(),
      estimatedTotal,
      notes: String(body.notes).trim(),
      submittedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    const data = readPersistedData();
    data.commissions.unshift(commission);
    writePersistedData(data);
    res.status(201).json({ commission });
  });

  app.post('/api/newsletter', (req: Request, res: Response) => {
    const email = String((req.body as { email?: string }).email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const data = readPersistedData();
    if (!data.newsletterEmails.includes(email)) {
      data.newsletterEmails.unshift(email);
      writePersistedData(data);
    }
    res.status(201).json({ ok: true, email });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sonali Cakes storefront running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
