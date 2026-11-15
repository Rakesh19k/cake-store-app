import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { placeOrder } from '../store/accountSlice';
import { clearCart, updateQuantity } from '../store/cartSlice';
import { showToast } from '../store/uiSlice';
import {
  validateCardCvc,
  validateCardExpiry,
  validateCardNumber,
  validateDateMinDays,
  validateMobileDigits,
  validatePostalCode,
  validateRequiredText,
} from '../utils/validation';

type PaymentMethod = 'card' | 'apple_pay' | 'cod';
type DeliveryWindow = 'Morning (9am - 12pm)' | 'Afternoon (1pm - 5pm)';

interface CheckoutErrors {
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  deliveryDate?: string | null;
  cardNumber?: string | null;
  expiry?: string | null;
  cvc?: string | null;
  codConfirmed?: string | null;
}

export function CheckoutPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const cartItems = useAppSelector((s) => s.cart.items);
  const promoDiscount = useAppSelector((s) => s.cart.promoDiscount);
  const profile = useAppSelector((s) => s.account.profile);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);

  const nameParts = profile.name.split(' ');
  const [firstName, setFirstName] = useState(nameParts[0] || 'Isabella');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || 'Rossi');
  const [phone, setPhone] = useState(profile.phone || '+1 9876543210');
  const [address, setAddress] = useState(profile.address || '123 Artisan Way, Suite 400');
  const [city, setCity] = useState(profile.city || 'New York');
  const [postalCode, setPostalCode] = useState(profile.postalCode || '10001');

  const defaultDate = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
  const [deliveryDate, setDeliveryDate] = useState(defaultDate);
  const [deliveryWindow, setDeliveryWindow] = useState<DeliveryWindow>('Morning (9am - 12pm)');
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');

  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [codConfirmed, setCodConfirmed] = useState(true);

  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [confirmedTotal, setConfirmedTotal] = useState<number>(0);

  useEffect(() => {
    if (confirmedOrderId) return;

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
          message: 'Please sign in with your mobile number to proceed to checkout.',
        })
      );
      navigate('/login?redirect=/bag', { replace: true });
    }
  }, [cartItems.length, isAuthenticated, confirmedOrderId, dispatch, navigate]);

  const subtotal = cartItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const deliveryFee = cartItems.length > 0 ? 12 : 0;
  const total = Math.max(0, subtotal + deliveryFee - promoDiscount);

  if (!confirmedOrderId && (cartItems.length === 0 || !isAuthenticated)) {
    return null;
  }

  const validateAll = (): CheckoutErrors => {
    const next: CheckoutErrors = {
      firstName: validateRequiredText(firstName, 'First name', 2),
      lastName: validateRequiredText(lastName, 'Last name', 2),
      phone: validateMobileDigits(phone),
      address: validateRequiredText(address, 'Street address', 5),
      city: validateRequiredText(city, 'City', 2),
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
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

    const orderNum = `ORD-${Math.floor(3000 + Math.random() * 6999)}`;
    const primaryItem = cartItems[0];
    const nowLabel = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const deliveryDateFormatted = new Date(`${deliveryDate}T00:00:00`).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const placedTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    dispatch(
      placeOrder({
        id: orderNum,
        title:
          cartItems.length > 1
            ? `${primaryItem.name} + ${cartItems.length - 1} more`
            : primaryItem.name,
        date: nowLabel,
        deliveryDate: deliveryDateFormatted,
        subtotal,
        deliveryFee,
        discount: promoDiscount,
        total,
        status: 'Processing',
        trackingStageIndex: 1,
        image: primaryItem.image,
        itemsCount: cartItems.reduce((sum, i) => sum + i.quantity, 0),
        items: cartItems,
        paymentMethod,
        deliveryWindow,
        shippingAddress: `${address.trim()}, ${city.trim()} ${postalCode.trim()}`,
        recipientName: `${firstName.trim()} ${lastName.trim()}`,
        customerPhone: phone.trim(),
        specialInstructions: instructions.trim() || undefined,
        courierName: 'Assigned upon Floral QC completion',
        stageTimestamps: [placedTime, placedTime, '', '', ''],
      })
    );
    setConfirmedOrderId(orderNum);
    setConfirmedTotal(total);
    dispatch(clearCart());
    dispatch(showToast({ message: `Order #${orderNum} is now processing!` }));
  };

  if (confirmedOrderId) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16 md:py-24 text-center pb-28">
        <div className="bg-surface-container-lowest rounded-[2.5rem] p-8 md:p-14 card-shadow space-y-6">
          <div className="w-16 h-16 rounded-full bg-secondary-container text-primary mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <p className="text-xs uppercase tracking-[0.25em] text-primary font-bold">
            Order #{confirmedOrderId} · Processing
          </p>
          <h1 className="font-serif text-3xl md:text-4xl text-on-surface">
            Your Celebration is Being Crafted
          </h1>
          <p className="text-on-surface-variant text-sm md:text-base leading-relaxed">
            Thank you, {firstName}. Our sensory kitchen has started preparing your order for{' '}
            <strong className="text-on-surface">{deliveryWindow}</strong> on{' '}
            <strong className="text-on-surface">{deliveryDate}</strong>.
          </p>
          <div className="bg-surface-container-low rounded-2xl p-5 flex justify-between items-center text-sm">
            <span className="text-on-surface-variant">
              {paymentMethod === 'cod'
                ? 'Amount Due on Delivery'
                : paymentMethod === 'apple_pay'
                ? 'Paid via Apple Pay'
                : 'Paid via Card'}
            </span>
            <span className="font-serif text-2xl text-primary tabular-nums">
              ${confirmedTotal.toFixed(2)}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-4 justify-center">
            <button
              type="button"
              onClick={() => navigate(`/track-order/${confirmedOrderId}`)}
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
            <Smartphone className="w-4 h-4" />
            <span>Sign In with Mobile OTP</span>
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
                  First Name
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      firstName: validateRequiredText(e.target.value, 'First name', 2),
                    }));
                  }}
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
                  Last Name
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      lastName: validateRequiredText(e.target.value, 'Last name', 2),
                    }));
                  }}
                  aria-invalid={Boolean(errors.lastName)}
                  className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface focus:outline-none ${
                    errors.lastName ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                  }`}
                />
                {errors.lastName && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.lastName}</p>
                )}
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                  Contact Mobile Number (for live delivery SMS)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setErrors((prev) => ({ ...prev, phone: validateMobileDigits(e.target.value) }));
                  }}
                  aria-invalid={Boolean(errors.phone)}
                  className={`w-full bg-surface-container-lowest border p-3.5 rounded-xl text-sm text-on-surface tabular-nums focus:outline-none ${
                    errors.phone ? 'border-red-500' : 'border-outline-variant/30 focus:border-primary'
                  }`}
                />
                {errors.phone && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.phone}</p>
                )}
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      address: validateRequiredText(e.target.value, 'Street address', 5),
                    }));
                  }}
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
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      city: validateRequiredText(e.target.value, 'City', 2),
                    }));
                  }}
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
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                  Postal Code
                </label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => {
                    setPostalCode(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      postalCode: validatePostalCode(e.target.value),
                    }));
                  }}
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
                    Preferred Delivery Date
                  </label>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => {
                      setDeliveryDate(e.target.value);
                      setErrors((prev) => ({
                        ...prev,
                        deliveryDate: validateDateMinDays(e.target.value, 2, 'Delivery date'),
                      }));
                    }}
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
                    {(['Morning (9am - 12pm)', 'Afternoon (1pm - 5pm)'] as DeliveryWindow[]).map(
                      (win) => {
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
                      }
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium block">
                  Special Handling Instructions
                </label>
                <textarea
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Gate access codes or specific door instructions..."
                  className="w-full bg-surface-container-lowest border border-outline-variant/30 focus:border-primary focus:outline-none p-4 rounded-xl text-sm text-on-surface placeholder:text-outline resize-none"
                />
              </div>
            </div>
          </section>

          {/* Step 3: Payment Method (Card, Apple Pay, Cash on Delivery) */}
          <section className="space-y-6">
            <div className="flex items-center gap-4">
              <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-serif text-lg shrink-0">
                3
              </span>
              <h2 className="font-serif text-2xl text-on-surface">Payment Method</h2>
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
                  <div className="space-y-1.5">
                    <label className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                      Card Number
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={cardNumber}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
                          const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
                          setCardNumber(formatted);
                          setErrors((prev) => ({
                            ...prev,
                            cardNumber: validateCardNumber(formatted),
                          }));
                        }}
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
                        value={expiry}
                        onChange={(e) => {
                          setExpiry(e.target.value);
                          setErrors((prev) => ({
                            ...prev,
                            expiry: validateCardExpiry(e.target.value),
                          }));
                        }}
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
                          setCvc(e.target.value);
                          setErrors((prev) => ({
                            ...prev,
                            cvc: validateCardCvc(e.target.value),
                          }));
                        }}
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

          <button
            type="submit"
            disabled={cartItems.length === 0}
            className="w-full bg-primary text-on-primary py-5 rounded-2xl font-bold text-base shadow-xl hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 tabular-nums"
          >
            Confirm Order &amp; Pay ${total.toFixed(2)}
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
                  {cartItems.map((item) => (
                    <div key={item.cartItemId} className="flex gap-4 items-center">
                      <div className="w-20 h-20 shrink-0 overflow-hidden rounded-2xl bg-surface-container-low">
                        <ArtisanImage
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-serif text-base text-on-surface truncate">{item.name}</h3>
                        <p className="text-[11px] text-on-surface-variant uppercase tracking-wider truncate mt-0.5">
                          {item.sizeLabel} · {item.flavour}
                        </p>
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
                              onClick={() =>
                                dispatch(updateQuantity({ cartItemId: item.cartItemId, delta: 1 }))
                              }
                              aria-label="Increase quantity"
                              className="w-7 h-7 flex items-center justify-center text-on-surface cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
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
