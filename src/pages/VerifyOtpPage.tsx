import { ArrowLeft, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { ClipboardEvent, FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store';
import { requestOtp, setOtpError, verifyOtpSuccess } from '../store/accountSlice';
import { showToast } from '../store/uiSlice';
import { validateOtpCode } from '../utils/validation';

export function VerifyOtpPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const redirectTarget = searchParams.get('redirect') || '/account';

  const auth = useAppSelector((s) => s.account.auth);

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [localError, setLocalError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(30);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!auth.pendingPhone) {
      navigate(`/login?redirect=${encodeURIComponent(redirectTarget)}`, { replace: true });
    }
  }, [auth.pendingPhone, navigate, redirectTarget]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  const handleDigitChange = (idx: number, raw: string) => {
    const val = raw.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = val;
    setDigits(next);
    setLocalError(null);
    dispatch(setOtpError(null));

    if (val && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    setLocalError(null);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleResend = () => {
    if (countdown > 0 || !auth.pendingPhone) return;
    dispatch(requestOtp({ countryCode: auth.countryCode, phone: auth.pendingPhone }));
    setDigits(['', '', '', '', '', '']);
    setLocalError(null);
    setCountdown(30);
    inputRefs.current[0]?.focus();
    dispatch(showToast({ message: 'A new 6-digit code has been sent.' }));
  };

  const handleFillDemoCode = () => {
    if (!auth.generatedOtp) return;
    setDigits(auth.generatedOtp.split(''));
    setLocalError(null);
    dispatch(setOtpError(null));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const entered = digits.join('');
    const formatErr = validateOtpCode(entered);
    if (formatErr) {
      setLocalError(formatErr);
      return;
    }

    if (entered !== auth.generatedOtp) {
      const mismatchMsg = 'The verification code does not match. Please check and try again.';
      setLocalError(mismatchMsg);
      dispatch(setOtpError(mismatchMsg));
      return;
    }

    dispatch(verifyOtpSuccess());
    dispatch(
      showToast({
        message:
          redirectTarget === '/bag'
            ? 'Mobile verified! Returning to your bag for checkout.'
            : 'Mobile verified! Welcome back to Sonali Cakes.',
      })
    );
    navigate(redirectTarget, { replace: true });
  };

  const maskedPhone = auth.pendingPhone
    ? `${auth.countryCode} ••••••${auth.pendingPhone.slice(-4)}`
    : '';

  return (
    <div className="max-w-lg mx-auto px-5 py-12 md:py-20 pb-28">
      <div className="bg-surface-container-lowest rounded-[2rem] p-7 md:p-10 card-shadow space-y-7">
        <Link
          to={`/login?redirect=${encodeURIComponent(redirectTarget)}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-primary hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Change Number</span>
        </Link>

        <div>
          <div className="w-12 h-12 rounded-2xl bg-surface-container-low text-primary flex items-center justify-center mb-5">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl text-on-surface mb-2">Verify Your Mobile</h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            Enter the 6-digit code sent to{' '}
            <span className="font-semibold text-on-surface tabular-nums">{maskedPhone}</span>.
          </p>
        </div>

        {/* Studio Demo Code Helper for seamless testing */}
        {auth.generatedOtp && (
          <div className="p-4 rounded-2xl bg-surface-container-low flex items-center justify-between gap-3">
            <div className="text-xs text-on-surface-variant">
              <span className="block font-semibold text-on-surface">SMS Preview Code</span>
              <span className="font-mono text-sm text-primary font-bold tracking-widest tabular-nums">
                {auth.generatedOtp}
              </span>
            </div>
            <button
              type="button"
              onClick={handleFillDemoCode}
              className="px-3.5 py-2 rounded-xl bg-secondary-container text-on-secondary-container text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0"
            >
              Auto-Fill Code
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <div>
            <div className="grid grid-cols-6 gap-2 sm:gap-3" role="group" aria-label="6-digit OTP">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  onPaste={handlePaste}
                  aria-label={`Verification digit ${idx + 1}`}
                  aria-invalid={Boolean(localError || auth.otpError)}
                  className={`h-13 sm:h-14 w-full text-center text-xl font-serif font-bold rounded-xl bg-surface-container-low border tabular-nums focus:outline-none focus:ring-2 transition-all ${
                    localError || auth.otpError
                      ? 'border-red-500 text-red-600 dark:text-red-400 focus:ring-red-400/40'
                      : 'border-outline-variant/40 text-on-surface focus:ring-primary/40 focus:border-primary'
                  }`}
                />
              ))}
            </div>
            {(localError || auth.otpError) && (
              <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-3">
                {localError || auth.otpError}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-4 px-6 bg-primary text-on-primary rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-lg hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Verify &amp; Continue</span>
          </button>
        </form>

        <div className="flex items-center justify-between pt-2 border-t border-outline-variant/20 text-xs">
          <span className="text-on-surface-variant">Didn&apos;t receive the SMS?</span>
          <button
            type="button"
            disabled={countdown > 0}
            onClick={handleResend}
            className={`inline-flex items-center gap-1.5 font-semibold tabular-nums ${
              countdown > 0
                ? 'text-on-surface-variant opacity-60 cursor-not-allowed'
                : 'text-primary hover:underline cursor-pointer'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{countdown > 0 ? `Resend in ${countdown}s` : 'Resend Code'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
