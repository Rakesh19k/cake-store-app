import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CartItem } from '../types';

const CART_STORAGE_KEY = 'sonali_cakes_cart_v1';

interface CartState {
  items: CartItem[];
  promoDiscount: number;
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

const initialState: CartState = {
  items: loadCartItems(),
  promoDiscount: 0,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addToCart(state, action: PayloadAction<Omit<CartItem, 'cartItemId'>>) {
      const p = action.payload;
      const cartItemId = `${p.productId}::${p.flavour}::${p.sizeLabel}::${p.customMessage || ''}`;
      const existing = state.items.find((item) => item.cartItemId === cartItemId);
      if (existing) {
        existing.quantity += p.quantity;
      } else {
        state.items.push({ ...p, cartItemId });
      }
      saveCartItems(state.items);
    },
    updateQuantity(state, action: PayloadAction<{ cartItemId: string; delta: number }>) {
      const item = state.items.find((i) => i.cartItemId === action.payload.cartItemId);
      if (!item) return;
      item.quantity += action.payload.delta;
      if (item.quantity <= 0) {
        state.items = state.items.filter((i) => i.cartItemId !== action.payload.cartItemId);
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
});

export const { addToCart, updateQuantity, removeFromCart, applyPromoDiscount, clearCart } =
  cartSlice.actions;
export default cartSlice.reducer;
