import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  Heart,
  Leaf,
  Minus,
  PackageCheck,
  Plus,
  Sparkles,
  Star,
  Truck,
  Utensils,
  Wand2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { addToCart } from '../store/cartSlice';
import { setActiveCategory, toggleWishlist } from '../store/catalogSlice';
import { setCartOpen, showToast } from '../store/uiSlice';
import { getMinDateString, validateDateMinDays } from '../utils/validation';
import { getRemainingStockForProduct } from '../utils/stock';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const products = useAppSelector((s) => s.catalog.products);
  const loadingProducts = useAppSelector((s) => s.catalog.loading);
  const allReviews = useAppSelector((s) => s.catalog.reviews);
  const wishlistIds = useAppSelector((s) => s.catalog.wishlistIds);
  const cartItems = useAppSelector((s) => s.cart.items);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);

  const product = products.find((p) => p.slug === slug) || products[0];

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedFlavour, setSelectedFlavour] = useState(product?.flavours[0] || 'Signature');
  const [selectedSizeId, setSelectedSizeId] = useState(product?.sizes[0]?.id || 'standard');
  const [selectedQty, setSelectedQty] = useState(1);
  const [customMessage, setCustomMessage] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [pickupDateError, setPickupDateError] = useState<string | null>(null);
  const [showPickupPanel, setShowPickupPanel] = useState(false);
  const [reviewSort, setReviewSort] = useState<'newest' | 'highest'>('newest');

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setSelectedFlavour(product.flavours[0] || 'Signature');
    setSelectedSizeId(product.sizes[0]?.id || 'standard');
    setSelectedQty(1);
    setCustomMessage('');
    setPickupDateError(null);
  }, [product]);

  const productId = product?.id || '';
  const productReviewCount = product?.reviewCount || 0;
  const productRating = product?.rating || 0;

  const productReviews = useMemo(() => {
    if (!productId) return [];
    const filtered = allReviews.filter((r) => r.productId === productId);
    if (reviewSort === 'highest') {
      return [...filtered].sort((a, b) => b.rating - a.rating);
    }
    return filtered;
  }, [allReviews, productId, reviewSort]);

  const starDistribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    productReviews.forEach((r) => {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[clamped] += 1;
    });

    const listedCount = productReviews.length;
    const baselineRemaining = Math.max(0, productReviewCount - listedCount);
    if (baselineRemaining > 0) {
      const fiveShare = productRating >= 4.9 ? 0.88 : productRating >= 4.7 ? 0.78 : 0.68;
      const fourShare = productRating >= 4.9 ? 0.1 : 0.18;
      const fiveCount = Math.round(baselineRemaining * fiveShare);
      const fourCount = Math.round(baselineRemaining * fourShare);
      const threeCount = Math.max(0, baselineRemaining - fiveCount - fourCount);
      counts[5] += fiveCount;
      counts[4] += fourCount;
      counts[3] += threeCount;
    }

    const total = Object.values(counts).reduce((sum, val) => sum + val, 0) || 1;
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      percentage: Math.round((counts[stars] / total) * 100),
    }));
  }, [productReviews, productReviewCount, productRating]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-5 py-20 text-center space-y-5">
        {loadingProducts ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-80 rounded-3xl bg-surface-container-low" />
            <div className="h-8 w-1/2 mx-auto rounded-xl bg-surface-container-low" />
          </div>
        ) : (
          <div className="bg-surface-container-lowest rounded-3xl p-10 card-shadow space-y-4">
            <h1 className="font-serif text-3xl text-on-surface">Confection Not Found</h1>
            <p className="text-sm text-on-surface-variant">
              This creation may have moved or is not currently listed in the live kitchen menu.
            </p>
            <Link
              to="/shop"
              className="inline-block px-6 py-3 bg-primary text-on-primary rounded-xl text-sm font-semibold"
            >
              Return to Collection
            </Link>
          </div>
        )}
      </div>
    );
  }

  const selectedSize = product.sizes.find((s) => s.id === selectedSizeId) || product.sizes[0];
  const resolvedSizeLabel = selectedSize.rawLabel || selectedSize.label;
  const computedPrice = product.price + selectedSize.priceDelta;
  const isWished = wishlistIds.includes(product.id);
  const stockInfo = getRemainingStockForProduct(cartItems, product);
  const isOutOfStock = stockInfo.isOutOfStock;
  const isMaxedInBag = stockInfo.isMaxedInBag;
  const isLowStock =
    !isOutOfStock && (product.stockStatus === 'low_stock' || (stockInfo.stockLimit !== null && stockInfo.stockLimit <= 5));
  const maxAddableQty = stockInfo.remaining === null ? 99 : Math.max(0, stockInfo.remaining);
  const effectiveQty = maxAddableQty > 0 ? Math.min(selectedQty, maxAddableQty) : 0;

  const handleAddToBag = () => {
    if (!isAuthenticated) {
      dispatch(
        showToast({
          message: 'Please sign in with Google to add items to your bag.',
        })
      );
      navigate(`/login?redirect=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    if (isOutOfStock) {
      dispatch(showToast({ message: `${product.name} is currently sold out.` }));
      return;
    }
    if (isMaxedInBag || effectiveQty <= 0) {
      dispatch(
        showToast({
          message: `Only ${stockInfo.stockLimit} unit${stockInfo.stockLimit === 1 ? '' : 's'} available and already in your bag.`,
        })
      );
      return;
    }
    dispatch(
      addToCart({
        productId: product.id,
        name: product.name,
        subtitle: product.subtitle,
        image: product.image,
        flavour: selectedFlavour,
        sizeLabel: resolvedSizeLabel,
        servings: selectedSize.servings,
        unitPrice: computedPrice,
        quantity: effectiveQty,
        customMessage: customMessage.trim() || undefined,
        maxStock: stockInfo.stockLimit,
      })
    );
    setSelectedQty(1);
    dispatch(setCartOpen(true));
    dispatch(showToast({ message: `${effectiveQty} × ${product.name} added to your bag.` }));
  };

  const proceedWithProductCheckout = () => {
    if (!isAuthenticated) {
      dispatch(
        showToast({
          message: 'Please sign in with Google to place an order.',
        })
      );
      navigate(`/login?redirect=${encodeURIComponent(`/product/${product.slug}`)}`);
      return;
    }
    if (isOutOfStock) {
      dispatch(showToast({ message: `${product.name} is currently sold out.` }));
      return;
    }
    if (isMaxedInBag || effectiveQty <= 0) {
      if (stockInfo.inBag > 0) {
        dispatch(
          showToast({
            message: `All ${stockInfo.stockLimit} available unit${stockInfo.stockLimit === 1 ? '' : 's'} already in your bag. Proceeding to checkout.`,
          })
        );
        navigate('/checkout');
        return;
      }
      dispatch(showToast({ message: `${product.name} has no remaining stock.` }));
      return;
    }
    dispatch(
      addToCart({
        productId: product.id,
        name: product.name,
        subtitle: product.subtitle,
        image: product.image,
        flavour: selectedFlavour,
        sizeLabel: resolvedSizeLabel,
        servings: selectedSize.servings,
        unitPrice: computedPrice,
        quantity: effectiveQty,
        customMessage: customMessage.trim() || undefined,
        maxStock: stockInfo.stockLimit,
      })
    );
    navigate('/checkout');
  };

  const handleSchedulePickup = () => {
    if (!showPickupPanel) {
      const defaultPickup = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
      setPickupDate(defaultPickup);
      setShowPickupPanel(true);
      return;
    }
    const err = validateDateMinDays(pickupDate, 2, 'Pickup date');
    setPickupDateError(err);
    if (err) return;

    proceedWithProductCheckout();
  };

  const handleScrollToReviews = () => {
    const section = document.getElementById('reviews');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-8 md:py-16 pb-32 md:pb-16">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 mb-8 md:mb-12 text-on-surface-variant text-xs md:text-sm font-medium tracking-wide overflow-x-auto whitespace-nowrap"
      >
        <Link
          to="/shop"
          onClick={() => dispatch(setActiveCategory('All'))}
          className="hover:text-primary transition-colors"
        >
          Shop
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <Link
          to="/shop"
          onClick={() => dispatch(setActiveCategory(product.category))}
          className="hover:text-primary transition-colors"
        >
          {product.category} Cakes
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <span className="text-on-surface font-semibold truncate">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
        {/* Visual Showcase */}
        <div className="lg:col-span-7 space-y-5">
          <div className="relative rounded-3xl overflow-hidden bg-surface-container-low aspect-[4/4] md:h-[560px] w-full editorial-shadow">
            <ArtisanImage
              src={product.gallery[selectedImageIdx] || product.image}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="grid grid-cols-3 gap-4 md:gap-6">
            {product.gallery.slice(0, 2).map((imgUrl, idx) => (
              <button
                key={imgUrl}
                type="button"
                onClick={() => setSelectedImageIdx(idx)}
                className={`aspect-square rounded-2xl overflow-hidden transition-all cursor-pointer border-2 ${
                  selectedImageIdx === idx
                    ? 'border-primary shadow-md'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
              >
                <ArtisanImage
                  src={imgUrl}
                  alt={`${product.name} detail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() => setSelectedImageIdx(2 % product.gallery.length)}
              className="aspect-square bg-surface-container-low rounded-2xl flex flex-col items-center justify-center text-center p-3 hover:bg-surface-container transition-colors cursor-pointer"
            >
              <Utensils className="w-6 h-6 text-primary mb-2" />
              <span className="text-[11px] uppercase tracking-widest text-primary font-semibold">
                Hand-Crafted Daily
              </span>
            </button>
          </div>
        </div>

        {/* Configuration & Purchase Module */}
        <div className="lg:col-span-5 flex flex-col gap-8">
          <header>
            <span className="inline-block px-3.5 py-1 bg-tertiary-container text-on-tertiary-container rounded-full text-[11px] uppercase tracking-widest font-semibold mb-4">
              {product.kicker}
            </span>
            <h1 className="font-serif text-4xl md:text-5xl text-on-surface mb-4 leading-tight">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-baseline gap-4">
                <span className="text-2xl font-semibold text-primary tabular-nums">
                  ${computedPrice.toFixed(2)}
                </span>
                {product.originalPrice && (
                  <span className="text-on-surface-variant line-through text-base tabular-nums">
                    ${(product.originalPrice + selectedSize.priceDelta).toFixed(2)}
                  </span>
                )}
                {isOutOfStock && (
                  <span className="px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 text-[11px] font-bold uppercase tracking-wider">
                    Sold Out
                  </span>
                )}
                {isLowStock && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold uppercase tracking-wider">
                    {typeof product.stock === 'number' ? `Only ${product.stock} left` : 'Low Stock'}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleScrollToReviews}
                className="inline-flex items-center gap-1.5 text-sm text-on-surface-variant hover:text-primary transition-colors cursor-pointer py-1"
              >
                <Star className="w-4 h-4 fill-primary text-primary" />
                <span className="font-semibold text-on-surface tabular-nums">
                  {product.rating.toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="underline underline-offset-4 tabular-nums">
                  {product.reviewCount} reviews
                </span>
              </button>
            </div>
          </header>

          <p className="text-on-surface-variant leading-relaxed text-sm md:text-base">
            {product.description}
          </p>

          {/* Flavour Profile */}
          <section>
            <h2 className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold mb-4">
              Select Flavour Profile
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {product.flavours.map((flavour) => {
                const active = selectedFlavour === flavour;
                return (
                  <button
                    key={flavour}
                    type="button"
                    onClick={() => setSelectedFlavour(flavour)}
                    className={`px-5 py-2.5 rounded-full border text-sm font-medium transition-all cursor-pointer min-h-[42px] ${
                      active
                        ? 'border-primary bg-primary text-on-primary shadow-sm'
                        : 'border-outline-variant/50 text-on-surface hover:border-primary'
                    }`}
                  >
                    {flavour}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Size Selection */}
          <section>
            <h2 className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold mb-4">
              Choose Size
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {product.sizes.map((size) => {
                const active = selectedSizeId === size.id;
                return (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => setSelectedSizeId(size.id)}
                    className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      active
                        ? 'border-primary bg-surface-container-low shadow-sm'
                        : 'border-outline-variant/40 hover:border-primary/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm text-on-surface">{size.label}</p>
                      {size.priceDelta > 0 && (
                        <span className="text-xs text-primary font-semibold tabular-nums">
                          +${size.priceDelta}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant mt-0.5">{size.servings}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom Plaque Message */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <label
                htmlFor="plaque-message"
                className="block text-xs uppercase tracking-widest text-on-surface-variant font-semibold"
              >
                Custom Message (Optional)
              </label>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {customMessage.length}/60
              </span>
            </div>
            <textarea
              id="plaque-message"
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder="Write a short message for the chocolate plaque..."
              rows={2}
              maxLength={60}
              className="w-full bg-surface-container-lowest border border-outline-variant/40 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-sm text-on-surface placeholder:text-outline resize-none"
            />
          </section>

          {/* Optional Inline Pickup Scheduler with Validation */}
          {showPickupPanel && (
            <div className="p-4 rounded-2xl bg-surface-container-low space-y-2">
              <label
                htmlFor="pickup-date"
                className="block text-xs uppercase tracking-widest font-semibold text-on-surface-variant"
              >
                Preferred Studio Pickup Date (48h min)
              </label>
              <input
                id="pickup-date"
                type="date"
                min={getMinDateString(2)}
                value={pickupDate}
                onChange={(e) => {
                  setPickupDate(e.target.value);
                  setPickupDateError(validateDateMinDays(e.target.value, 2, 'Pickup date'));
                }}
                onBlur={() =>
                  setPickupDateError(validateDateMinDays(pickupDate, 2, 'Pickup date'))
                }
                aria-invalid={Boolean(pickupDateError)}
                className={`w-full bg-surface-container-lowest border rounded-xl px-4 py-2.5 text-sm text-on-surface ${
                  pickupDateError ? 'border-red-500' : 'border-outline-variant/40'
                }`}
              />
              {pickupDateError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {pickupDateError}
                </p>
              )}
            </div>
          )}

          {/* Quantity & Availability Selector */}
          {!isOutOfStock && (
            <section className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-surface-container-low">
              <div>
                <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold block">
                  Quantity
                </span>
                {stockInfo.stockLimit !== null && (
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    {isMaxedInBag
                      ? `All ${stockInfo.stockLimit} available already in bag`
                      : stockInfo.inBag > 0
                        ? `${stockInfo.inBag} in bag · ${stockInfo.remaining} more available`
                        : `${stockInfo.stockLimit} available in stock`}
                  </span>
                )}
              </div>

              <div className="inline-flex items-center rounded-xl bg-surface-container-lowest border border-outline-variant/30">
                <button
                  type="button"
                  disabled={effectiveQty <= 1 || isMaxedInBag}
                  onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 flex items-center justify-center text-on-surface hover:text-primary cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-3.5 text-sm font-semibold tabular-nums">
                  {isMaxedInBag ? 0 : effectiveQty}
                </span>
                <button
                  type="button"
                  disabled={isMaxedInBag || effectiveQty >= maxAddableQty}
                  onClick={() =>
                    setSelectedQty((q) => Math.min(maxAddableQty, q + 1))
                  }
                  aria-label="Increase quantity"
                  className="w-10 h-10 flex items-center justify-center text-on-surface hover:text-primary cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* CTA Actions */}
          <div className="flex flex-col gap-3 pt-2">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={proceedWithProductCheckout}
              className="w-full py-4 px-6 bg-primary text-on-primary rounded-xl font-bold tracking-wide shadow-lg hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer tabular-nums disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isOutOfStock
                ? 'Currently Sold Out'
                : isMaxedInBag
                  ? `Checkout Bag Selection — $${computedPrice.toFixed(2)}`
                  : `Order & Checkout — $${(computedPrice * effectiveQty).toFixed(2)}`}
            </button>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={isOutOfStock || isMaxedInBag}
                onClick={handleAddToBag}
                className="flex-1 py-3.5 px-4 border border-primary text-primary rounded-xl font-semibold text-sm hover:bg-surface-container-low transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {isMaxedInBag ? `Max in Bag (${stockInfo.stockLimit})` : 'Add to Bag'}
              </button>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleSchedulePickup}
                className="flex-1 py-3.5 px-4 bg-secondary-container text-on-secondary-container rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Calendar className="w-4 h-4" />
                <span>{showPickupPanel ? 'Confirm & Checkout' : 'Schedule Pickup'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  dispatch(toggleWishlist(product.id));
                  dispatch(
                    showToast({
                      message: isWished
                        ? `Removed ${product.name} from saved`
                        : `Saved ${product.name} to wishlist`,
                    })
                  );
                }}
                aria-label={isWished ? 'Remove from saved' : 'Save to wishlist'}
                className="w-13 h-13 border border-outline-variant/50 rounded-xl flex items-center justify-center text-primary hover:bg-surface-container-low transition-colors cursor-pointer shrink-0"
              >
                <Heart className={`w-5 h-5 ${isWished ? 'fill-primary' : ''}`} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 pt-6 border-t border-outline-variant/25">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-primary shrink-0" />
              <span className="text-xs font-medium text-on-surface-variant">
                Local Delivery Available
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Leaf className="w-4 h-4 text-primary shrink-0" />
              <span className="text-xs font-medium text-on-surface-variant">
                Organic Ingredients
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* The Artisanal Process */}
      <section className="mt-24">
        <h2 className="font-serif text-3xl md:text-4xl text-center mb-12 italic text-on-surface">
          The Artisanal Process
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-surface-container-high mb-5 flex items-center justify-center text-primary">
              <Utensils className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl text-on-surface mb-2">Slow Baked</h3>
            <p className="text-sm text-on-surface-variant leading-relaxed max-w-xs">
              Our sponges are baked at low temperatures to ensure a moist, melt-in-the-mouth
              texture.
            </p>
          </div>
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-surface-container-high mb-5 flex items-center justify-center text-primary">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl text-on-surface mb-2">Botanical Infusions</h3>
            <p className="text-sm text-on-surface-variant leading-relaxed max-w-xs">
              We distill our own flower syrups in-house using organic petals and aromatics.
            </p>
          </div>
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-surface-container-high mb-5 flex items-center justify-center text-primary">
              <Wand2 className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl text-on-surface mb-2">Hand Finished</h3>
            <p className="text-sm text-on-surface-variant leading-relaxed max-w-xs">
              Every cake is a unique canvas, decorated by hand with seasonal florals and fruits.
            </p>
          </div>
        </div>
      </section>

      {/* Guest Tasting Notes (Read-only display fed by completed order reviews) */}
      <section id="reviews" className="mt-24 pt-16 border-t border-outline-variant/25 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-primary font-semibold">
              Guest Impressions
            </span>
            <h2 className="font-serif text-3xl md:text-4xl text-on-surface mt-2">
              Tasting Notes &amp; Reviews
            </h2>
          </div>
          <p className="text-sm text-on-surface-variant max-w-md">
            Verified ratings and reflections submitted after celebrations are delivered.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Column: Aggregate Rating Summary & Post-Delivery Note */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-6 md:p-7 rounded-3xl bg-surface-container-low space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif text-5xl text-on-surface tabular-nums">
                      {product.rating.toFixed(1)}
                    </span>
                    <span className="text-sm text-on-surface-variant">/ 5.0</span>
                  </div>
                  <div
                    className="flex items-center gap-1 mt-2"
                    aria-label={`Rated ${product.rating} out of 5`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= Math.round(product.rating)
                            ? 'fill-primary text-primary'
                            : 'text-outline-variant'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-on-surface tabular-nums">
                    {product.reviewCount} Reviews
                  </p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Verified celebrations</p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-outline-variant/20">
                {starDistribution.map((row) => (
                  <div key={row.stars} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-medium text-on-surface-variant tabular-nums">
                      {row.stars} ★
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${row.percentage}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-on-surface-variant tabular-nums">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-surface-container-lowest border border-outline-variant/25 space-y-3">
              <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-widest">
                <PackageCheck className="w-4 h-4" />
                <span>Ordered This Creation?</span>
              </div>
              <p className="text-xs md:text-sm text-on-surface-variant leading-relaxed">
                To keep every tasting note authentic, star ratings and reviews open automatically on
                your Order Tracking page as soon as your delivery is marked completed.
              </p>
              <Link
                to={isAuthenticated ? '/track-order' : '/login?redirect=/track-order'}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-primary hover:underline pt-1"
              >
                <span>
                  {isAuthenticated ? 'Go to Order Tracking' : 'Sign In to Track & Rate Orders'}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Right Column: Editorial Reviews Feed */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-outline-variant/25">
              <p className="text-xs uppercase tracking-widest font-semibold text-on-surface-variant tabular-nums">
                Showing {productReviews.length} tasting{' '}
                {productReviews.length === 1 ? 'note' : 'notes'}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReviewSort('newest')}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    reviewSort === 'newest'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Newest
                </button>
                <button
                  type="button"
                  onClick={() => setReviewSort('highest')}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    reviewSort === 'highest'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Highest Rated
                </button>
              </div>
            </div>

            {productReviews.length === 0 ? (
              <div className="py-14 px-6 text-center rounded-3xl bg-surface-container-low">
                <Star className="w-8 h-8 text-primary mx-auto mb-3 opacity-70" />
                <h3 className="font-serif text-xl text-on-surface mb-1">
                  Awaiting first tasting note
                </h3>
                <p className="text-sm text-on-surface-variant max-w-sm mx-auto">
                  Completed deliveries for {product.name} can leave a star rating and review from
                  the Order Tracking page.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/20">
                {productReviews.map((review) => (
                  <article key={review.id} className="py-6 first:pt-2 space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div
                        className="flex items-center gap-1"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= review.rating
                                ? 'fill-primary text-primary'
                                : 'text-outline-variant'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-on-surface-variant tabular-nums">
                        {review.createdAt}
                      </span>
                    </div>

                    <h4 className="font-serif text-xl text-on-surface">{review.title}</h4>
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {review.comment}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-on-surface-variant pt-1">
                      <span className="font-semibold text-on-surface">{review.authorName}</span>
                      {review.flavourPurchased && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{review.flavourPurchased}</span>
                        </>
                      )}
                      {review.verifiedOrder && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-primary font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verified Order
                          </span>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
