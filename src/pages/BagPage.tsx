import {
  ArrowRight,
  Lock,
  Mail,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { removeFromCart, updateQuantity } from '../store/cartSlice';
import { showToast } from '../store/uiSlice';
import { getRemainingStockForProduct } from '../utils/stock';

export function BagPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const items = useAppSelector((s) => s.cart.items);
  const promoDiscount = useAppSelector((s) => s.cart.promoDiscount);
  const products = useAppSelector((s) => s.catalog.products);
  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const profile = useAppSelector((s) => s.account.profile);

  const config = useAppSelector((s) => s.account.config);

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const configuredFee = config?.deliveryFee ?? 12;
  const deliveryFee = items.length > 0 ? configuredFee : 0;
  const total = Math.max(0, subtotal + deliveryFee - promoDiscount);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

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
            Shopping Bag
          </span>
          <h1 className="font-serif text-3xl md:text-4xl text-on-surface">
            Sign In to Access Your Bag
          </h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Sign in with your Google email to build your selection, save confections, and
            schedule delivery.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              to="/login?redirect=/bag"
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

  const handleProceedToCheckout = () => {
    if (items.length === 0) {
      dispatch(
        showToast({
          message: 'Your bag is empty. Please select a product first.',
        })
      );
      navigate('/shop');
      return;
    }

    for (const item of items) {
      const matchedProduct = products.find((p) => p.id === item.productId);
      const stockInfo = getRemainingStockForProduct(items, matchedProduct);
      if (stockInfo.stockLimit !== null && stockInfo.inBag > stockInfo.stockLimit) {
        dispatch(
          showToast({
            message:
              stockInfo.stockLimit <= 0
                ? `${item.name} is currently out of stock. Please remove it from your bag.`
                : `Only ${stockInfo.stockLimit} unit${stockInfo.stockLimit === 1 ? '' : 's'} of ${item.name} available. Please adjust quantity.`,
          })
        );
        return;
      }
    }

    navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-16 pb-28 md:pb-16">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block mb-2">
            Artisanal Selection
          </span>
          <h1 className="font-serif text-4xl md:text-5xl text-on-surface tracking-tight">
            Your Bag
          </h1>
          <p className="text-sm md:text-base text-on-surface-variant mt-2 tabular-nums">
            {totalCount} {totalCount === 1 ? 'creation' : 'creations'} ready for handcrafted
            preparation.
          </p>
        </div>

        <Link
          to="/shop"
          className="text-xs font-bold uppercase tracking-widest text-primary hover:underline underline-offset-4 w-fit"
        >
          Continue Exploring Collection →
        </Link>
      </header>

      {items.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-[2rem] p-10 md:p-16 text-center card-shadow max-w-2xl mx-auto space-y-5">
          <div className="w-16 h-16 rounded-full bg-surface-container-low flex items-center justify-center text-primary mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h2 className="font-serif text-3xl text-on-surface">Your bag is currently empty</h2>
          <p className="text-sm text-on-surface-variant max-w-md mx-auto leading-relaxed">
            Discover our seasonal floral layer cakes, intimate bento confections, and morning-fresh
            botanical bouquets.
          </p>
          <div className="pt-2">
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-primary text-on-primary rounded-xl font-semibold text-sm shadow-lg hover:opacity-95 transition-opacity"
            >
              <span>Browse The Collection</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Bag Items List */}
          <section className="lg:col-span-7 space-y-4">
            {items.map((item) => {
              const matchedProduct = products.find((p) => p.id === item.productId);
              const detailHref = matchedProduct ? `/product/${matchedProduct.slug}` : '/shop';
              const stockInfo = getRemainingStockForProduct(items, matchedProduct);
              const canIncrease = stockInfo.remaining === null || stockInfo.remaining > 0;
              return (
                <div
                  key={item.cartItemId}
                  className="bg-surface-container-lowest p-5 md:p-6 rounded-3xl card-shadow flex flex-col sm:flex-row gap-5 items-start sm:items-center"
                >
                  <Link
                    to={detailHref}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden shrink-0 bg-surface-container-low block"
                  >
                    <ArtisanImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 w-full space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={detailHref}
                          className="font-serif text-xl text-on-surface hover:text-primary transition-colors block truncate"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs text-on-surface-variant mt-0.5 truncate">
                          {item.sizeLabel} · {item.flavour}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          dispatch(removeFromCart(item.cartItemId));
                          dispatch(showToast({ message: `Removed ${item.name} from bag.` }));
                        }}
                        aria-label={`Remove ${item.name}`}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {item.customMessage && (
                      <p className="text-xs italic text-primary truncate">
                        Plaque: &ldquo;{item.customMessage}&rdquo;
                      </p>
                    )}

                    {stockInfo.stockLimit !== null && (
                      <p className="text-xs text-on-surface-variant tabular-nums">
                        {stockInfo.remaining === 0
                          ? `Maximum available stock (${stockInfo.stockLimit}) selected`
                          : stockInfo.stockLimit <= 5
                            ? `Only ${stockInfo.remaining} more available (${stockInfo.stockLimit} in stock)`
                            : null}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center rounded-xl bg-surface-container-low">
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(updateQuantity({ cartItemId: item.cartItemId, delta: -1 }))
                          }
                          aria-label="Decrease quantity"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-on-surface hover:text-primary cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-sm font-semibold tabular-nums">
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
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-on-surface hover:text-primary cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="font-serif text-xl text-primary tabular-nums">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Bag Summary & Checkout Action */}
          <aside className="lg:col-span-5">
            <div className="sticky top-28 space-y-5">
              <div className="bg-surface-container-lowest p-7 md:p-9 rounded-[2rem] card-shadow space-y-6">
                <h2 className="font-serif text-2xl text-on-surface">Bag Summary</h2>

                {isAuthenticated ? (
                  <div className="p-4 rounded-2xl bg-secondary-container/60 text-on-secondary-container flex items-center gap-3 text-xs">
                    <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                    <span>
                      Signed in as <strong>{profile.name}</strong> ({profile.email}) · Ready for
                      checkout.
                    </span>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-surface-container-low text-on-surface-variant flex items-start gap-3 text-xs">
                    <Mail className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>
                      Sign in with your Google email to confirm delivery details and complete your
                      order.
                    </span>
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-outline-variant/25 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant uppercase tracking-widest text-[11px] font-bold">
                      Subtotal
                    </span>
                    <span className="font-medium tabular-nums">${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant uppercase tracking-widest text-[11px] font-bold">
                      Priority Chilled Delivery
                    </span>
                    <span className="font-medium tabular-nums">${deliveryFee.toFixed(2)}</span>
                  </div>
                  {promoDiscount > 0 && (
                    <div className="flex justify-between items-center text-primary">
                      <span className="uppercase tracking-widest text-[11px] font-bold">
                        Crumbs Voucher
                      </span>
                      <span className="font-semibold tabular-nums">
                        -${promoDiscount.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-3 border-t border-outline-variant/20">
                    <span className="font-serif text-2xl text-on-surface">Estimated Total</span>
                    <span className="font-serif text-3xl text-primary tabular-nums">
                      ${total.toFixed(2)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleProceedToCheckout}
                  className="w-full py-4 px-6 bg-primary text-on-primary rounded-2xl font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-xl hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer min-h-[52px]"
                >
                  {isAuthenticated ? (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Proceed to Checkout</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      <span>Sign In &amp; Checkout</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
