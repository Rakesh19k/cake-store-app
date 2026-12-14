import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { removeFromCart, updateQuantity } from '../store/cartSlice';
import { setCartOpen, showToast } from '../store/uiSlice';
import { getRemainingStockForProduct } from '../utils/stock';
import { ArtisanImage } from './ArtisanImage';

export function CartDrawer() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const isOpen = useAppSelector((s) => s.ui.isCartOpen);
  const items = useAppSelector((s) => s.cart.items);
  const products = useAppSelector((s) => s.catalog.products);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);

  if (!isOpen || !isAuthenticated) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleCheckout = () => {
    dispatch(setCartOpen(false));
    if (items.length === 0) {
      dispatch(
        showToast({
          message: 'Your bag is empty. Please select a product before checking out.',
        })
      );
      navigate('/shop');
      return;
    }
    if (!isAuthenticated) {
      dispatch(
        showToast({
          message: 'Please sign in with Google to checkout your bag.',
        })
      );
      navigate('/login?redirect=/bag');
      return;
    }
    navigate('/checkout');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div
        className="fixed inset-0"
        onClick={() => dispatch(setCartOpen(false))}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-surface text-on-surface h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-outline-variant/20">
          <div>
            <h2 className="font-serif text-2xl text-on-surface">Your Selection</h2>
            <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
              {totalCount} {totalCount === 1 ? 'creation' : 'creations'} in bag
            </p>
          </div>
          <button
            type="button"
            onClick={() => dispatch(setCartOpen(false))}
            aria-label="Close bag"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-surface-container-low text-on-surface-variant cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-full bg-surface-container-low flex items-center justify-center text-primary mb-4">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <h3 className="font-serif text-xl text-on-surface mb-2">Your bag is empty</h3>
              <p className="text-sm text-on-surface-variant max-w-xs mb-6">
                Explore our signature floral cakes, miniature bento boxes, and fresh morning bouquets.
              </p>
              <button
                type="button"
                onClick={() => {
                  dispatch(setCartOpen(false));
                  navigate('/shop');
                }}
                className="px-6 py-3 bg-primary text-on-primary rounded-xl text-sm font-semibold cursor-pointer"
              >
                Explore The Collection
              </button>
            </div>
          ) : (
            items.map((item) => {
              const matchedProduct = products.find((p) => p.id === item.productId);
              const stockInfo = getRemainingStockForProduct(items, matchedProduct);
              const canIncrease = stockInfo.remaining === null || stockInfo.remaining > 0;
              return (
                <div
                  key={item.cartItemId}
                  className="flex gap-4 p-4 rounded-2xl bg-surface-container-lowest editorial-shadow"
                >
                  <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-surface-container-low">
                    <ArtisanImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="font-serif text-base text-on-surface truncate">{item.name}</h4>
                      <button
                        type="button"
                        onClick={() => dispatch(removeFromCart(item.cartItemId))}
                        aria-label={`Remove ${item.name}`}
                        className="text-on-surface-variant hover:text-primary p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-0.5 truncate">
                      {item.sizeLabel} · {item.flavour}
                    </p>
                    {item.customMessage && (
                      <p className="text-xs italic text-primary mt-1 truncate">
                        Plaque: &ldquo;{item.customMessage}&rdquo;
                      </p>
                    )}
                    {stockInfo.stockLimit !== null && (
                      <p className="text-[11px] text-on-surface-variant mt-1 tabular-nums">
                        {stockInfo.remaining === 0
                          ? `Max stock (${stockInfo.stockLimit}) in bag`
                          : stockInfo.stockLimit <= 5
                            ? `Only ${stockInfo.remaining} more left (${stockInfo.stockLimit} in stock)`
                            : null}
                      </p>
                    )}
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center rounded-lg bg-surface-container-low">
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(updateQuantity({ cartItemId: item.cartItemId, delta: -1 }))
                          }
                          aria-label="Decrease quantity"
                          className="w-8 h-8 flex items-center justify-center text-on-surface hover:text-primary cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums">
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
                          className="w-8 h-8 flex items-center justify-center text-on-surface hover:text-primary cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-semibold text-sm text-primary tabular-nums">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-outline-variant/20 p-6 bg-surface-container-low space-y-4">
            <div className="flex justify-between items-center text-sm">
              <span className="text-on-surface-variant">Subtotal</span>
              <span className="font-serif text-xl text-on-surface tabular-nums">
                ${subtotal.toFixed(2)}
              </span>
            </div>
            <p className="text-xs text-on-surface-variant">
              48-hour artisanal prep window · Priority chilled delivery calculated at checkout.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleCheckout}
                className="w-full py-4 px-6 bg-primary text-on-primary rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer shadow-lg"
              >
                <span>{isAuthenticated ? 'Proceed to Checkout' : 'Sign In & Checkout'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  dispatch(setCartOpen(false));
                  navigate('/bag');
                }}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-widest text-primary hover:bg-surface-container-high transition-colors cursor-pointer"
              >
                View Full Bag Page
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
