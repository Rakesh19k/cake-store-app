import { Flower2, Home, Truck, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { setActiveCategory } from '../store/catalogSlice';

export function MobileBottomNav() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center min-h-[44px] min-w-[44px] gap-1 transition-colors ${
      isActive ? 'text-primary font-bold' : 'text-on-surface-variant font-medium'
    }`;

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-surface/90 backdrop-blur-xl border-t border-outline-variant/20 shadow-[0_-8px_24px_rgba(43,22,17,0.06)] px-4"
    >
      <div
        className={`grid h-full max-w-md mx-auto ${
          isAuthenticated ? 'grid-cols-4' : 'grid-cols-3'
        }`}
      >
        <NavLink
          to="/shop"
          onClick={() => dispatch(setActiveCategory('All'))}
          className={itemClass}
        >
          {({ isActive }) => (
            <>
              <Home className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
              <span className="text-[10px] uppercase tracking-wider leading-none">Shop</span>
            </>
          )}
        </NavLink>

        <NavLink
          to="/bouquets"
          onClick={() => dispatch(setActiveCategory('Bouquets'))}
          className={itemClass}
        >
          {({ isActive }) => (
            <>
              <Flower2 className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
              <span className="text-[10px] uppercase tracking-wider leading-none">Bouquets</span>
            </>
          )}
        </NavLink>

        {isAuthenticated && (
          <NavLink to="/track-order" className={itemClass}>
            {({ isActive }) => (
              <>
                <Truck className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
                <span className="text-[10px] uppercase tracking-wider leading-none">Track</span>
              </>
            )}
          </NavLink>
        )}

        <NavLink to={isAuthenticated ? '/account' : '/login'} className={itemClass}>
          {({ isActive }) => (
            <>
              <User className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
              <span className="text-[10px] uppercase tracking-wider leading-none">
                {isAuthenticated ? 'Account' : 'Sign In'}
              </span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
