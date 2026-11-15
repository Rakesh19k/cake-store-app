import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { IMAGES } from '../data/catalog';
import { CartItem } from '../types';

interface CartState {
  items: CartItem[];
  promoDiscount: number;
}

const initialState: CartState = {
  items: [
    {
      cartItemId: 'midnight-cocoa::70% Valrhona Dark::Classic (8")',
      productId: 'midnight-cocoa',
      name: 'Midnight Truffle Ganache',
      subtitle: '8" Heart Shape • Serves 12',
      image: IMAGES.checkoutCake,
      flavour: '70% Valrhona Dark',
      sizeLabel: 'Classic (8")',
      servings: 'Serves 12–16 people',
      unitPrice: 85,
      quantity: 1,
    },
    {
      cartItemId: 'wild-meadow-bloom::Peony & Sweet Pea::Hand-Tied Wrap',
      productId: 'wild-meadow-bloom',
      name: 'Whimsical Meadow Bouquet',
      subtitle: 'Premium Seasonal Selection',
      image: IMAGES.checkoutBouquet,
      flavour: 'Peony & Sweet Pea',
      sizeLabel: 'Hand-Tied Wrap',
      servings: '14–16 seasonal stems',
      unitPrice: 45,
      quantity: 1,
    },
  ],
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
    },
    updateQuantity(state, action: PayloadAction<{ cartItemId: string; delta: number }>) {
      const item = state.items.find((i) => i.cartItemId === action.payload.cartItemId);
      if (!item) return;
      item.quantity += action.payload.delta;
      if (item.quantity <= 0) {
        state.items = state.items.filter((i) => i.cartItemId !== action.payload.cartItemId);
      }
    },
    removeFromCart(state, action: PayloadAction<string>) {
      state.items = state.items.filter((i) => i.cartItemId !== action.payload);
    },
    applyPromoDiscount(state, action: PayloadAction<number>) {
      state.promoDiscount = action.payload;
    },
    clearCart(state) {
      state.items = [];
      state.promoDiscount = 0;
    },
  },
});

export const { addToCart, updateQuantity, removeFromCart, applyPromoDiscount, clearCart } =
  cartSlice.actions;
export default cartSlice.reducer;
