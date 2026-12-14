import { Loader2, Mail, ShieldCheck, ShoppingBag } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { setAuthError, signInWithGoogle } from '../store/accountSlice';
import { showToast } from '../store/uiSlice';

function GoogleLogoIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const redirectTarget = searchParams.get('redirect') || '/account';

  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const signingIn = useAppSelector((s) => s.account.auth.signingIn);
  const authError = useAppSelector((s) => s.account.auth.authError);
  const products = useAppSelector((s) => s.catalog.products);
  const isCheckoutRedirect = redirectTarget === '/bag' || redirectTarget === '/checkout';
  const showcaseProduct = products.find((p) => p.image) || products[0];

  useEffect(() => {
    if (authReady && isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [authReady, isAuthenticated, navigate, redirectTarget]);

  const handleGoogleLogin = async () => {
    if (signingIn) return;
    dispatch(setAuthError(null));
    try {
      const result = await dispatch(signInWithGoogle()).unwrap();
      dispatch(
        showToast({
          message: `Welcome, ${result.profile.name}! Signed in as ${result.profile.email}.`,
        })
      );
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const msg = typeof err === 'string' ? err : 'Unable to sign in with Google.';
      dispatch(showToast({ message: msg }));
    }
  };

  if (!authReady) {
    return <div className="min-h-[65vh]" aria-hidden="true" />;
  }

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 md:py-16 pb-28 md:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Editorial Artwork from Live Catalog */}
        <div className="hidden lg:block lg:col-span-6 relative">
          <div className="absolute -inset-4 bg-surface-container-highest rounded-[3rem] -rotate-2 -z-10" />
          <div className="h-[520px] rounded-[2.25rem] overflow-hidden shadow-2xl bg-surface-container-low relative">
            <ArtisanImage
              src={showcaseProduct?.image || ''}
              alt={showcaseProduct?.name || 'Sonali Cakes Artisanal Member Experience'}
              fallbackTitle="Sonali Cakes Atelier"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-8 left-8 right-8 text-white">
              <span className="text-xs uppercase tracking-[0.25em] text-primary-container font-semibold block mb-2">
                The Artisanal Circle
              </span>
              <h2 className="font-serif text-3xl leading-snug">
                Track live bakes, unlock floral rewards, and schedule effortless deliveries.
              </h2>
            </div>
          </div>
        </div>

        {/* Right Google Sign-In Card */}
        <div className="lg:col-span-6">
          <div className="bg-surface-container-lowest rounded-[2rem] p-7 md:p-10 card-shadow max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-surface-container-low text-primary flex items-center justify-center mb-6">
              <Mail className="w-6 h-6" />
            </div>

            <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block mb-2">
              Google Email Authentication
            </span>
            <h1 className="font-serif text-3xl md:text-4xl text-on-surface mb-3">
              Welcome to Sonali Cakes
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed mb-7">
              Sign in securely with your Google email account to unlock your shopping bag, sync
              your personal profile with our boutique kitchen, and track every celebration order.
            </p>

            {isCheckoutRedirect && (
              <div className="mb-6 p-4 rounded-2xl bg-secondary-container/70 text-on-secondary-container flex items-start gap-3 text-xs leading-relaxed">
                <ShoppingBag className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span>
                  <strong>Sign in required for checkout:</strong> Continue with Google email to
                  unlock your bag and complete your order.
                </span>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 font-medium leading-relaxed"
              >
                {authError}
              </div>
            )}

            <div className="space-y-4">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="w-full py-4 px-6 bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/40 text-on-surface rounded-xl font-semibold text-sm flex items-center justify-center gap-3 shadow-sm active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
              >
                {signingIn ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span>Signing in with Google...</span>
                  </>
                ) : (
                  <>
                    <GoogleLogoIcon />
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 text-xs text-on-surface-variant">
                <Link to="/shop" className="hover:text-primary underline-offset-4 hover:underline">
                  Explore Collection
                </Link>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-outline-variant/20 flex items-center gap-2.5 text-xs text-on-surface-variant">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <span>Verified Google email sign-in · Profile synced with boutique kitchen records.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
