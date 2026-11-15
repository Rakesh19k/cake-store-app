export type ProductCategory = 'Flavour' | 'Designer' | 'Bento' | 'Bouquets' | 'Seasonal' | 'Vegan';

export interface ProductSizeOption {
  id: string;
  label: string;
  servings: string;
  priceDelta: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  kicker: string;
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

export type OrderStatus = 'Processing' | 'Out for Delivery' | 'Delivered';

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

export interface OrderRecord {
  id: string;
  title: string;
  date: string;
  deliveryDate: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  status: OrderStatus;
  trackingStageIndex: number; // 0 to 4
  image: string;
  itemsCount: number;
  items: CartItem[];
  paymentMethod: 'card' | 'apple_pay' | 'cod';
  deliveryWindow: string;
  shippingAddress: string;
  recipientName: string;
  customerPhone: string;
  specialInstructions?: string;
  courierName?: string;
  stageTimestamps: string[];
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  memberSince: string;
  crumbsBalance: number;
  avatar: string;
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
