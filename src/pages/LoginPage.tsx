import { ArrowRight, ShieldCheck, ShoppingBag, Smartphone } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { IMAGES } from '../data/catalog';
import { useAppDispatch, useAppSelector } from '../store';
import { requestOtp } from '../store/accountSlice';
import { showToast } from '../store/uiSlice';
import { validateMobileDigits } from '../utils/validation';

const COUNTRY_CODES = [
  { code: '+1', label: 'US / CA (+1)' },
  { code: '+91', label: 'IN (+91)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+61', label: 'AU (+61)' },
];

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const redirectTarget = searchParams.get('redirect') || '/account';
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const isCheckoutRedirect = redirectTarget === '/bag' || redirectTarget === '/checkout';

  const [countryCode, setCountryCode] = useState('+1');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  const handlePhoneChange = (val: string) => {
    const cleaned = val.replace(/[^\d\s-]/g, '');
    setPhone(cleaned);
    if (touched) {
      setPhoneError(validateMobileDigits(cleaned));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const err = validateMobileDigits(phone);
    setPhoneError(err);
    if (err) return;

    dispatch(requestOtp({ countryCode, phone }));
    dispatch(showToast({ message: `Verification code sent to ${countryCode} ${phone}` }));
    navigate(`/verify-otp?redirect=${encodeURIComponent(redirectTarget)}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 md:py-16 pb-28 md:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Editorial Artwork */}
        <div className="hidden lg:block lg:col-span-6 relative">
          <div className="absolute -inset-4 bg-surface-container-highest rounded-[3rem] -rotate-2 -z-10" />
          <div className="h-[520px] rounded-[2.25rem] overflow-hidden shadow-2xl bg-surface-container-low relative">
            <ArtisanImage
              src={IMAGES.wildBerryElderflower}
              alt="Sonali Cakes Artisanal Member Experience"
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

        {/* Right Login Form */}
        <div className="lg:col-span-6">
          <div className="bg-surface-container-lowest rounded-[2rem] p-7 md:p-10 card-shadow max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-surface-container-low text-primary flex items-center justify-center mb-6">
              <Smartphone className="w-6 h-6" />
            </div>

            <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block mb-2">
              Customer Sign In
            </span>
            <h1 className="font-serif text-3xl md:text-4xl text-on-surface mb-3">
              Welcome to Sonali Cakes
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed mb-6">
              Enter your mobile number to receive a one-time 6-digit verification code. No password
              required.
            </p>

            {isCheckoutRedirect && (
              <div className="mb-6 p-4 rounded-2xl bg-secondary-container/70 text-on-secondary-container flex items-start gap-3 text-xs leading-relaxed">
                <ShoppingBag className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span>
                  <strong>Sign in required for checkout:</strong> Your selected items are safely
                  saved in your bag. Verify your mobile number to return to your bag for checkout.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="space-y-2">
                <label
                  htmlFor="login-mobile"
                  className="block text-xs uppercase tracking-widest text-on-surface-variant font-semibold"
                >
                  Mobile Number
                </label>
                <div className="flex gap-2.5">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="bg-surface-container-low border border-outline-variant/40 rounded-xl px-3 py-3.5 text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>

                  <input
                    id="login-mobile"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    onBlur={() => {
                      setTouched(true);
                      setPhoneError(validateMobileDigits(phone));
                    }}
                    placeholder="987 654 3210"
                    aria-invalid={Boolean(phoneError)}
                    aria-describedby={phoneError ? 'login-mobile-error' : undefined}
                    className={`flex-1 bg-surface-container-low border rounded-xl px-4 py-3.5 text-base text-on-surface placeholder:text-outline tabular-nums focus:outline-none focus:ring-2 ${
                      phoneError
                        ? 'border-red-500 focus:ring-red-400/40'
                        : 'border-outline-variant/40 focus:ring-primary/40'
                    }`}
                  />
                </div>
                {phoneError && (
                  <p id="login-mobile-error" className="text-xs text-red-600 dark:text-red-400 font-medium">
                    {phoneError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-4 px-6 bg-primary text-on-primary rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-lg hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
              >
                <span>Send Verification Code</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-between pt-2 text-xs text-on-surface-variant">
                <button
                  type="button"
                  onClick={() => {
                    setPhone('9876543210');
                    setPhoneError(null);
                  }}
                  className="text-primary font-semibold hover:underline cursor-pointer"
                >
                  Use Demo Number (9876543210)
                </button>
                <Link to="/track-order" className="hover:text-primary underline-offset-4 hover:underline">
                  Track Guest Order
                </Link>
              </div>
            </form>

            <div className="mt-8 pt-6 border-t border-outline-variant/20 flex items-center gap-2.5 text-xs text-on-surface-variant">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <span>Instant SMS OTP authentication · Your details stay private.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
