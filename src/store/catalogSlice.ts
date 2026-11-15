import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CATALOG_PRODUCTS, INITIAL_REVIEWS } from '../data/catalog';
import { Product, ProductCategory, ProductReview } from '../types';

export type CategoryFilter = 'All' | ProductCategory;

interface CatalogState {
  products: Product[];
  reviews: ProductReview[];
  activeCategory: CategoryFilter;
  searchQuery: string;
  wishlistIds: string[];
}

const initialState: CatalogState = {
  products: CATALOG_PRODUCTS,
  reviews: INITIAL_REVIEWS,
  activeCategory: 'All',
  searchQuery: '',
  wishlistIds: ['wild-berry-chantilly', 'the-meadow-arrangement'],
};

export type NewProductReviewPayload = Omit<ProductReview, 'id' | 'createdAt'>;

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
    },
    addProductReview(state, action: PayloadAction<NewProductReviewPayload>) {
      const newReview: ProductReview = {
        ...action.payload,
        id: `rev-${Date.now()}`,
        createdAt: new Date().toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        }),
      };

      state.reviews.unshift(newReview);

      const product = state.products.find((p) => p.id === action.payload.productId);
      if (product) {
        const previousTotal = product.rating * product.reviewCount;
        const nextCount = product.reviewCount + 1;
        product.reviewCount = nextCount;
        product.rating = Number(((previousTotal + action.payload.rating) / nextCount).toFixed(1));
      }
    },
  },
});

export const { setActiveCategory, setSearchQuery, toggleWishlist, addProductReview } =
  catalogSlice.actions;
export default catalogSlice.reducer;
