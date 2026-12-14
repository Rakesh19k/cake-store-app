import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Mail,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { createStorefrontOrder } from '../store/accountSlice';
import { clearCart, updateQuantity } from '../store/cartSlice';
import { fetchProducts } from '../store/catalogSlice';
import { showToast } from '../store/uiSlice';
import { getRemainingStockForProduct } from '../utils/stock';
import {
  extractPhoneSubscriberDigits,
  formatCardExpiryInput,
  getMinDateString,
  validateCardCvc,
  validateCardExpiry,
  validateCardNumber,
  validateCityName,
  validateDateMinDays,
  validateEmail,
  validateMobileDigits,
  validatePersonName,
  validatePostalCode,
  validateRequiredText,
} from '../utils/validation';

type PaymentMethod = 'card' | 'apple_pay' | 'cod';

const FALLBACK_WINDOWS = ['Morning (9am - 12pm)', 'Afternoon (1pm - 5pm)'];
const FALLBACK_VENUES = ['Private Residence', 'Hotel / Concierge', 'Event Venue', 'Office'];

interface CheckoutErrors {
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  deliveryDate?: string | null;
  cardNumber?: string | null;
  expiry?: string | null;
  cvc?: string | null;
  codConfirmed?: string | null;
}

interface ConfirmedOrderInfo {
  id: string;
  orderNumber: string;
  total: number;
  paymentStatus: string;
}

