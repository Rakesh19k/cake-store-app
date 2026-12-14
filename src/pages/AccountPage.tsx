import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Flower2,
  Gift,
  Heart,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import {
  fetchCustomerOrders,
  redeemCrumbs,
  saveCustomerProfile,
  signOutGoogleUser,
} from '../store/accountSlice';
import { applyPromoDiscount, clearCart } from '../store/cartSlice';
import { showToast } from '../store/uiSlice';
import { OrderStatus } from '../types';
import {
  extractPhoneSubscriberDigits,
  validateCityName,
  validateEmail,
  validateNationalPhone10,
  validatePersonName,
  validatePostalCode,
  validateRequiredText,
} from '../utils/validation';

interface ProfileErrors {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
}

export function AccountPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const profile = useAppSelector((s) => s.account.profile);
  const orders = useAppSelector((s) => s.account.orders);
  const savingProfile = useAppSelector((s) => s.account.savingProfile);
  const loadingOrders = useAppSelector((s) => s.account.loadingOrders);
  const wishlistIds = useAppSelector((s) => s.catalog.wishlistIds);
  const products = useAppSelector((s) => s.catalog.products);
  const reviews = useAppSelector((s) => s.catalog.reviews);
  const cartItems = useAppSelector((s) => s.cart.items);

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(
    extractPhoneSubscriberDigits(profile.phone || '', true).slice(0, 10)
  );
  const [address, setAddress] = useState(profile.address);
  const [city, setCity] = useState(profile.city || '');
  const [postalCode, setPostalCode] = useState((profile.postalCode || '').replace(/\D/g, '').slice(0, 6));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [showRewardsModal, setShowRewardsModal] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email);
    setPhone(extractPhoneSubscriberDigits(profile.phone || '', true).slice(0, 10));
    setAddress(profile.address);
    setCity(profile.city || '');
    setPostalCode((profile.postalCode || '').replace(/\D/g, '').slice(0, 6));
  }, [profile]);

  if (!authReady) {
    return <div className="min-h-[65vh]" aria-hidden="true" />;
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto px-5 py-16 md:py-24 text-center pb-28">
        <div className="bg-surface-container-lowest rounded-[2rem] p-8 md:p-12 card-shadow space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-surface-container-low text-primary mx-auto flex items-center justify-center">
            <Mail className="w-7 h-7" />
          </div>
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block">
            Customer Account
          </span>
          <h1 className="font-serif text-3xl md:text-4xl text-on-surface">
            Sign In with Google
          </h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Sign in with your Google email to manage your personal details, redeem Artisanal
            Circle Crumbs, and inspect live order insights.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              to="/login?redirect=/account"
              className="px-7 py-3.5 bg-primary text-on-primary rounded-xl font-semibold text-sm shadow-lg"
            >
              Continue with Google
            </Link>
            <Link
              to="/shop"
              className="px-7 py-3.5 bg-secondary-container text-on-secondary-container rounded-xl font-semibold text-sm"
            >
              Explore Collection
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
  const filteredOrders = orders.filter(
    (o) => statusFilter === 'All' || o.status === statusFilter
  );
  const visibleOrders = showAllOrders ? filteredOrders : filteredOrders.slice(0, 3);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedPhone = phone.replace(/\D/g, '');
    const cleanedPostal = postalCode.replace(/\D/g, '');
    const nextErrors: ProfileErrors = {
      name: validatePersonName(name, 'Full name', 2),
      email: validateEmail(email),
      phone: validateNationalPhone10(cleanedPhone),
      address: validateRequiredText(address, 'Delivery address', 5),
      city: validateCityName(city, 'City'),
      postalCode: validatePostalCode(cleanedPostal),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      dispatch(showToast({ message: 'Please correct the highlighted profile fields.' }));
      return;
    }

    try {
      await dispatch(
        saveCustomerProfile({
          name: name.trim(),
          email: (profile.email || email).trim(),
          phone: cleanedPhone,
          address: address.trim(),
          city: city.trim(),
          postalCode: cleanedPostal,
        })
      ).unwrap();
      dispatch(showToast({ message: 'Personal details synced with your boutique profile.' }));
    } catch (err) {
      dispatch(
        showToast({
          message: typeof err === 'string' ? err : 'Unable to save profile to database.',
        })
      );
    }
  };

  const handleRefreshOrders = async () => {
    try {
      const list = await dispatch(
        fetchCustomerOrders({ phone: profile.phone || undefined })
      ).unwrap();
      dispatch(showToast({ message: `Synced ${list.length} order${list.length === 1 ? '' : 's'}.` }));
    } catch (err) {
      dispatch(
        showToast({
          message: typeof err === 'string' ? err : 'Unable to refresh order history.',
        })
      );
    }
  };

  const handleExportOrders = () => {
    const csvRows = [
      ['Order ID', 'Creation', 'Date', 'Status', 'Payment Status', 'Total ($)'].join(','),
      ...orders.map((o) =>
        [
          `#${o.id.replace(/^#/, '')}`,
          `"${o.title}"`,
          `"${o.date}"`,
          o.status,
          `"${o.paymentStatus || o.paymentMethod}"`,
          o.total.toFixed(2),
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sonali-cakes-order-history.csv';
    a.click();
    URL.revokeObjectURL(url);
    dispatch(showToast({ message: 'Order history exported as CSV.' }));
  };

  const handleRedeemVoucher = () => {
    if (profile.crumbsBalance < 250) {
      dispatch(showToast({ message: 'You need at least 250 Crumbs to redeem a $15 voucher.' }));
      return;
    }
    dispatch(redeemCrumbs(250));
    dispatch(applyPromoDiscount(15));
    setShowRewardsModal(false);
    dispatch(
      showToast({
        message: 'Redeemed 250 Crumbs for $15 off your bag!',
        actionLabel: cartItems.length > 0 ? 'View Bag' : 'Shop Now',
        actionRoute: cartItems.length > 0 ? '/bag' : '/shop',
      })
    );
  };

  const handleLogout = async () => {
    dispatch(clearCart());
    await dispatch(signOutGoogleUser());
    dispatch(showToast({ message: 'Signed out successfully.' }));
    navigate('/login');
  };

  const totalCraftedCount = Math.max(orders.length, profile.totalOrders ?? 0);
  const firstNameDisplay = profile.name?.trim().split(' ')[0] || 'Member';
  const avatarInitials =
    profile.initials ||
    (profile.name
      ? profile.name
          .trim()
          .split(/\s+/)
          .map((p) => p[0]?.toUpperCase() || '')
          .slice(0, 2)
          .join('')
      : 'SC');

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 pt-10 md:pt-14 pb-28 md:pb-16 space-y-16">
      {/* Profile Header */}
      <header className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8 text-center md:text-left">
          <div className="w-28 h-28 md:w-32 md:h-32 rounded-full overflow-hidden border-4 border-surface-container-highest editorial-shadow shrink-0 bg-primary-container flex items-center justify-center">
            {profile.avatar ? (
              <ArtisanImage
                src={profile.avatar}
                alt={profile.name || 'Member avatar'}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-serif text-3xl md:text-4xl text-on-primary-container font-bold tracking-wider">
                {avatarInitials}
              </span>
            )}
          </div>
          <div>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-on-surface tracking-tight mb-2">
              Welcome back, {firstNameDisplay}
            </h1>
            <p className="text-on-surface-variant italic text-sm md:text-base tabular-nums">
              {profile.tier ? `${profile.tier} · ` : ''}
              {totalCraftedCount} Order{totalCraftedCount === 1 ? '' : 's'} Crafted · Verified{' '}
              {profile.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface-variant hover:text-primary text-xs font-bold uppercase tracking-widest transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Main Grid: Personal Details + Order History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        {/* Left: Personal Details + Loyalty Circle */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-surface-container-low p-7 md:p-8 rounded-2xl editorial-shadow">
            <h2 className="text-2xl font-serif font-bold text-primary mb-6 border-b border-outline-variant/25 pb-4">
              Personal Details
            </h2>
            <form onSubmit={handleSaveProfile} noValidate className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
                  Full Name *
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrors((p) => ({
                      ...p,
                      name: validatePersonName(e.target.value, 'Full name', 2),
                    }));
                  }}
                  onBlur={() =>
                    setErrors((p) => ({ ...p, name: validatePersonName(name, 'Full name', 2) }))
                  }
                  aria-invalid={Boolean(errors.name)}
                  className={`w-full bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none p-3 text-sm text-on-surface ${
                    errors.name ? 'border-red-500' : 'border-outline-variant/25'
                  }`}
                />
                {errors.name && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
                    Google Email Address *
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Verified Account
                  </span>
                </div>
                <input
                  type="email"
                  maxLength={100}
                  value={email}
                  readOnly
                  aria-readonly="true"
                  aria-invalid={Boolean(errors.email)}
                  className="w-full bg-surface-container border border-outline-variant/25 rounded-xl p-3 text-sm text-on-surface-variant cursor-not-allowed focus:outline-none"
                />
                {errors.email && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.email}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
                    10-Digit Mobile Number *
                  </label>
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      phone.replace(/\D/g, '').length === 10
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {phone.replace(/\D/g, '').length}/10 digits
                  </span>
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  placeholder="Enter 10-digit mobile number"
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setPhone(digits);
                    setErrors((p) => ({
                      ...p,
                      phone: validateNationalPhone10(digits),
                    }));
                  }}
                  onBlur={() =>
                    setErrors((p) => ({
                      ...p,
                      phone: validateNationalPhone10(phone),
                    }))
                  }
                  aria-invalid={Boolean(errors.phone)}
                  className={`w-full bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none p-3 text-sm text-on-surface tabular-nums ${
                    errors.phone ? 'border-red-500' : 'border-outline-variant/25'
                  }`}
                />
                {errors.phone && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.phone}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
                  Primary Delivery Address *
                </label>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setErrors((p) => ({
                      ...p,
                      address: validateRequiredText(e.target.value, 'Delivery address', 5),
                    }));
                  }}
                  onBlur={() =>
                    setErrors((p) => ({
                      ...p,
                      address: validateRequiredText(address, 'Delivery address', 5),
                    }))
                  }
                  aria-invalid={Boolean(errors.address)}
                  className={`w-full bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none p-3 text-sm text-on-surface resize-none ${
                    errors.address ? 'border-red-500' : 'border-outline-variant/25'
                  }`}
                />
                {errors.address && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.address}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
                    City *
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      setErrors((p) => ({
                        ...p,
                        city: validateCityName(e.target.value, 'City'),
                      }));
                    }}
                    onBlur={() =>
                      setErrors((p) => ({ ...p, city: validateCityName(city, 'City') }))
                    }
                    aria-invalid={Boolean(errors.city)}
                    className={`w-full bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none p-3 text-sm text-on-surface ${
                      errors.city ? 'border-red-500' : 'border-outline-variant/25'
                    }`}
                  />
                  {errors.city && (
                    <p className="text-xs text-red-600 dark:text-red-400">{errors.city}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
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
                    placeholder="6-digit postal code"
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setPostalCode(digits);
                      setErrors((p) => ({
                        ...p,
                        postalCode: validatePostalCode(digits),
                      }));
                    }}
                    onBlur={() =>
                      setErrors((p) => ({ ...p, postalCode: validatePostalCode(postalCode) }))
                    }
                    aria-invalid={Boolean(errors.postalCode)}
                    className={`w-full bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none p-3 text-sm text-on-surface tabular-nums ${
                      errors.postalCode ? 'border-red-500' : 'border-outline-variant/25'
                    }`}
                  />
                  {errors.postalCode && (
                    <p className="text-xs text-red-600 dark:text-red-400">{errors.postalCode}</p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full bg-primary text-on-primary py-3.5 rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity editorial-shadow cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </button>
            </form>
          </div>

          {/* Artisanal Circle Rewards Card */}
          <div className="bg-primary-container p-7 rounded-2xl relative overflow-hidden group">
            <div className="relative z-10">
              <h3 className="font-serif text-xl text-on-primary-container mb-2">
                The Artisanal Circle
              </h3>
              <p className="text-on-primary-container/85 text-sm mb-4 tabular-nums">
                You have <strong>{profile.crumbsBalance} Crumbs</strong> to redeem on your next
                floral bouquet or confection.
              </p>
              <button
                type="button"
                onClick={() => setShowRewardsModal(true)}
                className="text-xs tracking-widest text-on-primary-container font-bold underline underline-offset-4 cursor-pointer"
              >
                VIEW REWARDS
              </button>
            </div>
            <Flower2 className="w-28 h-28 text-on-primary-container/10 absolute -right-5 -bottom-5 group-hover:scale-110 transition-transform duration-700" />
          </div>
        </section>

        {/* Right: Order History */}
        <section className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap justify-between items-end gap-4">
            <div>
              <h2 className="text-2xl font-serif font-bold text-primary">
                Your Flourished History
              </h2>
              <div className="flex flex-wrap gap-2 mt-3">
                {(['All', 'Processing', 'Out for Delivery', 'Delivered', 'Rejected'] as const).map(
                  (status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        statusFilter === status
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                      }`}
                    >
                      {status}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleRefreshOrders}
                disabled={loadingOrders}
                className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-primary text-xs tracking-widest uppercase font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
              <button
                type="button"
                onClick={handleExportOrders}
                disabled={orders.length === 0}
                className="inline-flex items-center gap-1.5 text-primary hover:underline text-xs tracking-widest uppercase font-semibold cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export All</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {loadingOrders && orders.length === 0 ? (
              <div className="py-14 text-center bg-surface-container-lowest rounded-2xl editorial-shadow space-y-3">
                <Loader2 className="w-7 h-7 text-primary mx-auto animate-spin" />
                <p className="text-sm text-on-surface-variant">Syncing your orders...</p>
              </div>
            ) : visibleOrders.length === 0 ? (
              <div className="py-12 px-6 text-center bg-surface-container-lowest rounded-2xl editorial-shadow space-y-4">
                <ShoppingBag className="w-8 h-8 text-primary mx-auto opacity-80" />
                <div>
                  <h3 className="font-serif text-xl text-on-surface">
                    {orders.length === 0 ? 'No Orders Placed Yet' : 'No Matching Orders'}
                  </h3>
                  <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                    {orders.length === 0
                      ? 'Your handcrafted cakes and floral pairings will appear here once ordered.'
                      : `You have no orders marked "${statusFilter}".`}
                  </p>
                </div>
                {orders.length === 0 ? (
                  <Link
                    to="/shop"
                    className="inline-block px-6 py-2.5 bg-primary text-on-primary rounded-xl text-xs font-bold uppercase tracking-widest"
                  >
                    Browse Collection
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('All')}
                    className="inline-block px-5 py-2 bg-secondary-container text-on-secondary-container rounded-xl text-xs font-bold uppercase tracking-widest cursor-pointer"
                  >
                    Show All Orders
                  </button>
                )}
              </div>
            ) : (
              visibleOrders.map((order) => {
                const cleanOrderId = order.id.replace(/^#/, '');
                return (
                  <div
                    key={cleanOrderId}
                    className="bg-surface-container-lowest p-5 rounded-2xl editorial-shadow flex flex-col sm:flex-row gap-5 items-start sm:items-center"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-surface-container-low">
                      <ArtisanImage
                        src={order.image}
                        alt={order.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 w-full">
                      <div className="flex justify-between items-start gap-3 mb-2">
                        <div className="min-w-0">
                          <span className="text-xs tracking-widest text-on-surface-variant font-medium">
                            #{cleanOrderId}
                          </span>
                          <h3 className="text-lg font-serif font-bold text-on-surface truncate">
                            {order.title}
                          </h3>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase shrink-0 ${
                            order.status === 'Rejected'
                              ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                              : order.status === 'Processing'
                                ? 'bg-tertiary-container text-on-tertiary-container'
                                : 'bg-secondary-container text-on-secondary-container'
                          }`}
                        >
                          {order.trackingLabel || order.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs md:text-sm text-on-surface-variant tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-primary" />
                            {order.date}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-semibold text-on-surface">
                            <CreditCard className="w-3.5 h-3.5 text-primary" />$
                            {order.total.toFixed(2)}
                          </span>
                          {order.paymentStatus && (
                            <span className="text-xs text-primary font-medium">
                              {order.paymentStatus}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-4">
                          {order.status === 'Delivered' && (
                            <Link
                              to={`/track-order/${cleanOrderId}#order-feedback`}
                              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-on-surface hover:text-primary transition-colors"
                            >
                              {order.items.every((item) =>
                                reviews.some(
                                  (r) => r.orderId === order.id && r.productId === item.productId
                                )
                              ) ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                                  <span>Reviewed</span>
                                </>
                              ) : (
                                <>
                                  <Star className="w-3.5 h-3.5 text-primary fill-primary" />
                                  <span>Rate Order</span>
                                </>
                              )}
                            </Link>
                          )}

                          <Link
                            to={`/track-order/${cleanOrderId}`}
                            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary hover:underline"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Track Order</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {filteredOrders.length > 3 && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllOrders(!showAllOrders)}
                className="inline-flex items-center gap-2 text-primary font-medium text-sm hover:underline cursor-pointer"
              >
                <span>{showAllOrders ? 'Show Recent Only' : 'View All History'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Saved Wishlist Quick Strip */}
          {savedProducts.length > 0 && (
            <div className="pt-4">
              <h3 className="font-serif text-lg text-on-surface mb-3 flex items-center gap-2">
                <Heart className="w-4 h-4 text-primary fill-primary" />
                <span>Saved Confections ({savedProducts.length})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedProducts.map((item) => (
                  <Link
                    key={item.id}
                    to={`/product/${item.slug}`}
                    className="flex items-center gap-3 p-3 rounded-2xl bg-surface-container-low hover:bg-surface-container transition-colors"
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0">
                      <ArtisanImage
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-serif text-sm text-on-surface truncate">{item.name}</p>
                      <p className="text-xs text-primary font-semibold tabular-nums">
                        ${item.price.toFixed(2)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Interactive Data Visualization Section */}
      <AnalyticsCharts />

      {/* Rewards Redemption Modal */}
      {showRewardsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Artisanal Circle Rewards"
        >
          <div className="bg-surface text-on-surface rounded-3xl max-w-md w-full p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Gift className="w-5 h-5 text-primary" />
                <h3 className="font-serif text-2xl">The Artisanal Circle</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRewardsModal(false)}
                aria-label="Close rewards modal"
                className="p-2 rounded-full hover:bg-surface-container-low cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-surface-container-low flex items-center justify-between">
              <span className="text-sm text-on-surface-variant">Available Balance</span>
              <span className="font-serif text-2xl text-primary tabular-nums">
                {profile.crumbsBalance} Crumbs
              </span>
            </div>

            <div className="p-5 rounded-2xl border border-outline-variant/30 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-semibold text-on-surface">$15.00 Studio Voucher</h4>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Applies immediately to your active shopping bag at checkout.
                  </p>
                </div>
                <span className="text-xs font-bold text-primary tabular-nums shrink-0">
                  250 Crumbs
                </span>
              </div>
              <button
                type="button"
                onClick={handleRedeemVoucher}
                disabled={profile.crumbsBalance < 250}
                className="w-full py-3 bg-primary text-on-primary rounded-xl font-semibold text-sm hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                Redeem 250 Crumbs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
