import { CheckCircle2, X } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { dismissToast, setCartOpen } from '../store/uiSlice';

export function ToastBanner() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useAppSelector((s) => s.ui.toast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      dispatch(dismissToast());
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toast, dispatch]);

  if (!toast) return null;

  return (
    <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md">
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-on-surface text-surface shadow-2xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-primary-container shrink-0" />
          <span className="text-sm font-medium truncate">{toast.message}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {toast.actionLabel && (
            <button
              type="button"
              onClick={() => {
                if (toast.actionRoute === '__bag__') {
                  dispatch(setCartOpen(true));
                } else if (toast.actionRoute) {
                  navigate(toast.actionRoute);
                }
                dispatch(dismissToast());
              }}
              className="text-xs font-bold uppercase tracking-wider text-primary-container hover:underline px-2 py-1 cursor-pointer"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => dispatch(dismissToast())}
            aria-label="Dismiss notification"
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
