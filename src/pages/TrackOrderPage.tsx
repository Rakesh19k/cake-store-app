import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronRight,
  Clock,
  Flower2,
  Loader2,
  MapPin,
  MessageSquareHeart,
  PackageCheck,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchCustomerOrders, refreshSingleOrder } from '../store/accountSlice';
import { addToCart } from '../store/cartSlice';
import { submitProductReview } from '../store/catalogSlice';
import { setCartOpen, showToast } from '../store/uiSlice';
import { getProductQtyInCart, getProductStockLimit } from '../utils/stock';
import { validateOrderLookupId, validatePersonName, validateRequiredText } from '../utils/validation';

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

  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const orders = useAppSelector((s) => s.account.orders);
  const loadingOrders = useAppSelector((s) => s.account.loadingOrders);
  const ordersError = useAppSelector((s) => s.account.ordersError);
  const lastPlacedOrderId = useAppSelector((s) => s.account.lastPlacedOrderId);
  const profile = useAppSelector((s) => s.account.profile);
  const config = useAppSelector((s) => s.account.config);
  const reviews = useAppSelector((s) => s.catalog.reviews);
  const products = useAppSelector((s) => s.catalog.products);
  const cartItems = useAppSelector((s) => s.cart.items);

  useEffect(() => {
    if (!authReady) return;
    if (!isAuthenticated) {
      const target = `${location.pathname}${location.hash || ''}`;
      dispatch(
        showToast({
          message: 'Please sign in with Google to track your orders.',
        })
      );
      navigate(`/login?redirect=${encodeURIComponent(target)}`, { replace: true });
    }
  }, [authReady, isAuthenticated, location.pathname, location.hash, dispatch, navigate]);

  const normalizedRouteId = orderId ? orderId.replace(/^#/, '').toLowerCase() : '';
  const resolvedId = normalizedRouteId || lastPlacedOrderId?.replace(/^#/, '') || orders[0]?.id || '';
  const activeOrder =
    orders.find((o) => o.id.replace(/^#/, '').toLowerCase() === resolvedId.toLowerCase()) ||
    orders[0];

  const [lookupInput, setLookupInput] = useState(activeOrder?.id || '');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [liveAutoSync, setLiveAutoSync] = useState(false);

  // Completed-order feedback state
  const [selectedItemIdx, setSelectedItemIdx] = useState(0);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [authorName, setAuthorName] = useState(profile.name);
  const [headline, setHeadline] = useState('');
  const [comment, setComment] = useState('');
  const [feedbackErrors, setFeedbackErrors] = useState<FeedbackErrors>({});

  const isOrderCompleted = Boolean(
    activeOrder &&
      (activeOrder.status === 'Delivered' ||
        activeOrder.rawStatus === 'completed' ||
        activeOrder.trackingStageIndex >= 4)
  );
  const isOrderRejected = Boolean(
    activeOrder && (activeOrder.status === 'Rejected' || activeOrder.rawStatus === 'rejected')
  );

  // Initial sync of active order status when viewing page or switching order
  useEffect(() => {
    if (!isAuthenticated) return;
    if (orderId) {
      dispatch(refreshSingleOrder(orderId));
    } else if (orders.length === 0) {
      dispatch(fetchCustomerOrders({ phone: profile.phone || undefined }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, orderId]);

  useEffect(() => {
    if (activeOrder) {
      setLookupInput(activeOrder.id.replace(/^#/, ''));
      const firstUnreviewedIdx = activeOrder.items.findIndex(
        (item) =>
          !reviews.some((r) => r.orderId === activeOrder.id && r.productId === item.productId)
      );
      setSelectedItemIdx(firstUnreviewedIdx >= 0 ? firstUnreviewedIdx : 0);
      setRating(0);
      setHoverRating(0);
      setHeadline('');
      setComment('');
      setFeedbackErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrder?.id]);

  useEffect(() => {
    setAuthorName(profile.name);
  }, [profile.name]);

  useEffect(() => {
    if (location.hash === '#order-feedback' && isOrderCompleted) {
      const el = document.getElementById('order-feedback');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash, isOrderCompleted]);

  const handleRefreshStatus = useCallback(
    async (silent = false) => {
      if (!activeOrder) return;
      if (!silent) setIsRefreshing(true);
      try {
        const updated = await dispatch(refreshSingleOrder(activeOrder.id)).unwrap();
        if (!silent) {
          dispatch(
            showToast({
              message: `Order #${updated.id.replace(/^#/, '')} synced · ${updated.trackingLabel || updated.status}`,
            })
          );
        }
      } catch (err) {
        if (!silent) {
          dispatch(
            showToast({
              message: typeof err === 'string' ? err : 'Unable to refresh live order status.',
            })
          );
        }
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [activeOrder, dispatch]
  );

  // Optional 10-second live sync polling from Admin Panel
  useEffect(() => {
    if (!liveAutoSync || !activeOrder || isOrderCompleted || isOrderRejected) {
      if (liveAutoSync && activeOrder && isOrderCompleted) {
        setLiveAutoSync(false);
        dispatch(
          showToast({
            message: `Order #${activeOrder.id.replace(/^#/, '')} completed! You can now rate your experience.`,
          })
        );
      }
      return;
    }
    const timer = window.setInterval(() => {
      handleRefreshStatus(true);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [liveAutoSync, activeOrder, isOrderCompleted, isOrderRejected, handleRefreshStatus, dispatch]);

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

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const formatErr = validateOrderLookupId(lookupInput);
    if (formatErr) {
      setLookupError(formatErr);
      return;
    }
    const cleaned = lookupInput.trim().replace(/^#/, '');

    const localMatch = orders.find(
      (o) => o.id.replace(/^#/, '').toLowerCase() === cleaned.toLowerCase()
    );
    if (localMatch) {
      setLookupError(null);
      navigate(`/track-order/${localMatch.id.replace(/^#/, '')}`);
      return;
    }

    setIsLookingUp(true);
    setLookupError(null);
    try {
      const fetched = await dispatch(refreshSingleOrder(cleaned)).unwrap();
      navigate(`/track-order/${fetched.id.replace(/^#/, '')}`);
    } catch (err) {
      setLookupError(
        typeof err === 'string' ? err : `No order found matching #${cleaned}.`
      );
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleReorder = () => {
    if (!activeOrder) return;
    const addedCountMap = new Map<string, number>();
    let addedTotal = 0;
    let limitedCount = 0;

    activeOrder.items.forEach((item) => {
      const matched = products.find((p) => p.id === item.productId);
      const stockLimit = getProductStockLimit(matched);
      if (stockLimit !== null) {
        const alreadyInBag = getProductQtyInCart(cartItems, item.productId);
        const alreadyQueued = addedCountMap.get(item.productId) || 0;
        const remaining = Math.max(0, stockLimit - alreadyInBag - alreadyQueued);
        const qtyToAdd = Math.min(item.quantity, remaining);
        if (qtyToAdd <= 0) {
          limitedCount += 1;
          return;
        }
        if (qtyToAdd < item.quantity) {
          limitedCount += 1;
        }
        addedCountMap.set(item.productId, alreadyQueued + qtyToAdd);
        addedTotal += qtyToAdd;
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
            quantity: qtyToAdd,
            customMessage: item.customMessage,
            maxStock: stockLimit,
          })
        );
      } else {
        addedTotal += item.quantity;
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
      }
    });

    if (addedTotal === 0) {
      dispatch(
        showToast({
          message: 'Items from this order are currently out of stock or already at max stock in your bag.',
        })
      );
      return;
    }

    dispatch(setCartOpen(true));
    dispatch(
      showToast({
        message:
          limitedCount > 0
            ? `Added available stock from #${activeOrder.id.replace(/^#/, '')} to your bag.`
            : `Added items from #${activeOrder.id.replace(/^#/, '')} to your bag.`,
      })
    );
  };

  const handleSelectOrderItem = (idx: number) => {
    setSelectedItemIdx(idx);
    setRating(0);
    setHoverRating(0);
    setHeadline('');
    setComment('');
    setFeedbackErrors({});
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !selectedItem || !isOrderCompleted) return;

    const errs: FeedbackErrors = {};
    if (rating < 1 || rating > 5) {
      errs.rating = 'Please select a star rating from 1 to 5.';
    }
    const nameErr = validatePersonName(authorName, 'Your name', 2);
    if (nameErr) errs.authorName = nameErr;

    const titleErr = validateRequiredText(headline, 'Review headline', 3);
    if (titleErr) errs.title = titleErr;

    const commentErr = validateRequiredText(comment, 'Feedback & tasting notes', 12);
    if (commentErr) errs.comment = commentErr;

    setFeedbackErrors(errs);
    if (Object.keys(errs).length > 0) {
      dispatch(showToast({ message: 'Please complete the highlighted review fields.' }));
      return;
    }

    try {
      await dispatch(
        submitProductReview({
          productId: selectedItem.productId,
          orderId: activeOrder.id,
          authorName: authorName.trim(),
          rating,
          title: headline.trim(),
          comment: comment.trim(),
          flavourPurchased: selectedItem.flavour,
          verifiedOrder: true,
        })
      ).unwrap();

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
    } catch (err) {
      dispatch(
        showToast({
          message: typeof err === 'string' ? err : 'Unable to save review.',
        })
      );
    }
  };

  const scrollToFeedback = () => {
    const el = document.getElementById('order-feedback');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const stageIcons = [Sparkles, ChefHat, Flower2, Truck, PackageCheck];

  if (!authReady) {
    return <div className="min-h-[65vh]" aria-hidden="true" />;
  }

  if (!isAuthenticated) {
    return null;
  }

  const fallbackSteps = config?.orderTimelineSteps || [];
  const timelineSteps =
    activeOrder?.trackingTimeline && activeOrder.trackingTimeline.length > 0
      ? activeOrder.trackingTimeline.map((step, idx) => ({
          id: step.id || `step-${idx}`,
          title: step.title,
          description: step.description,
          timestamp: step.timestamp,
          completed: isOrderCompleted ? true : Boolean(step.completed),
          active: !isOrderCompleted && !isOrderRejected && Boolean(step.active),
        }))
      : fallbackSteps.map((step, idx) => ({
          id: step.stage,
          title: step.stage,
          description: step.description,
          timestamp: activeOrder?.stageTimestamps[idx] || '',
          completed: activeOrder ? idx < activeOrder.trackingStageIndex : false,
          active: activeOrder ? idx === activeOrder.trackingStageIndex : false,
        }));

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 py-10 md:py-14 pb-28 md:pb-16 space-y-10">
      {/* Header + Order Search */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block mb-2">
            Live Kitchen &amp; Dispatch Feed
          </span>
          <h1 className="font-serif text-4xl md:text-5xl text-on-surface tracking-tight">
            Track Your Order
          </h1>
          <p className="text-sm md:text-base text-on-surface-variant mt-2">
            Real-time order updates synced directly from our boutique kitchen team.
          </p>
        </div>

        <form onSubmit={handleLookup} noValidate className="w-full md:w-80 space-y-1.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={24}
                value={lookupInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setLookupInput(val);
                  setLookupError(val.trim() ? validateOrderLookupId(val) : null);
                }}
                placeholder="Order ID (e.g. SC-9054)"
                aria-label="Order ID"
                aria-invalid={Boolean(lookupError)}
                className={`w-full bg-surface-container-lowest border rounded-xl py-3 pl-10 pr-3 text-sm text-on-surface uppercase tracking-wider focus:outline-none focus:ring-2 ${
                  lookupError
                    ? 'border-red-500 focus:ring-red-400/40'
                    : 'border-outline-variant/35 focus:ring-primary/40'
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={isLookingUp}
              className="px-4 py-3 bg-primary text-on-primary rounded-xl text-xs font-bold uppercase tracking-widest cursor-pointer shrink-0 disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {isLookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>Find</span>
            </button>
          </div>
          {lookupError && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">{lookupError}</p>
          )}
        </form>
      </header>

      {/* Quick Switcher across orders */}
      {orders.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold shrink-0 mr-1">
            Your Orders:
          </span>
          {orders.map((ord) => {
            const cleanOrdId = ord.id.replace(/^#/, '');
            const isCurrent = activeOrder?.id.replace(/^#/, '') === cleanOrdId;
            return (
              <button
                key={cleanOrdId}
                type="button"
                onClick={() => navigate(`/track-order/${cleanOrdId}`)}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                  isCurrent
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                #{cleanOrdId} · {ord.trackingLabel || ord.status}
              </button>
            );
          })}
        </div>
      )}

      {loadingOrders && orders.length === 0 ? (
        <div className="py-20 text-center bg-surface-container-lowest rounded-3xl card-shadow space-y-4">
          <Loader2 className="w-8 h-8 text-primary mx-auto animate-spin" />
          <p className="text-sm text-on-surface-variant">Loading your orders from our kitchen...</p>
        </div>
      ) : !activeOrder ? (
        <div className="py-16 px-6 text-center bg-surface-container-lowest rounded-3xl card-shadow space-y-5">
          <ShoppingBag className="w-10 h-10 text-primary mx-auto opacity-80" />
          <div className="space-y-2">
            <h2 className="font-serif text-2xl text-on-surface">No Active Orders Yet</h2>
            <p className="text-sm text-on-surface-variant max-w-md mx-auto">
              {ordersError
                ? ordersError
                : 'You have not placed an order under your Google email yet, or search a specific order ID above.'}
            </p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-7 py-3.5 bg-primary text-on-primary rounded-xl font-semibold text-sm shadow-lg"
          >
            <span>Explore Signature Confections</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Live Progress Tracker + Completed Order Feedback */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-9 card-shadow space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-outline-variant/20">
                <div>
                  <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                    Order #{activeOrder.id.replace(/^#/, '')}
                  </span>
                  <h2 className="font-serif text-2xl md:text-3xl text-on-surface mt-1">
                    {activeOrder.trackingLabel || activeOrder.status}
                  </h2>
                  {activeOrder.trackingDescription && (
                    <p className="text-xs md:text-sm text-on-surface-variant mt-1">
                      {activeOrder.trackingDescription}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isOrderRejected ? (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 text-xs font-bold uppercase tracking-widest">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Rejected
                    </span>
                  ) : !isOrderCompleted ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRefreshStatus(false)}
                        disabled={isRefreshing}
                        className="px-4 py-2.5 rounded-xl bg-secondary-container text-on-secondary-container text-xs font-bold uppercase tracking-wider hover:bg-primary hover:text-on-primary transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                        />
                        <span>{isRefreshing ? 'Syncing...' : 'Refresh Status'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLiveAutoSync(!liveAutoSync)}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          liveAutoSync
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{liveAutoSync ? 'Live Sync On' : 'Auto-Sync'}</span>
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

              {isOrderRejected && (
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">This order was declined or cancelled by the studio.</p>
                    <p className="text-xs opacity-90 mt-0.5">
                      Please place a new order or adjust your delivery schedule if needed.
                    </p>
                  </div>
                </div>
              )}

              {/* Vertical Artisanal Timeline */}
              <ol className="space-y-6">
                {timelineSteps.map((step, idx) => {
                  const Icon = stageIcons[idx % stageIcons.length];
                  return (
                    <li key={step.id} className="flex gap-4 relative">
                      {idx < timelineSteps.length - 1 && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-5 top-11 bottom-[-22px] w-0.5 ${
                            step.completed ? 'bg-primary' : 'bg-outline-variant/30'
                          }`}
                        />
                      )}

                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          step.completed || step.active
                            ? 'bg-primary text-on-primary shadow-md'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {step.completed ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                      </div>

                      <div className="flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3
                            className={`font-serif text-lg ${
                              step.active || step.completed
                                ? 'text-on-surface font-semibold'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {step.title}
                          </h3>
                          {step.timestamp && (
                            <span className="text-xs font-semibold text-primary tabular-nums">
                              {step.timestamp}
                            </span>
                          )}
                        </div>
                        {step.description && (
                          <p className="text-xs md:text-sm text-on-surface-variant mt-1 leading-relaxed">
                            {step.description}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>

              {!isOrderCompleted && !isOrderRejected && (
                <p className="text-xs text-on-surface-variant pt-4 border-t border-outline-variant/20 flex items-center gap-2">
                  <Star className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>
                    Star rating and tasting feedback will appear here automatically once the kitchen
                    marks your order as completed.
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
                      {activeOrder.id.replace(/^#/, '')}.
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
                          maxLength={60}
                          value={authorName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAuthorName(val);
                            setFeedbackErrors((prev) => ({
                              ...prev,
                              authorName: validatePersonName(val, 'Your name', 2) || undefined,
                            }));
                          }}
                          onBlur={() =>
                            setFeedbackErrors((prev) => ({
                              ...prev,
                              authorName:
                                validatePersonName(authorName, 'Your name', 2) || undefined,
                            }))
                          }
                          aria-invalid={Boolean(feedbackErrors.authorName)}
                          placeholder="Your name"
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
                          onBlur={() =>
                            setFeedbackErrors((prev) => ({
                              ...prev,
                              title:
                                validateRequiredText(headline, 'Review headline', 3) || undefined,
                            }))
                          }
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
                        onBlur={() =>
                          setFeedbackErrors((prev) => ({
                            ...prev,
                            comment:
                              validateRequiredText(comment, 'Feedback & tasting notes', 12) ||
                              undefined,
                          }))
                        }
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
                {activeOrder.deliveryVenue && (
                  <p className="text-xs text-on-surface-variant">
                    Venue: {activeOrder.deliveryVenue}
                  </p>
                )}
                {activeOrder.specialInstructions && (
                  <p className="text-xs text-on-surface-variant italic pt-1">
                    &ldquo;{activeOrder.specialInstructions}&rdquo;
                  </p>
                )}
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
              <div className="pt-2 space-y-1">
                <p className="text-xs text-on-surface-variant">
                  Payment Method:{' '}
                  <span className="font-semibold text-on-surface">
                    {activeOrder.paymentMethod === 'cod'
                      ? 'Cash on Delivery'
                      : activeOrder.paymentMethod === 'apple_pay'
                        ? 'Apple Pay'
                        : 'Credit / Debit Card'}
                  </span>
                </p>
                {activeOrder.paymentStatus && (
                  <p className="text-xs text-on-surface-variant">
                    Payment Status:{' '}
                    <span className="font-semibold text-primary">{activeOrder.paymentStatus}</span>
                  </p>
                )}
              </div>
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
      )}
    </div>
  );
}
