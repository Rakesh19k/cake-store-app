import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CartItem, Product } from '../types';
import { getProductStockLimit } from '../utils/stock';
import { fetchProducts } from './catalogSlice';

const CART_STORAGE_KEY = 'sonali_cakes_cart_v1';

interface CartState {
  items: CartItem[];
  promoDiscount: number;
}

export type AddToCartPayload = Omit<CartItem, 'cartItemId'> & {
  maxStock?: number | null;
};

export interface UpdateQuantityPayload {
  cartItemId: string;
  delta: number;
  maxStock?: number | null;
}

function loadCartItems(): CartItem[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCartItems(items: CartItem[]) {
  try {
    if (typeof window === 'undefined') return;
    if (items.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function getTotalProductQty(items: CartItem[], productId: string): number {
  return items.reduce(
    (sum, item) => (item.productId === productId ? sum + Math.max(0, item.quantity) : sum),
    0
  );
}

function reconcileItemsWithProducts(items: CartItem[], products: Product[]): CartItem[] {
  if (!Array.isArray(products) || products.length === 0) {
    return items;
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const usedByProduct = new Map<string, number>();
  const nextItems: CartItem[] = [];

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) {
      nextItems.push(item);
      continue;
    }

    const stockLimit = getProductStockLimit(product);
    if (stockLimit === null) {
      nextItems.push(item);
      continue;
    }

    const used = usedByProduct.get(item.productId) || 0;
    const remaining = Math.max(0, stockLimit - used);
    const clampedQty = Math.min(Math.max(0, Math.floor(item.quantity)), remaining);
    if (clampedQty <= 0) {
      continue;
    }

    usedByProduct.set(item.productId, used + clampedQty);
    nextItems.push(clampedQty === item.quantity ? item : { ...item, quantity: clampedQty });
  }

  return nextItems;
}

const initialState: CartState = {
  items: loadCartItems(),
  promoDiscount: 0,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addToCart(state, action: PayloadAction<AddToCartPayload>) {
      const { maxStock, ...p } = action.payload;
      const requestedQty = Math.max(1, Math.floor(p.quantity || 1));

      let qtyToAdd = requestedQty;
      if (typeof maxStock === 'number' && !Number.isNaN(maxStock)) {
        const limit = Math.max(0, Math.floor(maxStock));
        const currentForProduct = getTotalProductQty(state.items, p.productId);
        const remaining = Math.max(0, limit - currentForProduct);
        qtyToAdd = Math.min(requestedQty, remaining);
      }

      if (qtyToAdd <= 0) {
        return;
      }

      const cartItemId = `${p.productId}::${p.flavour}::${p.sizeLabel}::${p.customMessage || ''}`;
      const existing = state.items.find((item) => item.cartItemId === cartItemId);
      if (existing) {
        existing.quantity += qtyToAdd;
      } else {
        state.items.push({ ...p, quantity: qtyToAdd, cartItemId });
      }
      saveCartItems(state.items);
    },
    updateQuantity(state, action: PayloadAction<UpdateQuantityPayload>) {
      const { cartItemId, delta, maxStock } = action.payload;
      const item = state.items.find((i) => i.cartItemId === cartItemId);
      if (!item || delta === 0) return;

      if (delta > 0) {
        let allowedDelta = Math.floor(delta);
        if (typeof maxStock === 'number' && !Number.isNaN(maxStock)) {
          const limit = Math.max(0, Math.floor(maxStock));
          const currentForProduct = getTotalProductQty(state.items, item.productId);
          const remaining = Math.max(0, limit - currentForProduct);
          allowedDelta = Math.min(allowedDelta, remaining);
        }
        if (allowedDelta <= 0) {
          return;
        }
        item.quantity += allowedDelta;
      } else {
        item.quantity += delta;
        if (item.quantity <= 0) {
          state.items = state.items.filter((i) => i.cartItemId !== cartItemId);
        }
      }

      saveCartItems(state.items);
    },
    removeFromCart(state, action: PayloadAction<string>) {
      state.items = state.items.filter((i) => i.cartItemId !== action.payload);
      saveCartItems(state.items);
    },
    applyPromoDiscount(state, action: PayloadAction<number>) {
      state.promoDiscount = action.payload;
    },
    clearCart(state) {
      state.items = [];
      state.promoDiscount = 0;
      saveCartItems([]);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchProducts.fulfilled, (state, action) => {
      const reconciled = reconcileItemsWithProducts(state.items, action.payload);
      state.items = reconciled;
      saveCartItems(reconciled);
    });
  },
});

export const { addToCart, updateQuantity, removeFromCart, applyPromoDiscount, clearCart } =
  cartSlice.actions;
export default cartSlice.reducer;
