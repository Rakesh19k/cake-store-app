import {
  Check,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  Clock,
  Flower2,
  MapPin,
  MessageSquareHeart,
  PackageCheck,
  Phone,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { ORDER_TIMELINE_STEPS } from '../data/catalog';
import { useAppDispatch, useAppSelector } from '../store';
import { advanceOrderStage } from '../store/accountSlice';
import { addToCart } from '../store/cartSlice';
import { addProductReview } from '../store/catalogSlice';
import { setCartOpen, showToast } from '../store/uiSlice';
import { validateRequiredText } from '../utils/validation';

const RATING_LABELS: Record<number, string> = {
  1: 'Needs refinement',
  2: 'Pleasant',
  3: 'Lovely craft',
  4: 'Truly memorable',
  5: 'Unforgettable',
};

interface FeedbackErrors {
  rating?: string;
  authorName?: string;
  title?: string;
  comment?: string;
}

export function TrackOrderPage() {
  const { orderId } = useParams<{ orderId?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const orders = useAppSelector((s) => s.account.orders);
  const lastPlacedOrderId = useAppSelector((s) => s.account.lastPlacedOrderId);
  const profile = useAppSelector((s) => s.account.profile);
  const reviews = useAppSelector((s) => s.catalog.reviews);
  const products = useAppSelector((s) => s.catalog.products);

  useEffect(() => {
    if (!isAuthenticated) {
      const target = `${location.pathname}${location.hash || ''}`;
      dispatch(
        showToast({
          message: 'Please sign in with your mobile number to track your orders.',
        })
      );
      navigate(`/login?redirect=${encodeURIComponent(target)}`, { replace: true });
    }
  }, [isAuthenticated, location.pathname, location.hash, dispatch, navigate]);

  const resolvedId = orderId || lastPlacedOrderId || orders[0]?.id || '';
  const activeOrder =
    orders.find((o) => o.id.toLowerCase() === resolvedId.replace(/^#/, '').toLowerCase()) ||
    orders[0];

  const [lookupInput, setLookupInput] = useState(activeOrder?.id || '');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [autoProgress, setAutoProgress] = useState(false);

  // Completed-order feedback state
  const [selectedItemIdx, setSelectedItemIdx] = useState(0);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [authorName, setAuthorName] = useState(profile.name);
  const [headline, setHeadline] = useState('');
  const [comment, setComment] = useState('');
  const [feedbackErrors, setFeedbackErrors] = useState<FeedbackErrors>({});

  const isOrderCompleted = Boolean(
    activeOrder && (activeOrder.status === 'Delivered' || activeOrder.trackingStageIndex >= 4)
  );

  useEffect(() => {
    if (activeOrder) {
      setLookupInput(activeOrder.id);
      const firstUnreviewedIdx = activeOrder.items.findIndex(
        (item) => !reviews.some((r) => r.orderId === activeOrder.id && r.productId === item.productId)
      );
      setSelectedItemIdx(firstUnreviewedIdx >= 0 ? firstUnreviewedIdx : 0);
      setRating(0);
      setHoverRating(0);
      setHeadline('');
      setComment('');
      setFeedbackErrors({});
    }
    // Reset form only when switching to a different order
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrder?.id]);

  useEffect(() => {
    if (location.hash === '#order-feedback' && isOrderCompleted) {
      const el = document.getElementById('order-feedback');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash, isOrderCompleted]);

  useEffect(() => {
    if (!autoProgress || !activeOrder || activeOrder.trackingStageIndex >= 4) {
      if (activeOrder && activeOrder.trackingStageIndex >= 4 && autoProgress) {
        setAutoProgress(false);
        dispatch(
          showToast({
            message: `Order #${activeOrder.id} delivered! You can now rate your experience.`,
          })
        );
      }
      return;
    }
    const timer = window.setInterval(() => {
      dispatch(advanceOrderStage(activeOrder.id));
    }, 2200);
    return () => window.clearInterval(timer);
  }, [autoProgress, activeOrder, dispatch]);

  const selectedItem = activeOrder?.items[selectedItemIdx] || activeOrder?.items[0];

  const existingReviewForSelected = useMemo(() => {
    if (!activeOrder || !selectedItem) return undefined;
    return reviews.find(
      (r) => r.orderId === activeOrder.id && r.productId === selectedItem.productId
    );
  }, [reviews, activeOrder, selectedItem]);

  const unreviewedCount = useMemo(() => {
    if (!activeOrder) return 0;
    return activeOrder.items.filter(
      (item) => !reviews.some((r) => r.orderId === activeOrder.id && r.productId === item.productId)
    ).length;
  }, [activeOrder, reviews]);

  const displayedRating = hoverRating || rating;

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    const normalized = lookupInput.trim().replace(/^#/, '').toLowerCase();
    if (!normalized) {
      setLookupError('Please enter an order ID (e.g., ORD-2984).');
      return;
    }
    const match = orders.find((o) => o.id.toLowerCase() === normalized);
    if (!match) {
      setLookupError(`No order found matching #${lookupInput.trim().replace(/^#/, '')}.`);
      return;
    }
    setLookupError(null);
    navigate(`/track-order/${match.id}`);
  };

  const handleReorder = () => {
    if (!activeOrder) return;
    activeOrder.items.forEach((item) => {
      dispatch(
        addToCart({
          productId: item.productId,
          name: item.name,
          subtitle: item.subtitle,
          image: item.image,
          flavour: item.flavour,
          sizeLabel: item.sizeLabel,
          servings: item.servings,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          customMessage: item.customMessage,
        })
      );
    });
    dispatch(setCartOpen(true));
    dispatch(showToast({ message: `Added items from #${activeOrder.id} to your bag.` }));
  };

  const handleSelectOrderItem = (idx: number) => {
    setSelectedItemIdx(idx);
    setRating(0);
    setHoverRating(0);
    setHeadline('');
    setComment('');
    setFeedbackErrors({});
  };

  const handleFeedbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !selectedItem || !isOrderCompleted) return;

    const errs: FeedbackErrors = {};
    if (rating < 1 || rating > 5) {
      errs.rating = 'Please select a star rating from 1 to 5.';
    }
    const nameErr = validateRequiredText(authorName, 'Your name', 2);
    if (nameErr) errs.authorName = nameErr;

    const titleErr = validateRequiredText(headline, 'Review headline', 3);
    if (titleErr) errs.title = titleErr;

    const commentErr = validateRequiredText(comment, 'Feedback & tasting notes', 12);
    if (commentErr) errs.comment = commentErr;

    setFeedbackErrors(errs);
    if (Object.keys(errs).length > 0) return;

    dispatch(
      addProductReview({
        productId: selectedItem.productId,
        orderId: activeOrder.id,
        authorName: authorName.trim(),
        rating,
        title: headline.trim(),
        comment: comment.trim(),
        flavourPurchased: selectedItem.flavour,
        verifiedOrder: true,
      })
    );

    setRating(0);
    setHoverRating(0);
    setHeadline('');
    setComment('');
    setFeedbackErrors({});
    dispatch(
      showToast({
        message: `Thank you! Your ${rating}-star review for ${selectedItem.name} is now live.`,
      })
    );
  };

  const scrollToFeedback = () => {
    const el = document.getElementById('order-feedback');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const stageIcons = [Sparkles, ChefHat, Flower2, Truck, PackageCheck];

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 md:py-14 pb-28 md:pb-16 space-y-10">
      {/* Header + Order Search */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block mb-2">
            Live Studio Fulfillment
          </span>
          <h1 className="font-serif text-4xl md:text-5xl text-on-surface tracking-tight">
            Track Your Order
          </h1>
          <p className="text-sm md:text-base text-on-surface-variant mt-2">
            Follow every stage from slow-baking in our kitchen to chilled arrival at your door.
          </p>
        </div>

        <form onSubmit={handleLookup} noValidate className="w-full md:w-80 space-y-1.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => {
                  setLookupInput(e.target.value);
                  setLookupError(null);
                }}
                placeholder="Order ID (e.g. ORD-2984)"
                aria-label="Order ID"
                className="w-full bg-surface-container-lowest border border-outline-variant/35 rounded-xl py-3 pl-10 pr-3 text-sm text-on-surface uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-3 bg-primary text-on-primary rounded-xl text-xs font-bold uppercase tracking-widest cursor-pointer shrink-0"
            >
              Find
            </button>
          </div>
          {lookupError && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">{lookupError}</p>
          )}
        </form>
      </header>

      {/* Quick Switcher across orders */}
      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
        <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold shrink-0 mr-1">
          Your Orders:
        </span>
        {orders.map((ord) => {
          const isCurrent = activeOrder?.id === ord.id;
          return (
            <button
              key={ord.id}
              type="button"
              onClick={() => navigate(`/track-order/${ord.id}`)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                isCurrent
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              #{ord.id} · {ord.status}
            </button>
          );
        })}
      </div>

      {activeOrder ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Live 5-Stage Progress Tracker + Completed Order Feedback */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-9 card-shadow space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-outline-variant/20">
                <div>
                  <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                    Order #{activeOrder.id}
                  </span>
                  <h2 className="font-serif text-2xl md:text-3xl text-on-surface mt-1">
                    {activeOrder.status}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isOrderCompleted ? (
                    <>
                      <button
                        type="button"
                        onClick={() => dispatch(advanceOrderStage(activeOrder.id))}
                        className="px-4 py-2.5 rounded-xl bg-secondary-container text-on-secondary-container text-xs font-bold uppercase tracking-wider hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                      >
                        Advance Stage
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoProgress(!autoProgress)}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          autoProgress
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{autoProgress ? 'Live Sim On' : 'Auto-Track'}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold uppercase tracking-widest">
                        <Check className="w-3.5 h-3.5" />
                        Completed
                      </span>
                      {unreviewedCount > 0 && (
                        <button
                          type="button"
                          onClick={scrollToFeedback}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-bold uppercase tracking-wider hover:opacity-95 transition-opacity cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <span>Rate Order</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Vertical Artisanal Timeline */}
              <ol className="space-y-6">
                {ORDER_TIMELINE_STEPS.map((step, idx) => {
                  const isCompleted = idx < activeOrder.trackingStageIndex;
                  const isCurrent = idx === activeOrder.trackingStageIndex;
                  const Icon = stageIcons[idx];
                  const timestamp = activeOrder.stageTimestamps[idx];

                  return (
                    <li key={step.stage} className="flex gap-4 relative">
                      {idx < ORDER_TIMELINE_STEPS.length - 1 && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-5 top-11 bottom-[-22px] w-0.5 ${
                            isCompleted ? 'bg-primary' : 'bg-outline-variant/30'
                          }`}
                        />
                      )}

                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isCompleted || isCurrent
                            ? 'bg-primary text-on-primary shadow-md'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                      </div>

                      <div className="flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3
                            className={`font-serif text-lg ${
                              isCurrent || isCompleted
                                ? 'text-on-surface font-semibold'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {step.stage}
                          </h3>
                          {timestamp && (
                            <span className="text-xs font-semibold text-primary tabular-nums">
                              {timestamp}
                            </span>
                          )}
                        </div>
                        <p className="text-xs md:text-sm text-on-surface-variant mt-1 leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {!isOrderCompleted && (
                <p className="text-xs text-on-surface-variant pt-4 border-t border-outline-variant/20 flex items-center gap-2">
                  <Star className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>
                    Star rating and tasting feedback will appear here as soon as your order is
                    delivered.
                  </span>
                </p>
              )}
            </div>

            {/* Completed Order Star-Rating & Review Form */}
            {isOrderCompleted && selectedItem && (
              <section
                id="order-feedback"
                className="bg-surface-container-lowest rounded-3xl p-6 md:p-9 card-shadow border border-primary/20 space-y-6 scroll-mt-24"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-outline-variant/20">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-primary font-bold mb-1.5">
                      <MessageSquareHeart className="w-3.5 h-3.5" />
                      <span>Order Completed · Guest Feedback</span>
                    </span>
                    <h2 className="font-serif text-2xl md:text-3xl text-on-surface">
                      How Was Your Celebration?
                    </h2>
                    <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                      Rate the craftsmanship, flavour balance, and chilled delivery of order #
                      {activeOrder.id}.
                    </p>
                  </div>

                  <span className="text-xs font-semibold text-on-surface-variant tabular-nums">
                    {activeOrder.items.length - unreviewedCount}/{activeOrder.items.length} reviewed
                  </span>
                </div>

                {/* Multi-item switcher when an order contains multiple creations */}
                {activeOrder.items.length > 1 && (
                  <div className="space-y-2">
                    <p className="text-xs uppercase tracking-widest font-semibold text-on-surface-variant">
                      Select Item to Rate
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeOrder.items.map((item, idx) => {
                        const isSelected = idx === selectedItemIdx;
                        const itemReviewed = reviews.some(
                          (r) => r.orderId === activeOrder.id && r.productId === item.productId
                        );
                        return (
                          <button
                            key={item.cartItemId}
                            type="button"
                            onClick={() => handleSelectOrderItem(idx)}
                            className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-primary bg-surface-container-low shadow-sm'
                                : 'border-outline-variant/35 hover:border-primary/60'
                            }`}
                          >
                            <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-surface-container">
                              <ArtisanImage
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-serif text-sm text-on-surface truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-on-surface-variant truncate">
                                {item.flavour}
                              </p>
                            </div>
                            {itemReviewed && (
                              <CheckCircle2
                                className="w-4 h-4 text-primary shrink-0"
                                aria-label="Reviewed"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {existingReviewForSelected ? (
                  <div className="p-5 md:p-6 rounded-2xl bg-surface-container-low space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Feedback Submitted</span>
                      </div>
                      <div
                        className="flex items-center gap-1"
                        aria-label={`Rated ${existingReviewForSelected.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= existingReviewForSelected.rating
                                ? 'fill-primary text-primary'
                                : 'text-outline-variant'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-serif text-xl text-on-surface">
                        {existingReviewForSelected.title}
                      </h3>
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        {existingReviewForSelected.comment}
                      </p>
                      <p className="text-xs text-on-surface-variant pt-1">
                        <span className="font-semibold text-on-surface">
                          {existingReviewForSelected.authorName}
                        </span>
                        {existingReviewForSelected.flavourPurchased && (
                          <> · {existingReviewForSelected.flavourPurchased}</>
                        )}{' '}
                        · {existingReviewForSelected.createdAt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      {(() => {
                        const matchedProduct = products.find(
                          (p) => p.id === selectedItem.productId
                        );
                        if (!matchedProduct) return null;
                        return (
                          <Link
                            to={`/product/${matchedProduct.slug}#reviews`}
                            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-primary hover:underline"
                          >
                            <span>View Review on {matchedProduct.name}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        );
                      })()}

                      {unreviewedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = activeOrder.items.findIndex(
                              (item) =>
                                !reviews.some(
                                  (r) =>
                                    r.orderId === activeOrder.id && r.productId === item.productId
                                )
                            );
                            if (nextIdx >= 0) handleSelectOrderItem(nextIdx);
                          }}
                          className="text-xs font-bold uppercase tracking-widest text-on-surface hover:text-primary cursor-pointer"
                        >
                          Rate Next Item →
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleFeedbackSubmit} noValidate className="space-y-5">
                    {/* Selected Item Summary Strip */}
                    <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-surface-container-low">
                      <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0">
                        <ArtisanImage
                          src={selectedItem.image}
                          alt={selectedItem.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-base text-on-surface truncate">
                          {selectedItem.name}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate">
                          {selectedItem.sizeLabel} · {selectedItem.flavour}
                        </p>
                      </div>
                    </div>

                    {/* Interactive 1-5 Star Selector */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs uppercase tracking-widest font-semibold text-on-surface-variant">
                          Your Star Rating *
                        </span>
                        {displayedRating > 0 && (
                          <span className="text-xs font-semibold text-primary tabular-nums">
                            {displayedRating}/5 · {RATING_LABELS[displayedRating]}
                          </span>
                        )}
                      </div>
                      <div
                        className="flex items-center gap-1"
                        role="radiogroup"
                        aria-label="Star rating"
                        onMouseLeave={() => setHoverRating(0)}
                      >
                        {[1, 2, 3, 4, 5].map((starValue) => {
                          const active = starValue <= displayedRating;
                          return (
                            <button
                              key={starValue}
                              type="button"
                              role="radio"
                              aria-checked={rating === starValue}
                              aria-label={`Rate ${starValue} out of 5 stars`}
                              onMouseEnter={() => setHoverRating(starValue)}
                              onClick={() => {
                                setRating(starValue);
                                setFeedbackErrors((prev) => ({ ...prev, rating: undefined }));
                              }}
                              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-surface-container-low active:scale-95 transition-all cursor-pointer"
                            >
                              <Star
                                className={`w-7 h-7 transition-colors ${
                                  active
                                    ? 'fill-primary text-primary'
                                    : 'text-outline-variant hover:text-primary/60'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                      {feedbackErrors.rating && (
                        <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1">
                          {feedbackErrors.rating}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="order-review-author"
                          className="block text-xs uppercase tracking-widest font-semibold text-on-surface-variant mb-2"
                        >
                          Your Name *
                        </label>
                        <input
                          id="order-review-author"
                          type="text"
                          value={authorName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAuthorName(val);
                            setFeedbackErrors((prev) => ({
                              ...prev,
                              authorName: validateRequiredText(val, 'Your name', 2) || undefined,
                            }));
                          }}
                          aria-invalid={Boolean(feedbackErrors.authorName)}
                          placeholder="e.g., Sonali Sharma"
                          className={`w-full bg-surface-container-low border rounded-xl px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary ${
                            feedbackErrors.authorName
                              ? 'border-red-500'
                              : 'border-outline-variant/40'
                          }`}
                        />
                        {feedbackErrors.authorName && (
                          <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1">
                            {feedbackErrors.authorName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="order-review-title"
                          className="block text-xs uppercase tracking-widest font-semibold text-on-surface-variant mb-2"
                        >
                          Review Headline *
                        </label>
                        <input
                          id="order-review-title"
                          type="text"
                          value={headline}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHeadline(val);
                            setFeedbackErrors((prev) => ({
                              ...prev,
                              title: validateRequiredText(val, 'Review headline', 3) || undefined,
                            }));
                          }}
                          aria-invalid={Boolean(feedbackErrors.title)}
                          placeholder="e.g., Stunning floral finish"
                          maxLength={80}
                          className={`w-full bg-surface-container-low border rounded-xl px-4 py-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary ${
                            feedbackErrors.title ? 'border-red-500' : 'border-outline-variant/40'
                          }`}
                        />
                        {feedbackErrors.title && (
                          <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1">
                            {feedbackErrors.title}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor="order-review-comment"
                          className="block text-xs uppercase tracking-widest font-semibold text-on-surface-variant"
                        >
                          Tasting &amp; Delivery Feedback *
                        </label>
                        <span className="text-[11px] text-on-surface-variant tabular-nums">
                          {comment.length}/400
                        </span>
                      </div>
                      <textarea
                        id="order-review-comment"
                        rows={3}
                        maxLength={400}
                        value={comment}
                        onChange={(e) => {
                          const val = e.target.value;
                          setComment(val);
                          setFeedbackErrors((prev) => ({
                            ...prev,
                            comment:
                              validateRequiredText(val, 'Feedback & tasting notes', 12) ||
                              undefined,
                          }));
                        }}
                        aria-invalid={Boolean(feedbackErrors.comment)}
                        placeholder="Share how the cake tasted, how the floral styling looked, and how delivery went..."
                        className={`w-full bg-surface-container-low border rounded-xl px-4 py-3 text-sm text-on-surface placeholder:text-outline resize-none focus:outline-none focus:border-primary ${
                          feedbackErrors.comment ? 'border-red-500' : 'border-outline-variant/40'
                        }`}
                      />
                      {feedbackErrors.comment && (
                        <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1">
                          {feedbackErrors.comment}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3.5 px-6 bg-primary text-on-primary rounded-xl font-bold text-sm tracking-wide hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer min-h-[46px]"
                    >
                      Submit Rating &amp; Review
                    </button>
                  </form>
                )}
              </section>
            )}

            {/* Delivery & Courier Card */}
            <div className="bg-surface-container-low rounded-3xl p-6 md:p-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-widest">
                  <MapPin className="w-4 h-4" />
                  <span>Delivery Destination</span>
                </div>
                <p className="font-semibold text-sm text-on-surface">{activeOrder.recipientName}</p>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {activeOrder.shippingAddress}
                </p>
                <p className="text-xs text-on-surface-variant inline-flex items-center gap-1.5 pt-1">
                  <Phone className="w-3.5 h-3.5 text-primary" />
                  {activeOrder.customerPhone}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-widest">
                  <Clock className="w-4 h-4" />
                  <span>Scheduled Window</span>
                </div>
                <p className="font-semibold text-sm text-on-surface">{activeOrder.deliveryDate}</p>
                <p className="text-xs text-on-surface-variant">{activeOrder.deliveryWindow}</p>
                {activeOrder.courierName && (
                  <p className="text-xs text-primary font-medium pt-1">
                    Courier: {activeOrder.courierName}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right: Itemized Order Receipt */}
          <aside className="lg:col-span-5 bg-surface-container-lowest rounded-3xl p-6 md:p-8 card-shadow space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-on-surface">Crafted Items</h2>
              <span className="text-xs text-on-surface-variant tabular-nums">
                {activeOrder.date}
              </span>
            </div>

            <div className="space-y-4">
              {activeOrder.items.map((item) => (
                <div key={item.cartItemId} className="flex gap-4 items-center">
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-surface-container-low">
                    <ArtisanImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-serif text-base text-on-surface truncate">{item.name}</h3>
                    <p className="text-xs text-on-surface-variant truncate">
                      {item.sizeLabel} · {item.flavour} × {item.quantity}
                    </p>
                    {item.customMessage && (
                      <p className="text-xs italic text-primary truncate">
                        Plaque: &ldquo;{item.customMessage}&rdquo;
                      </p>
                    )}
                  </div>
                  <span className="font-semibold text-sm text-primary tabular-nums shrink-0">
                    ${(item.unitPrice * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-outline-variant/25 pt-5 space-y-2.5 text-sm">
              <div className="flex justify-between text-on-surface-variant">
                <span>Subtotal</span>
                <span className="tabular-nums">${activeOrder.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>Priority Chilled Delivery</span>
                <span className="tabular-nums">${activeOrder.deliveryFee.toFixed(2)}</span>
              </div>
              {activeOrder.discount > 0 && (
                <div className="flex justify-between text-primary">
                  <span>Crumbs Voucher</span>
                  <span className="tabular-nums">-${activeOrder.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 text-on-surface">
                <span className="font-serif text-xl">Total</span>
                <span className="font-serif text-2xl text-primary tabular-nums">
                  ${activeOrder.total.toFixed(2)}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant pt-1">
                Payment:{' '}
                {activeOrder.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : activeOrder.paymentMethod === 'apple_pay'
                  ? 'Apple Pay'
                  : 'Credit / Debit Card'}
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <button
                type="button"
                onClick={handleReorder}
                className="w-full py-3.5 px-5 bg-primary text-on-primary rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer shadow-md"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reorder These Creations</span>
              </button>
              <Link
                to="/account"
                className="w-full py-3 px-5 bg-surface-container-low text-on-surface rounded-xl font-semibold text-xs uppercase tracking-widest text-center hover:bg-surface-container-high transition-colors"
              >
                Back to Account &amp; Insights
              </Link>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
