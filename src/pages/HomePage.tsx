import { ArrowRight, Flower2, Sparkles, Star } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArtisanImage } from '../components/ArtisanImage';
import { useAppDispatch, useAppSelector } from '../store';
import { subscribeNewsletterApi } from '../store/accountSlice';
import { setActiveCategory } from '../store/catalogSlice';
import { showToast } from '../store/uiSlice';
import { validateEmail } from '../utils/validation';

export function HomePage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const newsletterSubscribed = useAppSelector((s) => s.account.newsletterSubscribed);
  const products = useAppSelector((s) => s.catalog.products);

  const featuredHeroProduct =
    products.find((p) => p.featuredSlot === 'hero') ||
    products.find((p) => p.category !== 'Bouquets' && p.image) ||
    products[0];
  const featuredSmallProduct =
    products.find((p) => p.featuredSlot === 'bento-1') || products[1] || products[0];
  const flavourProduct =
    products.find((p) => (p.category === 'Flavour' || p.tags.includes('Flavour')) && p.image) ||
    products.find((p) => p.category === 'Cakes' && p.image) ||
    products[0];
  const bentoProduct =
    products.find((p) => (p.category === 'Bento' || p.tags.includes('Bento')) && p.image) ||
    products[2] ||
    products[0];
  const designerProduct =
    products.find((p) => (p.category === 'Designer' || p.tags.includes('Designer')) && p.image) ||
    products[1] ||
    products[0];
  const bouquetProducts = products.filter(
    (p) => (p.category === 'Bouquets' || p.tags.includes('Bouquets')) && p.image
  );
  const floral1 = bouquetProducts[0] || products[0];
  const floral2 = bouquetProducts[1] || bouquetProducts[0] || products[1] || products[0];

  const avgRating =
    products.length > 0
      ? (products.reduce((s, p) => s + (p.rating || 0), 0) / products.length).toFixed(1)
      : null;

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (subscribing) return;
    const err = validateEmail(email);
    setEmailError(err);
    if (err) return;
    setSubscribing(true);
    try {
      await dispatch(subscribeNewsletterApi(email.trim())).unwrap();
      setEmail('');
      setEmailError(null);
      dispatch(showToast({ message: 'Welcome to the Confectionery Club!' }));
    } catch (apiErr) {
      setEmailError(typeof apiErr === 'string' ? apiErr : 'Unable to subscribe.');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div className="pb-20 md:pb-0">
      {/* Desktop Editorial Hero */}
      <section className="hidden md:block relative overflow-hidden pt-10 pb-20 px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 z-10">
            <span className="text-xs text-primary tracking-[0.2em] font-semibold mb-5 block uppercase">
              Est. 2014 · Artisanal Confections
            </span>
            <h1 className="font-serif text-6xl xl:text-7xl tracking-tight leading-[0.95] text-on-surface mb-7">
              Poetry in <br />
              <span className="italic text-primary">Every Petal.</span>
            </h1>
            <p className="text-base text-on-surface-variant max-w-md mb-9 leading-relaxed">
              Hand-sculpted designer cakes and curated floral bouquets designed to transform your
              most cherished moments into sensory masterpieces.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/shop"
                onClick={() => dispatch(setActiveCategory('All'))}
                className="bg-primary text-on-primary px-8 py-4 rounded-xl font-semibold hover:opacity-90 transition-all shadow-lg whitespace-nowrap"
              >
                Explore the Collection
              </Link>
              <Link
                to="/custom-orders"
                className="text-primary px-6 py-4 font-semibold border-b-2 border-transparent hover:border-primary transition-all whitespace-nowrap"
              >
                Book Consultation
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="absolute -inset-4 bg-surface-container-highest rounded-[3rem] -rotate-3 -z-10" />
            <div className="w-full h-[540px] rounded-[2rem] overflow-hidden shadow-2xl rotate-2 hover:rotate-0 transition-transform duration-700 bg-surface-container-low">
              <ArtisanImage
                src={featuredHeroProduct?.image || ''}
                alt={featuredHeroProduct?.name || 'Sonali Cakes signature confection'}
                fallbackTitle={featuredHeroProduct?.name || 'Sonali Cakes Signature Series'}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Mobile-First Hero & Gallery */}
      <section className="md:hidden px-5 pt-6 pb-8">
        <div className="flex flex-col gap-4">
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold">
            Artisanal Bakery
          </span>
          <h1 className="font-serif text-5xl leading-[1.05] tracking-tight text-on-surface">
            Indulgence <br />
            <span className="italic text-primary">Redefined.</span>
          </h1>
          <p className="text-sm text-on-surface-variant leading-relaxed max-w-[90%]">
            Bespoke floral cakes and botanical-infused confections crafted for your most cherished
            moments.
          </p>
          <div>
            <Link
              to="/shop"
              className="inline-flex items-center justify-center bg-primary text-on-primary px-7 py-3.5 rounded-xl font-semibold text-sm shadow-lg active:scale-95 transition-transform"
            >
              Shop Now
            </Link>
          </div>
        </div>

        <div className="mt-8 relative">
          <Link
            to={featuredHeroProduct ? `/product/${featuredHeroProduct.slug}` : '/shop'}
            className="block aspect-[4/5] w-full rounded-[2rem] overflow-hidden shadow-xl relative bg-surface-container-low"
          >
            <ArtisanImage
              src={featuredHeroProduct?.image || ''}
              alt={featuredHeroProduct?.name || 'Featured Creation'}
              fallbackTitle={featuredHeroProduct?.name || 'Signature Creation'}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <p className="text-xs uppercase tracking-widest opacity-85 mb-1">
                {featuredHeroProduct?.kicker || 'Featured Creation'}
              </p>
              <h2 className="font-serif text-2xl">
                {featuredHeroProduct?.name || 'Explore Our Menu'}
              </h2>
            </div>
          </Link>

          {avgRating && (
            <div className="mt-3 bg-surface-container-lowest p-3.5 rounded-2xl editorial-shadow flex items-center gap-3 w-fit ml-auto">
              <div className="w-9 h-9 rounded-full bg-tertiary-container flex items-center justify-center text-primary">
                <Star className="w-4 h-4 fill-primary" />
              </div>
              <div>
                <p className="text-xs font-bold text-on-surface">Top Rated</p>
                <p className="text-[11px] text-on-surface-variant tabular-nums">
                  {avgRating}/5 across {products.length} creations
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Mobile Gallery Horizontal Scroll */}
        <div className="mt-10">
          <div className="flex justify-between items-end mb-4">
            <h2 className="font-serif text-2xl tracking-tight text-on-surface">Our Gallery</h2>
            <Link
              to="/shop"
              className="text-primary text-xs uppercase font-bold tracking-wider border-b border-primary/30 pb-0.5"
            >
              View All
            </Link>
          </div>
          <div className="flex gap-4 overflow-x-auto no-scrollbar snap-x pb-2">
            {[
              { label: 'Signature Cakes', img: featuredHeroProduct?.image || '', cat: 'Cakes' as const },
              { label: 'Bouquets', img: floral1?.image || '', cat: 'Bouquets' as const },
              { label: 'Petite Treats', img: bentoProduct?.image || '', cat: 'Bento' as const },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  dispatch(setActiveCategory(item.cat));
                  navigate(item.cat === 'Bouquets' ? '/bouquets' : '/shop');
                }}
                className="snap-center shrink-0 w-36 flex flex-col gap-2.5 text-center cursor-pointer"
              >
                <div className="w-full aspect-square rounded-[1.5rem] bg-surface-container-high overflow-hidden">
                  <ArtisanImage
                    src={item.img}
                    alt={item.label}
                    fallbackTitle={item.label}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="font-semibold text-xs text-on-surface">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Mobile "Crafted with Love" Asymmetric Bento */}
        <div className="mt-12">
          <h2 className="font-serif text-2xl tracking-tight mb-5 text-center italic text-on-surface">
            Crafted with Love
          </h2>
          <div className="grid grid-cols-2 gap-3.5">
            <Link
              to={featuredSmallProduct ? `/product/${featuredSmallProduct.slug}` : '/shop'}
              className="col-span-1 row-span-2 bg-surface-container-low rounded-[1.75rem] p-4 flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary block mb-1.5">
                  {featuredSmallProduct?.kicker || 'Seasonal'}
                </span>
                <h3 className="font-serif text-lg leading-tight text-on-surface">
                  {featuredSmallProduct?.name || 'Seasonal Creations'}
                </h3>
              </div>
              <div className="mt-3 aspect-[2/3] rounded-2xl overflow-hidden bg-surface-container">
                <ArtisanImage
                  src={featuredSmallProduct?.image || ''}
                  alt={featuredSmallProduct?.name || 'Seasonal confection'}
                  fallbackTitle={featuredSmallProduct?.name || 'Seasonal Confection'}
                  className="w-full h-full object-cover"
                />
              </div>
            </Link>

            <Link
              to="/bouquets"
              onClick={() => dispatch(setActiveCategory('Bouquets'))}
              className="col-span-1 bg-primary text-on-primary rounded-[1.75rem] p-5 flex flex-col justify-center items-center text-center gap-2"
            >
              <Flower2 className="w-8 h-8" strokeWidth={1.6} />
              <span className="text-xs uppercase tracking-widest font-semibold">Fresh Flora</span>
            </Link>

            <Link
              to="/custom-orders"
              className="col-span-1 bg-surface-container-lowest rounded-[1.75rem] p-3.5 editorial-shadow"
            >
              <div className="aspect-square rounded-xl overflow-hidden mb-2.5 bg-surface-container-low">
                <ArtisanImage
                  src={designerProduct?.image || ''}
                  alt={designerProduct?.name || 'Custom Wedding Cake'}
                  fallbackTitle="Custom Commissions"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="font-serif text-base leading-tight text-on-surface">Custom Orders</p>
              <p className="text-[11px] text-on-surface-variant mt-0.5">Book for your event</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Curated Selection Bento Grid */}
      <section className="py-16 md:py-24 px-5 md:px-8 bg-surface-container-low">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between md:items-end mb-10 md:mb-14 gap-4">
            <div>
              <h2 className="font-serif text-3xl md:text-4xl tracking-tight text-on-surface mb-3">
                The Curated Selection
              </h2>
              <p className="text-sm md:text-base text-on-surface-variant max-w-lg">
                From intimate celebrations to grand events, discover our signature ranges.
              </p>
            </div>
            <Link
              to="/shop"
              onClick={() => dispatch(setActiveCategory('All'))}
              className="text-primary font-semibold inline-flex items-center gap-2 group text-sm whitespace-nowrap"
            >
              View All Categories
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
            {/* Flavour Cakes */}
            <div
              onClick={() => {
                dispatch(setActiveCategory('Flavour'));
                navigate('/shop');
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  dispatch(setActiveCategory('Flavour'));
                  navigate('/shop');
                }
              }}
              className="md:col-span-7 group relative overflow-hidden rounded-3xl bg-surface-container-lowest p-8 h-[420px] md:h-[480px] flex flex-col justify-end cursor-pointer"
            >
              <ArtisanImage
                src={flavourProduct?.image || ''}
                alt={flavourProduct?.name || 'Flavour Cakes'}
                fallbackTitle="Flavour Cakes"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
              <div className="relative z-10 text-white">
                <span className="text-xs uppercase tracking-widest text-white/85 mb-2 block font-medium">
                  Pure Taste
                </span>
                <h3 className="font-serif text-3xl md:text-4xl mb-2">Flavour Cakes</h3>
                <p className="text-white/85 text-sm max-w-sm mb-5">
                  Honest ingredients, timeless recipes. Our classics redefined for the modern
                  palate.
                </p>
                <span className="inline-block bg-white text-[#2b1611] px-6 py-3 rounded-xl font-semibold text-sm">
                  Shop Flavours
                </span>
              </div>
            </div>

            {/* Bento Cakes */}
            <div
              onClick={() => {
                dispatch(setActiveCategory('Bento'));
                navigate('/shop');
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  dispatch(setActiveCategory('Bento'));
                  navigate('/shop');
                }
              }}
              className="md:col-span-5 group relative overflow-hidden rounded-3xl bg-tertiary-container/40 p-8 h-[420px] md:h-[480px] flex flex-col justify-between cursor-pointer"
            >
              <div>
                <h3 className="font-serif text-3xl text-on-surface mb-2">Bento Cakes</h3>
                <p className="text-sm text-on-surface-variant">
                  Small gestures, big impressions. Perfect for intimate moments.
                </p>
              </div>
              <div className="mt-6 rounded-2xl overflow-hidden h-64 bg-surface-container-lowest shadow-lg group-hover:-translate-y-2 transition-transform duration-300">
                <ArtisanImage
                  src={bentoProduct?.image || ''}
                  alt={bentoProduct?.name || 'Miniature Bento Cake'}
                  fallbackTitle="Bento Cakes"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Designer Cakes */}
            <div className="md:col-span-12 rounded-3xl bg-surface-container-high p-8 md:p-12">
              <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-center">
                <div>
                  <span className="text-xs uppercase tracking-widest text-primary font-bold mb-3 block">
                    Bespoke Artistry
                  </span>
                  <h3 className="font-serif text-4xl md:text-5xl text-on-surface mb-5">
                    Designer Cakes
                  </h3>
                  <p className="text-on-surface-variant mb-7 max-w-md leading-relaxed">
                    Our signature sculptural pieces. Each cake is a one-of-a-kind commission,
                    handcrafted by our master decorators to tell your unique story.
                  </p>
                  <Link
                    to="/custom-orders"
                    className="inline-block bg-primary text-on-primary px-8 py-4 rounded-xl font-semibold shadow-lg hover:opacity-90 transition-opacity"
                  >
                    Start a Commission
                  </Link>
                </div>
                <div className="h-64 md:h-[380px] rounded-2xl overflow-hidden shadow-xl bg-surface-container-lowest">
                  <ArtisanImage
                    src={designerProduct?.image || ''}
                    alt={designerProduct?.name || 'Sculptural Designer Cake'}
                    fallbackTitle="Designer Cakes"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bouquets Pairing Section */}
      <section className="py-20 md:py-28 px-5 md:px-8 overflow-hidden">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-14 lg:gap-20 items-center">
          <div className="lg:w-1/2 order-2 lg:order-1 relative w-full">
            <div className="grid grid-cols-2 gap-4">
              <div className="h-72 md:h-[380px] rounded-[2.5rem] overflow-hidden mt-8 bg-surface-container-low shadow-lg">
                <ArtisanImage
                  src={floral1?.image || ''}
                  alt={floral1?.name || 'Fresh seasonal floral bouquet'}
                  fallbackTitle="Seasonal Blooms"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="h-72 md:h-[380px] rounded-[2.5rem] overflow-hidden bg-surface-container-low shadow-lg">
                <ArtisanImage
                  src={floral2?.image || ''}
                  alt={floral2?.name || 'Artistic flower arrangement'}
                  fallbackTitle="Floral Pairing"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="lg:w-1/2 order-1 lg:order-2">
            <h2 className="font-serif text-4xl md:text-5xl tracking-tight mb-6 text-on-surface">
              The Perfect <span className="italic font-normal text-primary">Pairing.</span>
            </h2>
            <p className="text-on-surface-variant mb-8 leading-relaxed">
              A cake is a celebration; flowers are the emotion. Our floral studio creates artisanal
              bouquets designed to complement our cake collection perfectly.
            </p>
            <ul className="space-y-5 mb-10">
              <li className="flex items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center text-primary shrink-0">
                  <Flower2 className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="font-semibold text-on-surface">Daily Fresh Blooms</h4>
                  <p className="text-sm text-on-surface-variant">
                    Sourced every morning from local botanical farms.
                  </p>
                </div>
              </li>
              <li className="flex items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center text-primary shrink-0">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div>
                  <h4 className="font-semibold text-on-surface">Curated Color Palettes</h4>
                  <p className="text-sm text-on-surface-variant">
                    Designed to match your cake&apos;s aesthetic and theme.
                  </p>
                </div>
              </li>
            </ul>
            <Link
              to="/bouquets"
              onClick={() => dispatch(setActiveCategory('Bouquets'))}
              className="inline-block bg-primary text-on-primary px-8 py-4 rounded-xl font-semibold shadow-lg hover:opacity-90 transition-opacity"
            >
              Shop Bouquets
            </Link>
          </div>
        </div>
      </section>

      {/* Our Story Heritage Banner + Newsletter Club */}
      <section className="px-5 md:px-8 space-y-12 max-w-5xl mx-auto">
        <div className="bg-surface-dim rounded-[2.5rem] p-10 md:p-16 text-center">
          <h2 className="font-serif italic text-3xl md:text-4xl mb-4 text-on-surface">
            Our Story
          </h2>
          <p className="text-on-surface-variant text-sm md:text-base max-w-lg mx-auto mb-7 leading-relaxed">
            From a small home kitchen to your grandest celebrations, we believe every cake should
            tell a story of beauty, flavor, and artisanal passion.
          </p>
          <Link
            to="/story"
            className="inline-block border border-primary/40 text-primary px-7 py-3 rounded-full text-xs uppercase tracking-widest font-bold hover:bg-primary hover:text-on-primary transition-colors"
          >
            Read Heritage
          </Link>
        </div>

        <div className="bg-surface-container-low rounded-[2.5rem] p-8 md:p-16 text-center relative overflow-hidden">
          <h2 className="font-serif text-3xl md:text-4xl text-on-surface mb-4">
            Join the Confectionery Club
          </h2>
          <p className="text-on-surface-variant text-sm md:text-base mb-8 max-w-lg mx-auto">
            Receive early access to seasonal collections, exclusive floral pairings, and artisanal
            baking tips.
          </p>
          {newsletterSubscribed ? (
            <p className="text-sm font-semibold text-primary">
              You are subscribed to the Confectionery Club journal.
            </p>
          ) : (
            <form
              onSubmit={handleSubscribe}
              noValidate
              className="max-w-md mx-auto space-y-2 text-left"
            >
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  maxLength={100}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(validateEmail(e.target.value));
                  }}
                  onBlur={() => {
                    if (email.trim() || emailError) {
                      setEmailError(validateEmail(email));
                    }
                  }}
                  placeholder="Your email address"
                  aria-label="Email address"
                  aria-invalid={Boolean(emailError)}
                  className={`flex-1 bg-surface-container-lowest border rounded-xl px-5 py-3.5 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 ${
                    emailError
                      ? 'border-red-500 focus:ring-red-400/40'
                      : 'border-outline-variant/30 focus:ring-primary'
                  }`}
                />
                <button
                  type="submit"
                  disabled={subscribing}
                  className="bg-primary text-on-primary px-7 py-3.5 rounded-xl font-semibold text-sm whitespace-nowrap hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
                >
                  {subscribing ? 'Joining...' : 'Sign Up'}
                </button>
              </div>
              {emailError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium pl-1">
                  {emailError}
                </p>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
