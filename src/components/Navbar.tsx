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
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const totalCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const [localQuery, setLocalQuery] = useState(searchQuery);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    dispatch(setSearchQuery(localQuery));
    dispatch(setActiveCategory('All'));
    dispatch(setSearchOpen(false));
    navigate('/shop');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 font-sans text-sm tracking-wide transition-colors duration-200 pb-1 border-b-2 ${
      isActive
        ? 'text-primary border-primary font-semibold'
        : 'text-on-surface-variant border-transparent hover:text-primary font-medium'
    }`;

  return (
    <header className="sticky top-0 w-full z-40 bg-surface/80 backdrop-blur-xl editorial-shadow">
      <div className="flex justify-between items-center w-full px-5 md:px-8 h-16 md:h-20 max-w-7xl mx-auto gap-4 md:gap-8">
        <Link
          to="/"
          className="text-2xl font-serif italic text-primary tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md px-1"
        >
          Sonali Cakes
        </Link>

        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 lg:gap-8">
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
          <NavLink to="/track-order" className={navLinkClass}>
            Track Order
          </NavLink>
          <NavLink to="/story" className={navLinkClass}>
            Our Story
          </NavLink>
        </nav>

        <div className="flex items-center gap-1 md:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => dispatch(setSearchOpen(!isSearchOpen))}
            aria-label="Search confections"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-primary hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            {isSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => dispatch(toggleTheme())}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-primary hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => dispatch(setCartOpen(true))}
            aria-label={`Open shopping bag (${totalCount} items)`}
            className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-primary hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" />
            {totalCount > 0 && (
              <span className="absolute top-1.5 right-1.5 bg-primary text-on-primary text-[10px] min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full font-bold tabular-nums">
                {totalCount}
              </span>
            )}
          </button>

          <Link
            to={isAuthenticated ? '/account' : '/login'}
            aria-label={isAuthenticated ? 'Account profile' : 'Sign in with mobile'}
            className="hidden sm:flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-primary hover:bg-surface-container-low transition-colors px-2.5"
          >
            <User className="w-5 h-5" />
            {!isAuthenticated && (
              <span className="text-xs font-semibold whitespace-nowrap">Sign In</span>
            )}
          </Link>
        </div>
      </div>

      {isSearchOpen && (
        <div className="border-t border-outline-variant/20 bg-surface-container-lowest/95 backdrop-blur-xl px-5 md:px-8 py-3">
          <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-outline absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Search cakes, flavours, bento boxes, or bouquets..."
                autoFocus
                className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl py-2.5 pl-11 pr-4 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
