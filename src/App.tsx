import { onAuthStateChanged } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { Component, ErrorInfo, ReactNode, useEffect } from 'react';
import { Provider } from 'react-redux';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Navbar } from './components/Navbar';
import { ToastBanner } from './components/ToastBanner';
import { auth } from './firebase';
import { AccountPage } from './pages/AccountPage';
import { BagPage } from './pages/BagPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CollectionPage } from './pages/CollectionPage';
import { CustomOrdersPage } from './pages/CustomOrdersPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { OurStoryPage } from './pages/OurStoryPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { store, useAppDispatch, useAppSelector } from './store';
import {
  fetchCommissions,
  fetchStorefrontConfig,
  hydrateGoogleSession,
  setAuthReadySignedOut,
} from './store/accountSlice';
import { fetchProducts, fetchReviews } from './store/catalogSlice';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface px-6">
          <div className="max-w-md w-full bg-surface-container-lowest rounded-3xl p-8 card-shadow text-center space-y-4">
            <h1 className="font-serif text-2xl text-on-surface">Something went wrong</h1>
            <p className="text-sm text-on-surface-variant">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-primary text-on-primary rounded-xl text-sm font-semibold cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppShell() {
  const dispatch = useAppDispatch();
  const theme = useAppSelector((s) => s.ui.theme);
  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    dispatch(fetchStorefrontConfig());
    dispatch(fetchProducts());
    dispatch(fetchReviews());
  }, [dispatch]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      const { signingIn, isAuthenticated: alreadyAuthed, uid } = store.getState().account.auth;
      if (firebaseUser && firebaseUser.email) {
        if (signingIn || (alreadyAuthed && uid === firebaseUser.uid)) {
          return;
        }
        dispatch(
          hydrateGoogleSession({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
            photoURL: firebaseUser.photoURL,
          })
        );
      } else if (!signingIn) {
        dispatch(setAuthReadySignedOut());
      }
    });
    return unsubscribe;
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchCommissions());
    }
  }, [dispatch, isAuthenticated]);

  const showSessionLoader = !authReady;

  return (
    <>
      <div
        aria-hidden={showSessionLoader}
        className={`min-h-screen flex flex-col bg-surface text-on-surface transition-all duration-200 ${
          showSessionLoader ? 'blur-md pointer-events-none select-none' : ''
        }`}
      >
        <ScrollToTop />
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<CollectionPage />} />
            <Route path="/bouquets" element={<CollectionPage initialCategory="Bouquets" />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/bag" element={<BagPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/track-order" element={<TrackOrderPage />} />
            <Route path="/track-order/:orderId" element={<TrackOrderPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/custom-orders" element={<CustomOrdersPage />} />
            <Route path="/story" element={<OurStoryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <MobileBottomNav />
        <CartDrawer />
        <ToastBanner />
      </div>

      {showSessionLoader && (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface/65 backdrop-blur-md px-5"
        >
          <div className="max-w-sm w-full rounded-[2rem] bg-surface-container-lowest/95 border border-outline-variant/30 card-shadow px-8 py-9 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-surface-container-low text-primary mx-auto flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <p className="font-serif text-2xl text-on-surface tracking-tight">
                Sonali Cakes
              </p>
              <p className="text-sm text-on-surface-variant">
                Loading your account details...
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <Provider store={store}>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </Provider>
    </AppErrorBoundary>
  );
}
