import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Product, ProductCategory, ProductReview } from '../types';

export type CategoryFilter = 'All' | ProductCategory;

const WISHLIST_STORAGE_KEY = 'sonali_cakes_wishlist_v1';

function loadWishlistIds(): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveWishlistIds(ids: string[]) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

interface CatalogState {
  products: Product[];
  reviews: ProductReview[];
  activeCategory: CategoryFilter;
  searchQuery: string;
  wishlistIds: string[];
  loading: boolean;
  error: string | null;
  dataSource: 'loading' | 'admin' | 'error';
}

export const fetchProducts = createAsyncThunk<
  Product[],
  void,
  { rejectValue: string }
>('catalog/fetchProducts', async (_, { rejectWithValue }) => {
  try {
    const res = await fetch('/api/products');
    const data = (await res.json()) as { products?: Product[]; error?: string };
    if (!res.ok) {
      return rejectWithValue(data.error || 'Failed to load products from database.');
    }
    if (!Array.isArray(data.products)) {
      return rejectWithValue('Invalid catalog response from server.');
    }
    return data.products;
  } catch (err) {
    return rejectWithValue(
      err instanceof Error ? err.message : 'Unable to reach bakery catalog service.'
    );
  }
});

export const fetchReviews = createAsyncThunk<
  ProductReview[],
  void,
  { rejectValue: string }
>('catalog/fetchReviews', async (_, { rejectWithValue }) => {
  try {
    const res = await fetch('/api/reviews');
    const data = (await res.json()) as { reviews?: ProductReview[]; error?: string };
    if (!res.ok) {
      return rejectWithValue(data.error || 'Unable to load guest reviews.');
    }
    return Array.isArray(data.reviews) ? data.reviews : [];
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Unable to fetch reviews.');
  }
});

export type NewProductReviewPayload = Omit<ProductReview, 'id' | 'createdAt'>;

export const submitProductReview = createAsyncThunk<
  ProductReview,
  NewProductReviewPayload,
  { rejectValue: string }
>('catalog/submitProductReview', async (payload, { rejectWithValue }) => {
  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { review?: ProductReview; error?: string };
    if (!res.ok || !data.review) {
      return rejectWithValue(data.error || 'Unable to save review.');
    }
    return data.review;
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Network error submitting review.');
  }
});

const initialState: CatalogState = {
  products: [],
  reviews: [],
  activeCategory: 'All',
  searchQuery: '',
  wishlistIds: loadWishlistIds(),
  loading: true,
  error: null,
  dataSource: 'loading',
};

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    setActiveCategory(state, action: PayloadAction<CategoryFilter>) {
      state.activeCategory = action.payload;
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    toggleWishlist(state, action: PayloadAction<string>) {
      const id = action.payload;
      if (state.wishlistIds.includes(id)) {
        state.wishlistIds = state.wishlistIds.filter((x) => x !== id);
      } else {
        state.wishlistIds.push(id);
      }
      saveWishlistIds(state.wishlistIds);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        state.products = action.payload;
        state.dataSource = 'admin';
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Unable to load products from server.';
        state.dataSource = 'error';
      })
      .addCase(fetchReviews.fulfilled, (state, action) => {
        state.reviews = action.payload;
      })
      .addCase(submitProductReview.fulfilled, (state, action) => {
        state.reviews.unshift(action.payload);
        const product = state.products.find((p) => p.id === action.payload.productId);
        if (product) {
          const previousTotal = product.rating * product.reviewCount;
          const nextCount = product.reviewCount + 1;
          product.reviewCount = nextCount;
          product.rating = Number(((previousTotal + action.payload.rating) / nextCount).toFixed(1));
        }
      });
  },
});

export const { setActiveCategory, setSearchQuery, toggleWishlist } = catalogSlice.actions;
export default catalogSlice.reducer;
