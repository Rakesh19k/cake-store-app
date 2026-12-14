import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { setActiveCategory } from '../store/catalogSlice';

export function Footer() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);

  return (
    <footer className="w-full rounded-t-[2.5rem] bg-surface-container-low dark:bg-surface-container-lowest mt-20 pb-24 md:pb-0">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-10 px-6 md:px-12 py-16 max-w-7xl mx-auto">
        <div className="flex flex-col">
          <span className="font-serif italic text-xl mb-3 text-primary">Sonali Cakes</span>
          <p className="font-sans text-xs tracking-wider text-on-surface-variant leading-relaxed max-w-xs">
            Artisanal Confections &amp; Floral Design. Crafting edible art since 2014 — baked fresh
            daily for life&apos;s poetic moments.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <h4 className="font-sans text-xs uppercase tracking-widest font-bold text-on-surface mb-1">
            Quick Links
          </h4>
          <Link
            to="/shop"
            onClick={() => dispatch(setActiveCategory('All'))}
            className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
          >
            Shop Cakes
          </Link>
          <Link
            to="/bouquets"
            onClick={() => dispatch(setActiveCategory('Bouquets'))}
            className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
          >
            Bouquets
          </Link>
          <Link
            to="/custom-orders"
            className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
          >
            Custom Orders
          </Link>
          <Link
            to="/story"
            className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
          >
            Our Story
          </Link>
        </div>

        <div className="flex flex-col gap-3">
          <h4 className="font-sans text-xs uppercase tracking-widest font-bold text-on-surface mb-1">
            Concierge
          </h4>
          {isAuthenticated ? (
            <>
              <Link
                to="/track-order"
                className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
              >
                Track Your Order
              </Link>
              <Link
                to="/account"
                className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
              >
                Order History &amp; Insights
              </Link>
              <Link
                to="/checkout"
                className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
              >
                Delivery Scheduling
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="text-on-surface-variant text-xs uppercase tracking-widest hover:text-primary transition-colors w-fit"
            >
              Google Sign In
            </Link>
          )}
        </div>
      </div>

      <div className="border-t border-outline-variant/20 px-6 md:px-12 py-6 max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-3 text-center">
        <p className="font-sans text-xs tracking-widest text-on-surface-variant uppercase">
          © {new Date().getFullYear()} Sonali Cakes. Artisanal Confections &amp; Floral Design.
        </p>
        <p className="font-sans text-xs text-on-surface-variant">
          48-Hour Fresh Bake Guarantee · Hand-Delivered
        </p>
      </div>
    </footer>
  );
}
