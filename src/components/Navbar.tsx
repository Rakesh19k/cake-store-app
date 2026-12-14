import { Moon, Search, ShoppingBag, Sun, User, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { setActiveCategory, setSearchQuery } from '../store/catalogSlice';
import { setCartOpen, setSearchOpen, toggleTheme } from '../store/uiSlice';

export function Navbar() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const theme = useAppSelector((s) => s.ui.theme);
  const isSearchOpen = useAppSelector((s) => s.ui.isSearchOpen);
  const searchQuery = useAppSelector((s) => s.catalog.searchQuery);
  const cartItems = useAppSelector((s) => s.cart.items);
  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const totalCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const [localQuery, setLocalQuery] = useState(searchQuery);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = localQuery.trim();
    setLocalQuery(cleaned);
    dispatch(setSearchQuery(cleaned));
    dispatch(setActiveCategory('All'));
    dispatch(setSearchOpen(false));
    navigate('/shop');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 font-sans text-sm tracking-wide transition-all duration-200 px-3.5 py-1.5 rounded-full ${
      isActive
        ? 'text-on-surface font-semibold liquid-glass-active'
        : 'text-on-surface-variant hover:text-on-surface liquid-glass-btn font-medium'
    }`;

  return (
    <header className="sticky top-3 md:top-4 z-40 w-full px-3 sm:px-6 pointer-events-none">
      <div className="max-w-7xl mx-auto">
        {/* Floating Liquid Glass Capsule */}
        <div className="pointer-events-auto relative rounded-full liquid-glass px-3 sm:px-4 md:px-5 h-14 md:h-16 flex items-center justify-between gap-2 md:gap-4 transition-all duration-300">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group"
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-lg rotate-45 flex items-center justify-center bg-gradient-to-br from-white/90 to-black/10 dark:from-white/25 dark:to-white/5 border border-white/80 dark:border-white/25 shadow-sm transition-transform duration-300 group-hover:rotate-90 shrink-0"
            >
              <span className="w-2.5 h-2.5 rounded-xs bg-primary dark:bg-primary" />
            </span>
            <span className="text-lg sm:text-xl font-serif italic text-on-surface tracking-tight whitespace-nowrap">
              Sonali Cakes
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1">
            <NavLink
              to="/shop"
              onClick={() => dispatch(setActiveCategory('All'))}
              className={navLinkClass}
            >
              Shop Cakes
            </NavLink>
            <NavLink
              to="/bouquets"
              onClick={() => dispatch(setActiveCategory('Bouquets'))}
              className={navLinkClass}
            >
              Bouquets
            </NavLink>
            <NavLink to="/custom-orders" className={navLinkClass}>
              Custom Orders
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/track-order" className={navLinkClass}>
                Track Order
              </NavLink>
            )}
            <NavLink to="/story" className={navLinkClass}>
              Our Story
            </NavLink>
          </nav>

          {/* Right Utility Controls & High-Contrast Pill CTA */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => dispatch(setSearchOpen(!isSearchOpen))}
              aria-label="Search confections"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface liquid-glass-btn transition-colors cursor-pointer"
            >
              {isSearchOpen ? <X className="w-4.5 h-4.5" /> : <Search className="w-4.5 h-4.5" />}
            </button>

            <button
              type="button"
              onClick={() => dispatch(toggleTheme())}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface liquid-glass-btn transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4.5 h-4.5" />
              ) : (
                <Moon className="w-4.5 h-4.5" />
              )}
            </button>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => dispatch(setCartOpen(true))}
                aria-label={`Open shopping bag (${totalCount} items)`}
                className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface liquid-glass-btn transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4.5 h-4.5" />
                {totalCount > 0 && (
                  <span className="absolute top-1 right-1 bg-primary text-on-primary text-[10px] min-w-[17px] h-[17px] px-1 flex items-center justify-center rounded-full font-bold tabular-nums shadow-sm">
                    {totalCount}
                  </span>
                )}
              </button>
            )}

            {authReady && (
              <Link
                to={isAuthenticated ? '/account' : '/login'}
                aria-label={isAuthenticated ? 'Account profile' : 'Sign in with Google'}
                className="hidden sm:inline-flex items-center justify-center gap-1.5 h-10 px-4 ml-1 rounded-full bg-on-surface text-surface font-semibold text-xs tracking-wide shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_rgba(0,0,0,0.16)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(0,0,0,0.4)] hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span>{isAuthenticated ? 'Account' : 'Sign In'}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Tablet/Medium Nav Strip when between md and lg */}
        <nav
          aria-label="Tablet Navigation"
          className="pointer-events-auto hidden md:flex lg:hidden items-center justify-center gap-1 mt-2 mx-auto w-fit px-3 py-1.5 rounded-full liquid-glass"
        >
          <NavLink
            to="/shop"
            onClick={() => dispatch(setActiveCategory('All'))}
            className={navLinkClass}
          >
            Shop Cakes
          </NavLink>
          <NavLink
            to="/bouquets"
            onClick={() => dispatch(setActiveCategory('Bouquets'))}
            className={navLinkClass}
          >
            Bouquets
          </NavLink>
          <NavLink to="/custom-orders" className={navLinkClass}>
            Custom Orders
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/track-order" className={navLinkClass}>
              Track Order
            </NavLink>
          )}
          <NavLink to="/story" className={navLinkClass}>
            Our Story
          </NavLink>
        </nav>

        {/* Floating Liquid Glass Search Dropdown */}
        {isSearchOpen && (
          <div className="pointer-events-auto mt-2.5 max-w-3xl mx-auto rounded-3xl liquid-glass px-4 sm:px-5 py-3 transition-all">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={localQuery}
                  onChange={(e) => setLocalQuery(e.target.value)}
                  placeholder="Search cakes, flavours, bento boxes, or bouquets..."
                  autoFocus
                  className="w-full bg-white/60 dark:bg-black/25 border border-white/60 dark:border-white/15 rounded-full py-2.5 pl-11 pr-4 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-on-surface text-surface rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
