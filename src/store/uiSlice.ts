import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ToastPayload {
  id: string;
  message: string;
  actionLabel?: string;
  actionRoute?: string;
}

interface UiState {
  theme: 'light' | 'dark';
  isCartOpen: boolean;
  isSearchOpen: boolean;
  toast: ToastPayload | null;
}

const getInitialTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('sonali-theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const initialState: UiState = {
  theme: getInitialTheme(),
  isCartOpen: false,
  isSearchOpen: false,
  toast: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('sonali-theme', state.theme);
      }
    },
    setTheme(state, action: PayloadAction<'light' | 'dark'>) {
      state.theme = action.payload;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('sonali-theme', state.theme);
      }
    },
    setCartOpen(state, action: PayloadAction<boolean>) {
      state.isCartOpen = action.payload;
    },
    setSearchOpen(state, action: PayloadAction<boolean>) {
      state.isSearchOpen = action.payload;
    },
    showToast(state, action: PayloadAction<Omit<ToastPayload, 'id'>>) {
      state.toast = {
        ...action.payload,
        id: String(Date.now()),
      };
    },
    dismissToast(state) {
      state.toast = null;
    },
  },
});

export const { toggleTheme, setTheme, setCartOpen, setSearchOpen, showToast, dismissToast } =
  uiSlice.actions;
export default uiSlice.reducer;
