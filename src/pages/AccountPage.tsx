import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Flower2,
  Gift,
  Heart,
  LogOut,
  MapPin,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { logout, redeemCrumbs, updateProfile } from '../store/accountSlice';
import { applyPromoDiscount } from '../store/cartSlice';
import { showToast } from '../store/uiSlice';
import { OrderStatus } from '../types';
import {
  validateEmail,
  validateMobileDigits,
  validateRequiredText,
} from '../utils/validation';

interface ProfileErrors {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}

export function AccountPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const profile = useAppSelector((s) => s.account.profile);
  const orders = useAppSelector((s) => s.account.orders);
  const wishlistIds = useAppSelector((s) => s.catalog.wishlistIds);
  const products = useAppSelector((s) => s.catalog.products);
  const reviews = useAppSelector((s) => s.catalog.reviews);
  const cartItems = useAppSelector((s) => s.cart.items);

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(profile.address);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [showRewardsModal, setShowRewardsModal] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto px-5 py-16 md:py-24 text-center pb-28">
        <div className="bg-surface-container-lowest rounded-[2rem] p-8 md:p-12 card-shadow space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-surface-container-low text-primary mx-auto flex items-center justify-center">
            <Smartphone className="w-7 h-7" />
          </div>
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block">
            Customer Account
          </span>
          <h1 className="font-serif text-3xl md:text-4xl text-on-surface">
            Sign In with Your Mobile Number
          </h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Verify via a quick 6-digit SMS code to manage your personal details, redeem Artisanal
            Circle Crumbs, and inspect live order insights.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              to="/login?redirect=/account"
              className="px-7 py-3.5 bg-primary text-on-primary rounded-xl font-semibold text-sm shadow-lg"
            >
              Sign In via Mobile OTP
            </Link>
            <Link
              to="/track-order"
              className="px-7 py-3.5 bg-secondary-container text-on-secondary-container rounded-xl font-semibold text-sm"
            >
              Track an Order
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

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: ProfileErrors = {
      name: validateRequiredText(name, 'Full name', 2),
      email: validateEmail(email),
      phone: validateMobileDigits(phone),
      address: validateRequiredText(address, 'Delivery address', 8),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      dispatch(showToast({ message: 'Please correct the highlighted profile fields.' }));
      return;
    }

    dispatch(updateProfile({ name: name.trim(), email: email.trim(), phone: phone.trim(), address: address.trim() }));
    dispatch(showToast({ message: 'Personal details saved.' }));
  };

  const handleExportOrders = () => {
    const csvRows = [
      ['Order ID', 'Creation', 'Date', 'Status', 'Total ($)'].join(','),
      ...orders.map((o) =>
        [o.id, `"${o.title}"`, `"${o.date}"`, o.status, o.total.toFixed(2)].join(',')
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

  const handleLogout = () => {
    dispatch(logout());
    dispatch(showToast({ message: 'Signed out successfully.' }));
    navigate('/login');
  };

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 pt-10 md:pt-14 pb-28 md:pb-16 space-y-16">
      {/* Profile Header */}
      <header className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8 text-center md:text-left">
          <div className="w-28 h-28 md:w-32 md:h-32 rounded-full overflow-hidden border-4 border-surface-container-highest editorial-shadow shrink-0 bg-surface-container-low">
            <ArtisanImage
              src={profile.avatar}
              alt={profile.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-on-surface tracking-tight mb-2">
              Welcome back, {profile.name.split(' ')[0]}
            </h1>
            <p className="text-on-surface-variant italic text-sm md:text-base tabular-nums">
              Member since {profile.memberSince} · {orders.length + 9} Orders Crafted · Verified{' '}
              {profile.phone}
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
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrors((p) => ({
                      ...p,
                      name: validateRequiredText(e.target.value, 'Full name', 2),
                    }));
                  }}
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
                <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrors((p) => ({ ...p, email: validateEmail(e.target.value) }));
                  }}
                  aria-invalid={Boolean(errors.email)}
                  className={`w-full bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none p-3 text-sm text-on-surface ${
                    errors.email ? 'border-red-500' : 'border-outline-variant/25'
                  }`}
                />
                {errors.email && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.email}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs tracking-widest text-on-surface-variant uppercase font-medium">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setErrors((p) => ({ ...p, phone: validateMobileDigits(e.target.value) }));
                  }}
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
                  Primary Delivery Address
                </label>
                <textarea
                  rows={3}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setErrors((p) => ({
                      ...p,
                      address: validateRequiredText(e.target.value, 'Delivery address', 8),
                    }));
                  }}
                  aria-invalid={Boolean(errors.address)}
                  className={`w-full bg-surface-container-lowest border rounded-xl focus:ring-2 focus:ring-primary focus:outline-none p-3 text-sm text-on-surface resize-none ${
                    errors.address ? 'border-red-500' : 'border-outline-variant/25'
                  }`}
                />
                {errors.address && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.address}</p>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-primary text-on-primary py-3.5 rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity editorial-shadow cursor-pointer"
              >
                Save Changes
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
                {(['All', 'Processing', 'Out for Delivery', 'Delivered'] as const).map((status) => (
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
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportOrders}
              className="inline-flex items-center gap-1.5 text-primary hover:underline text-xs tracking-widest uppercase font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export All</span>
            </button>
          </div>

          <div className="space-y-4">
            {visibleOrders.map((order) => (
              <div
                key={order.id}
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
                        #{order.id}
                      </span>
                      <h3 className="text-lg font-serif font-bold text-on-surface truncate">
                        {order.title}
                      </h3>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase shrink-0 ${
                        order.status === 'Processing'
                          ? 'bg-tertiary-container text-on-tertiary-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs md:text-sm text-on-surface-variant tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        {order.date}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-on-surface">
                        <CreditCard className="w-3.5 h-3.5 text-primary" />${order.total.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      {order.status === 'Delivered' && (
                        <Link
                          to={`/track-order/${order.id}#order-feedback`}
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
                        to={`/track-order/${order.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary hover:underline"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Track Order</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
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
