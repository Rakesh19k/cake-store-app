export type ProductCategory =
  | 'Cakes'
  | 'Flavour'
  | 'Designer'
  | 'Bento'
  | 'Bouquets'
  | 'Seasonal'
  | 'Vegan';

export interface ProductSizeOption {
  id: string;
  label: string;
  servings: string;
  priceDelta: number;
  rawLabel?: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  kicker: string;
  sku?: string;
  description: string;
  price: number;
  originalPrice?: number;
  category: ProductCategory;
  tags: ProductCategory[];
  badge?: string;
  image: string;
  gallery: string[];
  flavours: string[];
  sizes: ProductSizeOption[];
  rating: number;
  reviewCount: number;
  stock?: number;
  inStock?: boolean;
  stockStatus?: string;
  featuredSlot?: 'hero' | 'side' | 'bento-1' | 'bento-2' | 'bouquet-tall' | 'row-1' | 'row-2';
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  name: string;
  subtitle: string;
  image: string;
  flavour: string;
  sizeLabel: string;
  servings: string;
  unitPrice: number;
  quantity: number;
  customMessage?: string;
}

export type OrderStatus = 'Processing' | 'Out for Delivery' | 'Delivered' | 'Rejected';

export type RawAdminOrderStatus =
  | 'pending'
  | 'baking'
  | 'out_for_delivery'
  | 'completed'
  | 'rejected';

export type OrderTrackingStage =
  | 'Order Placed'
  | 'Baking & Infusing'
  | 'Floral Styling & QC'
  | 'Out for Delivery'
  | 'Delivered';

export interface OrderTimelineStep {
  stage: OrderTrackingStage;
  description: string;
  timestamp?: string;
}

export interface OrderTrackingTimelineItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  completed: boolean;
  active?: boolean;
}

export interface OrderRecord {
  id: string;
  orderNumber?: string;
  customerId?: string;
  title: string;
  date: string;
  deliveryDate: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  status: OrderStatus;
  rawStatus?: RawAdminOrderStatus;
  trackingStageIndex: number; // 0 to 4
  trackingLabel?: string;
  trackingDescription?: string;
  trackingTimeline?: OrderTrackingTimelineItem[];
  image: string;
  itemsCount: number;
  items: CartItem[];
  paymentMethod: 'card' | 'apple_pay' | 'cod';
  paymentStatus?: string;
  deliveryWindow: string;
  deliveryVenue?: string;
  shippingAddress: string;
  recipientName: string;
  customerPhone: string;
  customerEmail?: string;
  specialInstructions?: string;
  courierName?: string;
  stageTimestamps: string[];
  createdAt?: string;
  orderDate?: string;
  orderTime?: string;
}

export interface UserProfile {
  uid?: string;
  customerId?: string;
  name: string;
  initials?: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  memberSince: string;
  crumbsBalance: number;
  avatar: string;
  totalOrders?: number;
  lifetimeSpend?: number;
  lastOrderDate?: string;
  tier?: string;
  favoriteItem?: string;
}

export interface MonthlyMetric {
  month: string;
  orders: number;
  spend: number;
  bouquetsPaired: number;
}

export interface FlavorDemandMetric {
  id: string;
  name: string;
  category: ProductCategory;
  orders: number;
  rating: number;
  growthPct: number;
  productSlug: string;
}

export interface ProductReview {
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

export interface StorefrontMilestone {
  year: string;
  title: string;
  copy: string;
}

export interface StorefrontConfig {
  adminApiConfigured: boolean;
  authProvider: 'google';
  deliveryFee: number;
  deliveryWindows: string[];
  deliveryVenues: string[];
  commissionOptions: {
    eventTypes: string[];
    palettes: string[];
    flavours: string[];
  };
  orderTimelineSteps: Array<{ stage: string; description: string }>;
  milestones: StorefrontMilestone[];
}

export interface LiveAnalyticsResponse {
  categoryMix: Array<{
    category: string;
    label: string;
    percent: number;
    count: number;
    color: string;
  }>;
  topProducts: Array<{
    id: string;
    name: string;
    category: ProductCategory;
    reviews: number;
    rating: number;
    stock: number;
    price: number;
    productSlug: string;
  }>;
  monthlyActivity: Array<{
    month: string;
    orders: number;
    spend: number;
    itemsCount: number;
  }>;
  totalCatalogCount: number;
  customerOrdersCount: number;
}