export function CheckoutPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const cartItems = useAppSelector((s) => s.cart.items);
  const promoDiscount = useAppSelector((s) => s.cart.promoDiscount);
  const products = useAppSelector((s) => s.catalog.products);
  const profile = useAppSelector((s) => s.account.profile);
  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const placingOrder = useAppSelector((s) => s.account.placingOrder);
  const config = useAppSelector((s) => s.account.config);

  const deliveryWindows = config?.deliveryWindows?.length ? config.deliveryWindows : FALLBACK_WINDOWS;
  const deliveryVenues = config?.deliveryVenues?.length ? config.deliveryVenues : FALLBACK_VENUES;

  const nameParts = profile.name.split(' ');
  const [firstName, setFirstName] = useState(nameParts[0] || '');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [email, setEmail] = useState(profile.email || '');
  const [address, setAddress] = useState(profile.address || '');
  const [city, setCity] = useState(profile.city || '');
  const [postalCode, setPostalCode] = useState(profile.postalCode || '');
  const [deliveryVenue, setDeliveryVenue] = useState(deliveryVenues[0]);

  const defaultDate = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
  const [deliveryDate, setDeliveryDate] = useState(defaultDate);
  const [deliveryWindow, setDeliveryWindow] = useState(deliveryWindows[0]);
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');

  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [codConfirmed, setCodConfirmed] = useState(true);

  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isAuthorizingPayment, setIsAuthorizingPayment] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderInfo | null>(null);

  useEffect(() => {
    const parts = profile.name.trim().split(/\s+/);
    if (!firstName && parts[0]) setFirstName(parts[0]);
    if (!lastName && parts.length > 1) setLastName(parts.slice(1).join(' '));
    if (!phone && profile.phone) setPhone(profile.phone);
    if (!email && profile.email) setEmail(profile.email);
    if (!address && profile.address) setAddress(profile.address);
    if (!city && profile.city) setCity(profile.city);
    if (!postalCode && profile.postalCode) setPostalCode(profile.postalCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  useEffect(() => {
    if (confirmedOrder || !authReady) return;

    if (cartItems.length === 0) {
      dispatch(
        showToast({
          message: 'No products selected. Please add a confection before entering checkout.',
        })
      );
      navigate('/shop', { replace: true });
      return;
    }

    if (!isAuthenticated) {
      dispatch(
        showToast({
          message: 'Please sign in with Google to proceed to checkout.',
        })
      );
      navigate('/login?redirect=/bag', { replace: true });
    }
  }, [authReady, cartItems.length, isAuthenticated, confirmedOrder, dispatch, navigate]);

  const subtotal = cartItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const configuredFee = config?.deliveryFee ?? 12;
  const deliveryFee = cartItems.length > 0 ? configuredFee : 0;
  const total = Math.max(0, subtotal + deliveryFee - promoDiscount);

  if (!authReady) {
    return <div className="min-h-[65vh]" aria-hidden="true" />;
  }

  if (!confirmedOrder && (cartItems.length === 0 || !isAuthenticated)) {
    return null;
  }

  const validateAll = (): CheckoutErrors => {
    const next: CheckoutErrors = {
      firstName: validatePersonName(firstName, 'First name', 2),
      lastName: validatePersonName(lastName, 'Last name', 2),
      phone: validateMobileDigits(phone),
      email: validateEmail(email),
      address: validateRequiredText(address, 'Street address', 5),
      city: validateCityName(city, 'City'),
      postalCode: validatePostalCode(postalCode),
      deliveryDate: validateDateMinDays(deliveryDate, 2, 'Delivery date'),
    };

    if (paymentMethod === 'card') {
      next.cardNumber = validateCardNumber(cardNumber);
      next.expiry = validateCardExpiry(expiry);
      next.cvc = validateCardCvc(cvc);
    } else if (paymentMethod === 'cod' && !codConfirmed) {
      next.codConfirmed = 'Please confirm cash availability upon delivery.';
    }

    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (cartItems.length === 0) {
      dispatch(showToast({ message: 'Your bag is empty. Add a confection first.' }));
      return;
    }

    const nextErrors = validateAll();
    setErrors(nextErrors);
    const hasError = Object.values(nextErrors).some(Boolean);
    if (hasError) {
      dispatch(showToast({ message: 'Please fix the highlighted fields before continuing.' }));
      return;
    }

    for (const item of cartItems) {
      const matchedProduct = products.find((p) => p.id === item.productId);
      const stockInfo = getRemainingStockForProduct(cartItems, matchedProduct);
      if (stockInfo.stockLimit !== null && stockInfo.inBag > stockInfo.stockLimit) {
        const msg =
          stockInfo.stockLimit <= 0
            ? `${item.name} is currently out of stock. Please remove it from your bag.`
            : `Only ${stockInfo.stockLimit} unit${stockInfo.stockLimit === 1 ? '' : 's'} of ${item.name} available in stock.`;
        setSubmitError(msg);
        dispatch(showToast({ message: msg }));
        return;
      }
    }

    const deliveryDateFormatted = new Date(`${deliveryDate}T00:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const last4 = cardNumber.replace(/\D/g, '').slice(-4);

    setIsAuthorizingPayment(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setIsAuthorizingPayment(false);

    const now = new Date();
    const orderCreatedAt = now.toISOString();
    const orderDate = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const orderTime = now.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    try {
      const created = await dispatch(
        createStorefrontOrder({
          recipientName: `${firstName.trim()} ${lastName.trim()}`,
          customerPhone: phone.trim(),
          customerEmail: email.trim(),
          shippingAddress: `${address.trim()}, ${city.trim()} ${postalCode.trim()}`,
          city: city.trim(),
          postalCode: postalCode.trim(),
          deliveryVenue,
          deliveryDate: deliveryDateFormatted,
          deliveryWindow,
          paymentMethod,
          paymentLast4: paymentMethod === 'card' ? last4 : undefined,
          subtotal,
          deliveryFee,
          discount: promoDiscount,
          total,
          specialInstructions: instructions.trim() || undefined,
          orderCreatedAt,
          orderDate,
          orderTime,
          items: cartItems.map((item) => ({
            productId: item.productId,
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            flavour: item.flavour,
            sizeLabel: item.sizeLabel,
          })),
        })
      ).unwrap();

      const resolvedStatus =
        created.paymentStatus ||
        (paymentMethod === 'cod'
          ? 'Pending (Cash on Delivery)'
          : paymentMethod === 'apple_pay'
            ? 'Paid (Apple Pay Demo)'
            : `Paid (Demo Card${last4 ? ` •••• ${last4}` : ''})`);

      setConfirmedOrder({
        id: created.id.replace(/^#/, ''),
        orderNumber: created.orderNumber || `#${created.id.replace(/^#/, '')}`,
        total: created.total ?? total,
        paymentStatus: resolvedStatus,
      });
      dispatch(clearCart());
      void dispatch(fetchProducts());
      dispatch(
        showToast({
          message: `Order ${created.orderNumber || `#${created.id.replace(/^#/, '')}`} synced to kitchen!`,
        })
      );
    } catch (err) {
      const message =
        typeof err === 'string' ? err : 'Unable to submit order to database. Please try again.';
      setSubmitError(message);
      dispatch(showToast({ message }));
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16 md:py-24 text-center pb-28">
        <div className="bg-surface-container-lowest rounded-[2.5rem] p-8 md:p-14 card-shadow space-y-6">
          <div className="w-16 h-16 rounded-full bg-secondary-container text-primary mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <p className="text-xs uppercase tracking-[0.25em] text-primary font-bold">
            Order {confirmedOrder.orderNumber} · Synced &amp; Pending
          </p>
          <h1 className="font-serif text-3xl md:text-4xl text-on-surface">
            Your Celebration is Being Crafted
          </h1>
          <p className="text-on-surface-variant text-sm md:text-base leading-relaxed">
            Thank you, {firstName}. Your order has been recorded in our kitchen queue for{' '}
            <strong className="text-on-surface">{deliveryWindow}</strong> on{' '}
            <strong className="text-on-surface">{deliveryDate}</strong>.
          </p>
          <div className="bg-surface-container-low rounded-2xl p-5 flex justify-between items-center text-sm gap-4">
            <div className="text-left">
              <p className="text-[11px] uppercase tracking-widest text-on-surface-variant font-bold">
                Payment Status
              </p>
              <p className="text-sm font-semibold text-on-surface mt-0.5">
                {confirmedOrder.paymentStatus}
              </p>
            </div>
            <span className="font-serif text-2xl text-primary tabular-nums shrink-0">
              ${confirmedOrder.total.toFixed(2)}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-4 justify-center">
            <button
              type="button"
              onClick={() => navigate(`/track-order/${confirmedOrder.id}`)}
              className="px-7 py-3.5 bg-primary text-on-primary rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
            >
              <span>Track Live Order</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              to="/shop"
              className="px-7 py-3.5 bg-secondary-container text-on-secondary-container rounded-xl font-semibold text-sm"
            >
              Continue Exploring
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-16 pb-28 md:pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <h1 className="font-serif text-4xl md:text-5xl tracking-tight text-on-surface mb-2">
            Secure Checkout
          </h1>
          <p className="text-on-surface-variant text-sm md:text-base">
            Finalize your artisanal selection for an unforgettable celebration.
          </p>
        </div>

        {!isAuthenticated && (
          <Link
            to="/login?redirect=/checkout"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface-container-low text-primary text-xs font-bold uppercase tracking-wider hover:bg-surface-container-high transition-colors w-fit"
          >
            <Mail className="w-4 h-4" />
            <span>Sign In with Google</span>
          </Link>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        {/* Left Column: Checkout Steps */}
        <div className="lg:col-span-7 space-y-12">
          {/* Step 1: Shipping Details */}
          <section className="space-y-6">
            <div className="flex items-center gap-4">
              <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-serif text-lg shrink-0">
                1
              </span>
              <h2 className="font-serif text-2xl text-on-surface">Shipping Information</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                  First Name *
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      firstName: validatePersonName(e.target.value, 'First name', 2),
                    }));
                  }}
                  onBlur={() =>
                    setErrors((prev) => ({
                      ...prev,
                      firstName: validatePersonName(firstName, 'First name', 2),
                    }))
                  }
                  aria-invalid={Boolean(errors.firstName)}
                  className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface focus:outline-none ${
                    errors.firstName ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                  }`}
                />
                {errors.firstName && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.firstName}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                  Last Name *
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      lastName: validatePersonName(e.target.value, 'Last name', 2),
                    }));
                  }}
                  onBlur={() =>
                    setErrors((prev) => ({
                      ...prev,
                      lastName: validatePersonName(lastName, 'Last name', 2),
                    }))
                  }
                  aria-invalid={Boolean(errors.lastName)}
                  className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface focus:outline-none ${
                    errors.lastName ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                  }`}
                />
                {errors.lastName && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.lastName}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                    10-Digit Delivery Mobile *
                  </label>
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      extractPhoneSubscriberDigits(phone, true).length === 10
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {extractPhoneSubscriberDigits(phone, true).length}/10 digits
                  </span>
                </div>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => {
                    const sanitized = e.target.value.replace(/[^\d+\s()-]/g, '');
                    setPhone(sanitized);
                    setErrors((prev) => ({ ...prev, phone: validateMobileDigits(sanitized) }));
                  }}
                  onBlur={() =>
                    setErrors((prev) => ({ ...prev, phone: validateMobileDigits(phone) }))
                  }
                  placeholder="10-digit mobile number"
                  aria-invalid={Boolean(errors.phone)}
                  className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface tabular-nums focus:outline-none ${
                    errors.phone ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                  }`}
                />
                {errors.phone && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.phone}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                    Google Receipt Email *
                  </label>
                  {profile.email && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Google Account
                    </span>
                  )}
                </div>
                <input
                  type="email"
                  maxLength={100}
                  value={email}
                  readOnly={Boolean(profile.email)}
                  onChange={(e) => {
                    if (profile.email) return;
                    setEmail(e.target.value);
                    setErrors((prev) => ({ ...prev, email: validateEmail(e.target.value) }));
                  }}
                  onBlur={() => setErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(errors.email)}
                  className={`w-full border p-3.5 rounded-xl text-sm focus:outline-none ${
                    profile.email
                      ? 'bg-surface-container text-on-surface-variant border-outline-variant/25 cursor-not-allowed'
                      : errors.email
                        ? 'bg-surface-container-lowest text-on-surface border-red-500'
                        : 'bg-surface-container-lowest text-on-surface border-outline-variant/30 focus:border-primary'
                  }`}
                />
                {errors.email && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.email}</p>
                )}
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                  Address *
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      address: validateRequiredText(e.target.value, 'Street address', 5),
                    }));
                  }}
                  onBlur={() =>
                    setErrors((prev) => ({
                      ...prev,
                      address: validateRequiredText(address, 'Street address', 5),
                    }))
                  }
                  placeholder="Street number, suite or apartment"
                  aria-invalid={Boolean(errors.address)}
                  className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface focus:outline-none ${
                    errors.address ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                  }`}
                />
                {errors.address && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.address}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                  City *
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      city: validateCityName(e.target.value, 'City'),
                    }));
                  }}
                  onBlur={() =>
                    setErrors((prev) => ({ ...prev, city: validateCityName(city, 'City') }))
                  }
                    placeholder="City"
                    aria-invalid={Boolean(errors.city)}
                    className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface focus:outline-none ${
                      errors.city ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                    }`}
                  />
                  {errors.city && (
                    <p className="text-xs text-red-600 dark:text-red-400">{errors.city}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                      6-Digit Postal Code *
                    </label>
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        postalCode.replace(/\D/g, '').length === 6
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {postalCode.replace(/\D/g, '').length}/6 digits
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={postalCode}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setPostalCode(digits);
                      setErrors((prev) => ({
                        ...prev,
                        postalCode: validatePostalCode(digits),
                      }));
                    }}
                    onBlur={() =>
                      setErrors((prev) => ({ ...prev, postalCode: validatePostalCode(postalCode) }))
                    }
                    placeholder="6-digit postal code"
                    aria-invalid={Boolean(errors.postalCode)}
                    className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface tabular-nums focus:outline-none ${
                      errors.postalCode ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                    }`}
                  />
                {errors.postalCode && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.postalCode}</p>
                )}
              </div>
            </div>
          </section>

          {/* Step 2: Delivery Scheduling */}
          <section className="space-y-6">
            <div className="flex items-center gap-4">
              <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-serif text-lg shrink-0">
                2
              </span>
              <h2 className="font-serif text-2xl text-on-surface">Delivery Scheduling</h2>
            </div>

            <div className="bg-surface-container-low p-6 md:p-8 rounded-3xl space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium block">
                    Preferred Delivery Date *
                  </label>
                  <input
                    type="date"
                    min={getMinDateString(2)}
                    value={deliveryDate}
                    onChange={(e) => {
                      setDeliveryDate(e.target.value);
                      setErrors((prev) => ({
                        ...prev,
                        deliveryDate: validateDateMinDays(e.target.value, 2, 'Delivery date'),
                      }));
                    }}
                    onBlur={() =>
                      setErrors((prev) => ({
                        ...prev,
                        deliveryDate: validateDateMinDays(deliveryDate, 2, 'Delivery date'),
                      }))
                    }
                    aria-invalid={Boolean(errors.deliveryDate)}
                    className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface focus:outline-none ${
                      errors.deliveryDate
                        ? 'border-red-500'
                        : 'border-outline-variant/30 focus:border-primary'
                    }`}
                  />
                  {errors.deliveryDate ? (
                    <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                      {errors.deliveryDate}
                    </p>
                  ) : (
                    <p className="text-xs text-secondary italic">
                      Note: All cakes require a 48-hour preparation window.
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <span className="text-xs uppercase tracking-widest text-on-surface-variant font-medium block">
                    Delivery Time Window
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {deliveryWindows.map((win) => {
                      const active = deliveryWindow === win;
                      return (
                        <button
                          key={win}
                          type="button"
                          onClick={() => setDeliveryWindow(win)}
                          className={`py-3 px-3 rounded-xl border-2 text-xs md:text-sm font-medium transition-all cursor-pointer ${
                            active
                              ? 'border-primary bg-primary-container/25 text-primary font-semibold'
                              : 'border-transparent bg-surface-container-lowest text-on-surface-variant hover:border-outline-variant'
                          }`}
                        >
                          {win}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label
                    htmlFor="delivery-venue"
                    className="text-xs uppercase tracking-widest text-on-surface-variant font-medium block"
                  >
                    Delivery Venue Type
                  </label>
                  <select
                    id="delivery-venue"
                    value={deliveryVenue}
                    onChange={(e) => setDeliveryVenue(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-outline-variant/30 focus:border-primary focus:outline-none p-3.5 rounded-xl text-sm text-on-surface"
                  >
                    {deliveryVenues.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium block">
                      Special Handling Instructions
                    </label>
                    <span className="text-[11px] text-on-surface-variant tabular-nums">
                      {instructions.length}/300
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Gate access codes or concierge bell instructions..."
                    className="w-full bg-surface-container-lowest border border-outline-variant/30 focus:border-primary focus:outline-none p-3.5 rounded-xl text-sm text-on-surface placeholder:text-outline resize-none"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Step 3: Payment Method (Demo Card, Apple Pay, Cash on Delivery) */}
          <section className="space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4">
                <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-serif text-lg shrink-0">
                  3
                </span>
                <div>
                  <h2 className="font-serif text-2xl text-on-surface">Payment Method</h2>
                  <p className="text-xs text-on-surface-variant">
                    Demo payment authorization — status is saved with your order.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('card');
                  setErrors((prev) => ({ ...prev, codConfirmed: null }));
                }}
                className={`w-full flex items-center p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'border-primary bg-surface-container-lowest editorial-shadow'
                    : 'border-transparent bg-surface-container-lowest/60 hover:border-outline-variant/40'
                }`}
              >
                <div className="w-5 h-5 rounded-full border-2 border-primary mr-4 flex items-center justify-center shrink-0">
                  {paymentMethod === 'card' && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-sm text-on-surface">Credit or Debit Card</p>
                  <p className="text-xs text-on-surface-variant">Secure encrypted checkout</p>
                </div>
                <CreditCard className="w-5 h-5 text-on-surface-variant" />
              </button>

              {paymentMethod === 'card' && (
                <div className="p-6 rounded-2xl bg-surface-container-low space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-on-surface-variant font-medium">
                      Simulated card authorization (status saved with order)
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                      Card Number
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={23}
                        value={cardNumber}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '').slice(0, 19);
                          const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
                          setCardNumber(formatted);
                          setErrors((prev) => ({
                            ...prev,
                            cardNumber: validateCardNumber(formatted),
                          }));
                        }}
                        onBlur={() =>
                          setErrors((prev) => ({
                            ...prev,
                            cardNumber: validateCardNumber(cardNumber),
                          }))
                        }
                        placeholder="0000 0000 0000 0000"
                        aria-invalid={Boolean(errors.cardNumber)}
                        className={`w-full bg-surface-container-lowest border p-3.5 pr-10 rounded-xl text-sm text-on-surface tabular-nums focus:outline-none ${
                          errors.cardNumber
                            ? 'border-red-500'
                            : 'border-outline-variant/30 focus:border-primary'
                        }`}
                      />
                      <Lock className="w-4 h-4 text-outline absolute right-3.5 top-1/2 -translate-y-1/2" />
                    </div>
                    {errors.cardNumber && (
                      <p className="text-xs text-red-600 dark:text-red-400">{errors.cardNumber}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                        Expiry Date
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={7}
                        value={expiry}
                        onChange={(e) => {
                          const formatted = formatCardExpiryInput(e.target.value);
                          setExpiry(formatted);
                          setErrors((prev) => ({
                            ...prev,
                            expiry: validateCardExpiry(formatted),
                          }));
                        }}
                        onBlur={() =>
                          setErrors((prev) => ({
                            ...prev,
                            expiry: validateCardExpiry(expiry),
                          }))
                        }
                        placeholder="MM / YY"
                        aria-invalid={Boolean(errors.expiry)}
                        className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface tabular-nums focus:outline-none ${
                          errors.expiry
                            ? 'border-red-500'
                            : 'border-outline-variant/30 focus:border-primary'
                        }`}
                      />
                      {errors.expiry && (
                        <p className="text-xs text-red-600 dark:text-red-400">{errors.expiry}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                        CVC
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={cvc}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                          setCvc(digits);
                          setErrors((prev) => ({
                            ...prev,
                            cvc: validateCardCvc(digits),
                          }));
                        }}
                        onBlur={() =>
                          setErrors((prev) => ({
                            ...prev,
                            cvc: validateCardCvc(cvc),
                          }))
                        }
                        placeholder="123"
                        aria-invalid={Boolean(errors.cvc)}
                        className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface tabular-nums focus:outline-none ${
                          errors.cvc
                            ? 'border-red-500'
                            : 'border-outline-variant/30 focus:border-primary'
                        }`}
                      />
                      {errors.cvc && (
                        <p className="text-xs text-red-600 dark:text-red-400">{errors.cvc}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('apple_pay');
                  setErrors((prev) => ({
                    ...prev,
                    cardNumber: null,
                    expiry: null,
                    cvc: null,
                    codConfirmed: null,
                  }));
                }}
                className={`w-full flex items-center p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  paymentMethod === 'apple_pay'
                    ? 'border-primary bg-surface-container-lowest editorial-shadow'
                    : 'border-transparent bg-surface-container-lowest/60 hover:border-outline-variant/40'
                }`}
              >
                <div className="w-5 h-5 rounded-full border-2 border-primary mr-4 flex items-center justify-center shrink-0">
                  {paymentMethod === 'apple_pay' && (
                    <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-sm text-on-surface">Apple Pay</p>
                  <p className="text-xs text-on-surface-variant">One-tap biometric authorization</p>
                </div>
                <Smartphone className="w-5 h-5 text-on-surface-variant" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('cod');
                  setErrors((prev) => ({ ...prev, cardNumber: null, expiry: null, cvc: null }));
                }}
                className={`w-full flex items-center p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  paymentMethod === 'cod'
                    ? 'border-primary bg-surface-container-lowest editorial-shadow'
                    : 'border-transparent bg-surface-container-lowest/60 hover:border-outline-variant/40'
                }`}
              >
                <div className="w-5 h-5 rounded-full border-2 border-primary mr-4 flex items-center justify-center shrink-0">
                  {paymentMethod === 'cod' && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-sm text-on-surface">Cash on Delivery</p>
                  <p className="text-xs text-on-surface-variant">
                    Pay with cash upon arrival of your artisanal treats.
                  </p>
                </div>
                <Banknote className="w-5 h-5 text-on-surface-variant" />
              </button>

              {paymentMethod === 'cod' && (
                <div className="p-5 rounded-2xl bg-surface-container-low space-y-3">
                  <p className="text-sm text-on-surface-variant leading-relaxed italic">
                    Please ensure someone is available at the delivery address to receive the order
                    and provide payment. Exact change is appreciated.
                  </p>
                  <label className="flex items-start gap-2.5 text-xs text-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={codConfirmed}
                      onChange={(e) => {
                        setCodConfirmed(e.target.checked);
                        setErrors((prev) => ({ ...prev, codConfirmed: null }));
                      }}
                      className="mt-0.5 rounded accent-primary"
                    />
                    <span>I confirm cash payment will be ready upon arrival.</span>
                  </label>
                  {errors.codConfirmed && (
                    <p className="text-xs text-red-600 dark:text-red-400">{errors.codConfirmed}</p>
                  )}
                </div>
              )}
            </div>
          </section>

          {submitError && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-sm text-red-700 dark:text-red-300 font-medium"
            >
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={cartItems.length === 0 || isAuthorizingPayment || placingOrder}
            className="w-full bg-primary text-on-primary py-5 rounded-2xl font-bold text-base shadow-xl hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 tabular-nums inline-flex items-center justify-center gap-2.5"
          >
            {isAuthorizingPayment ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Authorizing Demo Payment...</span>
              </>
            ) : placingOrder ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Syncing Order to Kitchen...</span>
              </>
            ) : (
              <span>Confirm Order &amp; Pay ${total.toFixed(2)}</span>
            )}
          </button>
        </div>

        {/* Right Column: Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-28 space-y-6">
            <div className="bg-surface-container-lowest p-7 md:p-9 rounded-[2rem] card-shadow">
              <h2 className="font-serif text-2xl text-on-surface mb-6">Order Summary</h2>

              {cartItems.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-on-surface-variant mb-4">Your bag is currently empty.</p>
                  <Link
                    to="/shop"
                    className="inline-block px-5 py-2.5 bg-secondary-container text-on-secondary-container rounded-xl text-xs font-bold uppercase tracking-widest"
                  >
                    Browse Collection
                  </Link>
                </div>
              ) : (
                <div className="space-y-6 mb-8">
                  {cartItems.map((item) => {
                    const matchedProduct = products.find((p) => p.id === item.productId);
                    const stockInfo = getRemainingStockForProduct(cartItems, matchedProduct);
                    const canIncrease = stockInfo.remaining === null || stockInfo.remaining > 0;

                    return (
                      <div key={item.cartItemId} className="flex gap-4 items-center">
                        <div className="w-20 h-20 shrink-0 overflow-hidden rounded-2xl bg-surface-container-low">
                          <ArtisanImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-serif text-base text-on-surface truncate">
                            {item.name}
                          </h3>
                          <p className="text-[11px] text-on-surface-variant uppercase tracking-wider truncate mt-0.5">
                            {item.sizeLabel} · {item.flavour}
                          </p>
                          {stockInfo.stockLimit !== null &&
                            (stockInfo.remaining === 0 || stockInfo.stockLimit <= 5) && (
                              <p className="text-[11px] text-on-surface-variant mt-0.5 tabular-nums">
                                {stockInfo.remaining === 0
                                  ? `Max stock (${stockInfo.stockLimit}) in bag`
                                  : `Only ${stockInfo.remaining} more available`}
                              </p>
                            )}
                          <div className="flex items-center justify-between mt-2">
                            <span className="font-bold text-sm text-primary tabular-nums">
                              ${(item.unitPrice * item.quantity).toFixed(2)}
                            </span>
                            <div className="inline-flex items-center rounded-lg bg-surface-container-low">
                              <button
                                type="button"
                                onClick={() =>
                                  dispatch(updateQuantity({ cartItemId: item.cartItemId, delta: -1 }))
                                }
                                aria-label="Decrease quantity"
                                className="w-7 h-7 flex items-center justify-center text-on-surface cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2 text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={!canIncrease}
                                onClick={() => {
                                  if (!canIncrease) {
                                    dispatch(
                                      showToast({
                                        message: `Only ${stockInfo.stockLimit} unit${stockInfo.stockLimit === 1 ? '' : 's'} of ${item.name} available.`,
                                      })
                                    );
                                    return;
                                  }
                                  dispatch(
                                    updateQuantity({
                                      cartItemId: item.cartItemId,
                                      delta: 1,
                                      maxStock: stockInfo.stockLimit,
                                    })
                                  );
                                }}
                                aria-label="Increase quantity"
                                className="w-7 h-7 flex items-center justify-center text-on-surface cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-3 pt-6 border-t border-outline-variant/25">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-on-surface-variant uppercase tracking-widest text-[11px] font-bold">
                    Subtotal
                  </span>
                  <span className="font-medium tabular-nums">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-on-surface-variant uppercase tracking-widest text-[11px] font-bold">
                    Priority Delivery
                  </span>
                  <span className="font-medium tabular-nums">${deliveryFee.toFixed(2)}</span>
                </div>
                {promoDiscount > 0 && (
                  <div className="flex justify-between items-center text-sm text-primary">
                    <span className="uppercase tracking-widest text-[11px] font-bold">
                      Crumbs Voucher
                    </span>
                    <span className="font-semibold tabular-nums">-${promoDiscount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-3">
                  <span className="font-serif text-2xl text-on-surface">Total</span>
                  <span className="font-serif text-3xl text-primary tabular-nums">
                    ${total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center text-center space-y-2 px-4">
              <div className="flex items-center gap-2 text-secondary">
                <ShieldCheck className="w-4 h-4 text-primary" />
                <span className="text-[11px] uppercase tracking-widest font-bold">
                  Freshness Guarantee
                </span>
              </div>
              <p className="text-xs text-on-surface-variant max-w-xs leading-relaxed">
                Every Sonali Cake is baked to order within 6 hours of your delivery window to ensure
                peak artisanal quality.
              </p>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
