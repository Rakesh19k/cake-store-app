import { Heart, Plus, RefreshCw, Search } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { subscribeNewsletterApi } from '../store/accountSlice';
import { addToCart } from '../store/cartSlice';
import {
  CategoryFilter,
  fetchProducts,
  setActiveCategory,
  setSearchQuery,
  toggleWishlist,
} from '../store/catalogSlice';
import { showToast } from '../store/uiSlice';
import { Product } from '../types';
import { getRemainingStockForProduct } from '../utils/stock';
import { validateEmail } from '../utils/validation';

const FILTER_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: 'All', label: 'All Collections' },
  { value: 'Cakes', label: 'Cakes' },
  { value: 'Bouquets', label: 'Bouquets' },
  { value: 'Designer', label: 'Designer' },
  { value: 'Flavour', label: 'Flavour' },
  { value: 'Bento', label: 'Bento' },
  { value: 'Seasonal', label: 'Seasonal' },
];

interface CollectionPageProps {
  initialCategory?: CategoryFilter;
}

export function CollectionPage({ initialCategory }: CollectionPageProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const products = useAppSelector((s) => s.catalog.products);
  const loading = useAppSelector((s) => s.catalog.loading);
  const catalogError = useAppSelector((s) => s.catalog.error);
  const activeCategory = useAppSelector((s) => s.catalog.activeCategory);
  const searchQuery = useAppSelector((s) => s.catalog.searchQuery);
  const wishlistIds = useAppSelector((s) => s.catalog.wishlistIds);
  const cartItems = useAppSelector((s) => s.cart.items);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const newsletterSubscribed = useAppSelector((s) => s.account.newsletterSubscribed);
  const [journalEmail, setJournalEmail] = useState('');
  const [journalError, setJournalError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCategory) {
      dispatch(setActiveCategory(initialCategory));
    }
  }, [initialCategory, dispatch]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch =
        activeCategory === 'All' ||
        p.category === activeCategory ||
        p.tags.includes(activeCategory);
      const searchMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.kicker.toLowerCase().includes(q) ||
        p.flavours.some((f) => f.toLowerCase().includes(q));
      return catMatch && searchMatch;
    });
  }, [products, activeCategory, searchQuery]);

  const showEditorialBento = activeCategory === 'All' && !searchQuery.trim();

  const bentoHero = products.find((p) => p.featuredSlot === 'hero');
  const bentoSide = products.find((p) => p.featuredSlot === 'side');
  const bentoMini1 = products.find((p) => p.featuredSlot === 'bento-1');
  const bentoMini2 = products.find((p) => p.featuredSlot === 'bento-2');
  const bentoBouquetTall = products.find((p) => p.featuredSlot === 'bouquet-tall');
  const bentoRow1 = products.find((p) => p.featuredSlot === 'row-1');
  const bentoRow2 = products.find((p) => p.featuredSlot === 'row-2');

  const handleQuickAdd = (product: Product) => {
    if (!isAuthenticated) {
      dispatch(
        showToast({
          message: 'Please sign in with Google to add items to your bag.',
        })
      );
      navigate('/login?redirect=/shop');
      return;
    }
    const stockInfo = getRemainingStockForProduct(cartItems, product);
    if (stockInfo.isOutOfStock) {
      dispatch(showToast({ message: `${product.name} is currently out of stock.` }));
      return;
    }
    if (stockInfo.isMaxedInBag) {
      dispatch(
        showToast({
          message: `Only ${stockInfo.stockLimit} unit${stockInfo.stockLimit === 1 ? '' : 's'} of ${product.name} available in stock.`,
        })
      );
      return;
    }
    const defaultSize = product.sizes[0];
    dispatch(
      addToCart({
        productId: product.id,
        name: product.name,
        subtitle: product.subtitle,
        image: product.image,
        flavour: product.flavours[0],
        sizeLabel: defaultSize.rawLabel || defaultSize.label,
        servings: defaultSize.servings,
        unitPrice: product.price + defaultSize.priceDelta,
        quantity: 1,
        maxStock: stockInfo.stockLimit,
      })
    );
    dispatch(
      showToast({
        message: `Added ${product.name} to bag`,
        actionLabel: 'View Bag',
        actionRoute: '__bag__',
      })
    );
  };

  const handleJournalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateEmail(journalEmail);
    setJournalError(err);
    if (err) return;
    try {
      await dispatch(subscribeNewsletterApi(journalEmail.trim())).unwrap();
      setJournalEmail('');
      setJournalError(null);
      dispatch(showToast({ message: 'Subscribed to The Artisanal Journal.' }));
    } catch (apiErr) {
      setJournalError(typeof apiErr === 'string' ? apiErr : 'Unable to subscribe right now.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 md:pt-14 pb-24 md:pb-8">
      {/* Header & Search */}
      <header className="mb-8 md:mb-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="font-serif text-4xl md:text-6xl text-on-surface tracking-tight mb-3">
              {activeCategory === 'Bouquets' ? 'Botanical Bouquets' : 'The Collection'}
            </h1>
            <p className="text-on-surface-variant text-sm md:text-lg leading-relaxed">
              Curated flavors and botanical arrangements, hand-crafted for life&apos;s most poetic
              moments.
            </p>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-outline absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => dispatch(setSearchQuery(e.target.value))}
              placeholder="Search our bakery..."
              aria-label="Search our bakery"
              className="w-full bg-surface-container-lowest border border-outline-variant/25 rounded-xl py-3.5 pl-11 pr-4 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40 editorial-shadow"
            />
          </div>
        </div>
      </header>

      {catalogError && (
        <div className="mb-8 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300">
          <span>Unable to load live kitchen catalog ({catalogError}).</span>
          <button
            type="button"
            onClick={() => dispatch(fetchProducts())}
            className="inline-flex items-center gap-1.5 text-primary font-bold uppercase tracking-wider hover:underline cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Retry Sync</span>
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <section aria-label="Collection Filters" className="mb-10 flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
        <span className="hidden md:inline text-xs font-medium text-on-surface-variant uppercase tracking-widest mr-2 shrink-0">
          Filter by:
        </span>
        {FILTER_OPTIONS.map((opt) => {
          const active = activeCategory === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => dispatch(setActiveCategory(opt.value))}
              className={`shrink-0 px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap min-h-[40px] ${
                active
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </section>

      {/* Loading Skeleton when refreshing empty/initial */}
      {loading && products.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 my-8">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-3 animate-pulse">
              <div className="aspect-[4/5] rounded-2xl bg-surface-container-low" />
              <div className="h-4 w-2/3 rounded bg-surface-container-low" />
              <div className="h-10 rounded-xl bg-surface-container-low" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Desktop Asymmetric Editorial Bento */}
          {showEditorialBento &&
            bentoHero &&
            bentoSide &&
            bentoMini1 &&
            bentoMini2 &&
            bentoBouquetTall &&
            bentoRow1 &&
            bentoRow2 && (
              <div className="hidden md:grid grid-cols-12 gap-8 mb-16">
                {/* Large Featured Card */}
                <Link
                  to={`/product/${bentoHero.slug}`}
                  className="col-span-8 group relative bg-surface-container-low rounded-3xl overflow-hidden h-[540px] flex items-end"
                >
                  <ArtisanImage
                    src={bentoHero.image}
                    alt={bentoHero.name}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="relative p-10 w-full flex justify-between items-end gap-6">
                    <div>
                      <span className="text-xs text-primary-container uppercase tracking-widest mb-2 block font-semibold">
                        {bentoHero.kicker}
                      </span>
                      <h2 className="font-serif text-4xl text-white mb-2">{bentoHero.name}</h2>
                      <p className="text-white/85 text-sm">{bentoHero.subtitle}</p>
                    </div>
                    <span className="text-white text-2xl font-semibold tabular-nums shrink-0">
                      ${bentoHero.price.toFixed(2)}
                    </span>
                  </div>
                </Link>

                {/* Lifted Side Card */}
                <div className="col-span-4 group bg-surface-container-lowest rounded-3xl p-6 flex flex-col justify-between editorial-shadow mt-8">
                  <Link to={`/product/${bentoSide.slug}`} className="block -mt-14 mb-5">
                    <div className="w-full h-64 rounded-2xl overflow-hidden shadow-xl bg-surface-container-low">
                      <ArtisanImage
                        src={bentoSide.image}
                        alt={bentoSide.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                  </Link>
                  <div>
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <Link
                        to={`/product/${bentoSide.slug}`}
                        className="font-serif text-xl text-on-surface hover:text-primary transition-colors"
                      >
                        {bentoSide.name}
                      </Link>
                      <span className="text-primary font-bold tabular-nums">
                        ${bentoSide.price.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-on-surface-variant text-sm mb-6">{bentoSide.subtitle}</p>
                    <button
                      type="button"
                      disabled={
                        bentoSide.inStock === false ||
                        getRemainingStockForProduct(cartItems, bentoSide).isMaxedInBag
                      }
                      onClick={() => handleQuickAdd(bentoSide)}
                      className="w-full py-3.5 bg-secondary-container text-on-secondary-container rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-primary hover:text-on-primary transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {bentoSide.inStock === false
                        ? 'Out of Stock'
                        : getRemainingStockForProduct(cartItems, bentoSide).isMaxedInBag
                          ? 'Max in Bag'
                          : 'Add to Bag'}
                    </button>
                  </div>
                </div>

                {/* Bento Mini 1 */}
                <div className="col-span-3 group bg-surface-container-low rounded-2xl p-4 flex flex-col justify-between gap-4">
                  <Link
                    to={`/product/${bentoMini1.slug}`}
                    className="rounded-xl overflow-hidden aspect-square block bg-surface-container"
                  >
                    <ArtisanImage
                      src={bentoMini1.image}
                      alt={bentoMini1.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </Link>
                  <div>
                    <span className="text-[11px] text-primary uppercase tracking-[0.16em] font-semibold">
                      {bentoMini1.kicker}
                    </span>
                    <Link to={`/product/${bentoMini1.slug}`} className="block">
                      <h3 className="font-serif text-lg text-on-surface mt-1 hover:text-primary transition-colors">
                        {bentoMini1.name}
                      </h3>
                    </Link>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm text-on-surface-variant font-semibold tabular-nums">
                        ${bentoMini1.price.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        disabled={
                          bentoMini1.inStock === false ||
                          getRemainingStockForProduct(cartItems, bentoMini1).isMaxedInBag
                        }
                        onClick={() => handleQuickAdd(bentoMini1)}
                        className="text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {bentoMini1.inStock === false
                          ? 'Sold Out'
                          : getRemainingStockForProduct(cartItems, bentoMini1).isMaxedInBag
                            ? 'Maxed'
                            : '+ Add'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bento Mini 2 */}
                <div className="col-span-3 group bg-surface-container-low rounded-2xl p-4 flex flex-col justify-between gap-4">
                  <Link
                    to={`/product/${bentoMini2.slug}`}
                    className="rounded-xl overflow-hidden aspect-square block bg-surface-container"
                  >
                    <ArtisanImage
                      src={bentoMini2.image}
                      alt={bentoMini2.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </Link>
                  <div>
                    <span className="text-[11px] text-primary uppercase tracking-[0.16em] font-semibold">
                      {bentoMini2.kicker}
                    </span>
                    <Link to={`/product/${bentoMini2.slug}`} className="block">
                      <h3 className="font-serif text-lg text-on-surface mt-1 hover:text-primary transition-colors">
                        {bentoMini2.name}
                      </h3>
                    </Link>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm text-on-surface-variant font-semibold tabular-nums">
                        ${bentoMini2.price.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        disabled={
                          bentoMini2.inStock === false ||
                          getRemainingStockForProduct(cartItems, bentoMini2).isMaxedInBag
                        }
                        onClick={() => handleQuickAdd(bentoMini2)}
                        className="text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {bentoMini2.inStock === false
                          ? 'Sold Out'
                          : getRemainingStockForProduct(cartItems, bentoMini2).isMaxedInBag
                            ? 'Maxed'
                            : '+ Add'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bouquet Card (Tall) */}
                <div className="col-span-6 row-span-2 group relative rounded-3xl overflow-hidden bg-on-surface min-h-[540px]">
                  <ArtisanImage
                    src={bentoBouquetTall.image}
                    alt={bentoBouquetTall.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-1000"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 p-10">
                    <h3 className="font-serif text-4xl lg:text-5xl text-white mb-3 tracking-tight italic">
                      {bentoBouquetTall.name}
                    </h3>
                    <p className="text-white/80 max-w-sm mb-7 text-sm leading-relaxed">
                      {bentoBouquetTall.subtitle}
                    </p>
                    <Link
                      to={`/product/${bentoBouquetTall.slug}`}
                      className="inline-block bg-white text-[#2b1611] px-8 py-3.5 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-primary hover:text-white transition-colors"
                    >
                      Explore Bouquet
                    </Link>
                  </div>
                </div>

                {/* Row Item 1 */}
                <div className="col-span-3 group bg-surface-container-lowest rounded-2xl p-4 flex flex-col justify-between gap-4 editorial-shadow">
                  <Link
                    to={`/product/${bentoRow1.slug}`}
                    className="rounded-xl overflow-hidden aspect-square block bg-surface-container-low"
                  >
                    <ArtisanImage
                      src={bentoRow1.image}
                      alt={bentoRow1.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </Link>
                  <div>
                    <span className="text-[11px] text-primary uppercase tracking-[0.16em] font-semibold">
                      {bentoRow1.kicker}
                    </span>
                    <Link to={`/product/${bentoRow1.slug}`} className="block">
                      <h3 className="font-serif text-lg text-on-surface mt-1 hover:text-primary transition-colors">
                        {bentoRow1.name}
                      </h3>
                    </Link>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm text-on-surface-variant font-semibold tabular-nums">
                        ${bentoRow1.price.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        disabled={
                          bentoRow1.inStock === false ||
                          getRemainingStockForProduct(cartItems, bentoRow1).isMaxedInBag
                        }
                        onClick={() => handleQuickAdd(bentoRow1)}
                        className="text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {bentoRow1.inStock === false
                          ? 'Sold Out'
                          : getRemainingStockForProduct(cartItems, bentoRow1).isMaxedInBag
                            ? 'Maxed'
                            : '+ Add'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Row Item 2 */}
                <div className="col-span-3 group bg-surface-container-lowest rounded-2xl p-4 flex flex-col justify-between gap-4 editorial-shadow">
                  <Link
                    to={`/product/${bentoRow2.slug}`}
                    className="rounded-xl overflow-hidden aspect-square block bg-surface-container-low"
                  >
                    <ArtisanImage
                      src={bentoRow2.image}
                      alt={bentoRow2.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  </Link>
                  <div>
                    <span className="text-[11px] text-primary uppercase tracking-[0.16em] font-semibold">
                      {bentoRow2.kicker}
                    </span>
                    <Link to={`/product/${bentoRow2.slug}`} className="block">
                      <h3 className="font-serif text-lg text-on-surface mt-1 hover:text-primary transition-colors">
                        {bentoRow2.name}
                      </h3>
                    </Link>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm text-on-surface-variant font-semibold tabular-nums">
                        ${bentoRow2.price.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        disabled={
                          bentoRow2.inStock === false ||
                          getRemainingStockForProduct(cartItems, bentoRow2).isMaxedInBag
                        }
                        onClick={() => handleQuickAdd(bentoRow2)}
                        className="text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {bentoRow2.inStock === false
                          ? 'Sold Out'
                          : getRemainingStockForProduct(cartItems, bentoRow2).isMaxedInBag
                            ? 'Maxed'
                            : '+ Add'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

          {/* Full Responsive Catalog Grid */}
          <section aria-label="All Confections Grid">
            {showEditorialBento && (
              <div className="hidden md:flex items-center justify-between mb-8">
                <h2 className="font-serif text-3xl text-on-surface">Studio Favorites</h2>
                <span className="text-xs uppercase tracking-widest text-on-surface-variant tabular-nums">
                  {filteredProducts.length} handcrafted creations
                </span>
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="bg-surface-container-low rounded-3xl p-12 text-center my-8">
                <h3 className="font-serif text-2xl text-on-surface mb-2">
                  No matching confections
                </h3>
                <p className="text-sm text-on-surface-variant mb-6">
                  Try clearing your search or switching to All Collections.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setActiveCategory('All'));
                    dispatch(setSearchQuery(''));
                  }}
                  className="px-6 py-3 bg-primary text-on-primary rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-10">
                {filteredProducts.map((product) => {
                  const isWished = wishlistIds.includes(product.id);
                  const stockInfo = getRemainingStockForProduct(cartItems, product);
                  const outOfStock = stockInfo.isOutOfStock;
                  const maxedInBag = stockInfo.isMaxedInBag;
                  return (
                    <article key={product.id} className="group flex flex-col">
                      <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-surface-container-low mb-4">
                        <Link to={`/product/${product.slug}`} className="block w-full h-full">
                          <ArtisanImage
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                          />
                        </Link>
                        {product.badge && (
                          <span className="absolute top-3.5 left-3.5 px-3 py-1 bg-surface/90 backdrop-blur-md text-on-surface text-[10px] uppercase tracking-widest font-bold rounded-full">
                            {product.badge}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => dispatch(toggleWishlist(product.id))}
                          aria-label={
                            isWished ? `Remove ${product.name} from saved` : `Save ${product.name}`
                          }
                          className="absolute top-3 right-3 w-10 h-10 rounded-full bg-surface/85 backdrop-blur-md flex items-center justify-center text-primary hover:scale-105 transition-transform cursor-pointer"
                        >
                          <Heart className={`w-4 h-4 ${isWished ? 'fill-primary' : ''}`} />
                        </button>
                      </div>

                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div className="min-w-0">
                          <p className="text-[11px] text-on-surface-variant uppercase tracking-widest truncate">
                            {product.kicker}
                          </p>
                          <Link to={`/product/${product.slug}`}>
                            <h3 className="text-lg font-serif text-on-surface group-hover:text-primary transition-colors truncate">
                              {product.name}
                            </h3>
                          </Link>
                          {!outOfStock && stockInfo.stockLimit !== null && stockInfo.stockLimit <= 5 && (
                            <p className="text-[11px] text-primary font-medium mt-0.5 tabular-nums">
                              {stockInfo.remaining === 0
                                ? `All ${stockInfo.stockLimit} in bag`
                                : `${stockInfo.remaining} left of ${stockInfo.stockLimit}`}
                            </p>
                          )}
                        </div>
                        <span className="text-base font-semibold text-primary tabular-nums shrink-0">
                          ${product.price.toFixed(2)}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock || maxedInBag}
                        onClick={() => handleQuickAdd(product)}
                        className="mt-auto w-full py-3 bg-secondary-container text-on-secondary-container rounded-xl text-sm font-semibold tracking-wide flex items-center justify-center gap-1.5 hover:bg-primary hover:text-on-primary active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4" />
                        <span>
                          {outOfStock
                            ? 'Out of Stock'
                            : maxedInBag
                              ? `Max in Bag (${stockInfo.stockLimit})`
                              : 'Quick Add'}
                        </span>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Editorial Journal Break */}
      <section className="mt-20 mb-8 bg-surface-container-low rounded-[2.5rem] py-14 px-6 md:px-12 text-center">
        <div className="max-w-2xl mx-auto">
          <span className="text-xs text-primary uppercase tracking-[0.25em] font-semibold block mb-4">
            Join the Journal
          </span>
          <h2 className="font-serif text-3xl md:text-4xl text-on-surface mb-6">
            Exclusive recipes, first access to new collections, and botanical tips.
          </h2>
          {newsletterSubscribed ? (
            <p className="text-sm font-semibold text-primary">
              Thank you for joining The Artisanal Journal.
            </p>
          ) : (
            <form
              onSubmit={handleJournalSubmit}
              noValidate
              className="max-w-lg mx-auto space-y-2 text-left"
            >
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  maxLength={100}
                  value={journalEmail}
                  onChange={(e) => {
                    setJournalEmail(e.target.value);
                    if (journalError) setJournalError(validateEmail(e.target.value));
                  }}
                  onBlur={() => {
                    if (journalEmail.trim() || journalError) {
                      setJournalError(validateEmail(journalEmail));
                    }
                  }}
                  placeholder="Your email address"
                  aria-label="Journal email address"
                  aria-invalid={Boolean(journalError)}
                  className={`flex-1 bg-surface-container-lowest border rounded-xl px-5 py-3.5 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 ${
                    journalError
                      ? 'border-red-500 focus:ring-red-400/40'
                      : 'border-outline-variant/25 focus:ring-primary'
                  }`}
                />
                <button
                  type="submit"
                  className="bg-primary text-on-primary px-8 py-3.5 rounded-xl text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Subscribe
                </button>
              </div>
              {journalError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium pl-1">
                  {journalError}
                </p>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
