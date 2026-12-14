import { Flower2, Home, Truck, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { setActiveCategory } from '../store/catalogSlice';

export function MobileBottomNav() {
  const dispatch = useAppDispatch();
  const authReady = useAppSelector((s) => s.account.auth.authReady);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center min-h-[46px] min-w-[44px] px-2 py-1.5 gap-0.5 rounded-full transition-all duration-200 ${
      isActive
        ? 'text-on-surface font-semibold liquid-glass-active'
        : 'text-on-surface-variant hover:text-on-surface liquid-glass-btn font-medium'
    }`;

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none"
    >
      <div className="max-w-md mx-auto">
        <div className="pointer-events-auto relative rounded-full liquid-glass p-1.5 transition-all duration-300">
          <div
            className={`grid items-center gap-1 ${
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
                  <Home
                    className={`w-4.5 h-4.5 ${isActive ? 'text-primary' : ''}`}
                    strokeWidth={isActive ? 2.25 : 1.75}
                  />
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
                  <Flower2
                    className={`w-4.5 h-4.5 ${isActive ? 'text-primary' : ''}`}
                    strokeWidth={isActive ? 2.25 : 1.75}
                  />
                  <span className="text-[10px] uppercase tracking-wider leading-none">
                    Bouquets
                  </span>
                </>
              )}
            </NavLink>

            {isAuthenticated && (
              <NavLink to="/track-order" className={itemClass}>
                {({ isActive }) => (
                  <>
                    <Truck
                      className={`w-4.5 h-4.5 ${isActive ? 'text-primary' : ''}`}
                      strokeWidth={isActive ? 2.25 : 1.75}
                    />
                    <span className="text-[10px] uppercase tracking-wider leading-none">
                      Track
                    </span>
                  </>
                )}
              </NavLink>
            )}

            <NavLink to={isAuthenticated || !authReady ? '/account' : '/login'} className={itemClass}>
              {({ isActive }) => (
                <>
                  <User
                    className={`w-4.5 h-4.5 ${isActive ? 'text-primary' : ''}`}
                    strokeWidth={isActive ? 2.25 : 1.75}
                  />
                  <span className="text-[10px] uppercase tracking-wider leading-none">
                    {!authReady ? 'Account' : isAuthenticated ? 'Account' : 'Sign In'}
                  </span>
                </>
              )}
            </NavLink>
          </div>
        </div>
      </div>
    </nav>
  );
}
