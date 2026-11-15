import { CheckCircle2, Sparkles } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { ArtisanImage } from '../components/ArtisanImage';
import { IMAGES } from '../data/catalog';
import { useAppDispatch, useAppSelector } from '../store';
import { submitCommission } from '../store/accountSlice';
import { showToast } from '../store/uiSlice';
import { validateDateMinDays, validateMobileDigits, validateRequiredText } from '../utils/validation';

const PALETTES = ['Blush Peony & Ivory', 'Midnight Cocoa & Gold Leaf', 'Dusty Sage & Lavender', 'Wild Berry Botanical'];
const FLAVOURS = ['Rose & Pistachio', 'Wild Berry Elderflower', '70% Valrhona Truffle', 'Sicilian Lemon Curd'];

interface CommissionErrors {
  eventDate?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
}

export function CustomOrdersPage() {
  const dispatch = useAppDispatch();
  const commissions = useAppSelector((s) => s.account.commissions);
  const profilePhone = useAppSelector((s) => s.account.profile.phone);

  const [eventType, setEventType] = useState('Wedding Celebration');
  const [tiers, setTiers] = useState(3);
  const [guests, setGuests] = useState(60);
  const [palette, setPalette] = useState(PALETTES[0]);
  const [flavour, setFlavour] = useState(FLAVOURS[0]);
  const [eventDate, setEventDate] = useState(
    new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0]
  );
  const [contactPhone, setContactPhone] = useState(profilePhone || '');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<CommissionErrors>({});
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const estimatedTotal = Math.round(140 + tiers * 75 + guests * 2.5);

  const handleCommissionSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: CommissionErrors = {
      eventDate: validateDateMinDays(eventDate, 7, 'Celebration date'),
      contactPhone: validateMobileDigits(contactPhone),
      notes: validateRequiredText(notes, 'Vision & floral notes', 10),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      dispatch(showToast({ message: 'Please review the highlighted commission fields.' }));
      return;
    }

    const id = `COM-${Math.floor(400 + Math.random() * 599)}`;
    dispatch(
      submitCommission({
        id,
        eventType,
        tiers,
        guests,
        palette,
        flavour,
        eventDate,
        estimatedTotal,
        notes: notes.trim(),
        submittedAt: new Date().toLocaleDateString(),
      })
    );
    setSubmittedId(id);
    setNotes('');
    setErrors({});
    dispatch(showToast({ message: `Commission inquiry #${id} received.` }));
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-16 pb-28 md:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left Editorial Preview */}
        <div className="lg:col-span-5 space-y-6">
          <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold block">
            Bespoke Artistry
          </span>
          <h1 className="font-serif text-4xl md:text-5xl text-on-surface leading-tight">
            Commission a <span className="italic text-primary">Sculptural Piece.</span>
          </h1>
          <p className="text-on-surface-variant text-sm md:text-base leading-relaxed">
            Every custom tier is designed in collaboration with our head pastry architect and floral
            director. Configure your celebration below for an instant studio estimate.
          </p>

          <div className="rounded-3xl overflow-hidden aspect-[4/5] bg-surface-container-low editorial-shadow">
            <ArtisanImage
              src={IMAGES.designerCakes}
              alt="Custom tiered designer wedding cake"
              className="w-full h-full object-cover"
            />
          </div>

          {commissions.length > 0 && (
            <div className="bg-surface-container-low rounded-2xl p-5 space-y-3">
              <h2 className="font-serif text-lg text-on-surface">Your Recent Inquiries</h2>
              {commissions.slice(0, 2).map((c) => (
                <div key={c.id} className="text-xs text-on-surface-variant flex justify-between">
                  <span>
                    #{c.id} · {c.eventType} ({c.tiers} tiers)
                  </span>
                  <span className="font-semibold text-primary tabular-nums">
                    ~${c.estimatedTotal}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Interactive Commission Form */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-3xl p-6 md:p-10 card-shadow">
          {submittedId ? (
            <div className="py-12 text-center space-y-5">
              <div className="w-14 h-14 rounded-full bg-secondary-container text-primary mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="font-serif text-3xl text-on-surface">
                Consultation Request #{submittedId} Sent
              </h2>
              <p className="text-sm text-on-surface-variant max-w-md mx-auto">
                Our bespoke atelier will reach out within 24 hours to finalize your floral pairings
                and tasting box for <strong className="text-on-surface">{eventDate}</strong>.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedId(null)}
                className="px-6 py-3 bg-primary text-on-primary rounded-xl text-sm font-semibold cursor-pointer"
              >
                Design Another Piece
              </button>
            </div>
          ) : (
            <form onSubmit={handleCommissionSubmit} noValidate className="space-y-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                    Occasion
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl p-3.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <option>Wedding Celebration</option>
                    <option>Milestone Birthday</option>
                    <option>Editorial &amp; Brand Gala</option>
                    <option>Intimate Anniversary</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                    Celebration Date (7+ days notice)
                  </label>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => {
                      setEventDate(e.target.value);
                      setErrors((prev) => ({
                        ...prev,
                        eventDate: validateDateMinDays(e.target.value, 7, 'Celebration date'),
                      }));
                    }}
                    aria-invalid={Boolean(errors.eventDate)}
                    className={`w-full bg-surface-container-low border rounded-xl p-3.5 text-sm text-on-surface ${
                      errors.eventDate ? 'border-red-500' : 'border-outline-variant/30'
                    }`}
                  />
                  {errors.eventDate && (
                    <p className="text-xs text-red-600 dark:text-red-400">{errors.eventDate}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                  Consultation Mobile Number
                </label>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => {
                    setContactPhone(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      contactPhone: validateMobileDigits(e.target.value),
                    }));
                  }}
                  placeholder="+1 987 654 3210"
                  aria-invalid={Boolean(errors.contactPhone)}
                  className={`w-full bg-surface-container-low border rounded-xl p-3.5 text-sm text-on-surface tabular-nums ${
                    errors.contactPhone ? 'border-red-500' : 'border-outline-variant/30'
                  }`}
                />
                {errors.contactPhone && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.contactPhone}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                    <span>Tier Architecture</span>
                    <span className="text-primary tabular-nums">{tiers} Tiers</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTiers(t)}
                        className={`py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer tabular-nums ${
                          tiers === t
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                    <span>Estimated Guests</span>
                    <span className="text-primary tabular-nums">{guests} guests</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={200}
                    step={5}
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer mt-2"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold block">
                  Botanical Color Palette
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {PALETTES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPalette(p)}
                      className={`px-4 py-2 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                        palette === p
                          ? 'bg-primary text-on-primary border-primary'
                          : 'border-outline-variant/40 text-on-surface hover:border-primary'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold block">
                  Signature Flavour Pairing
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {FLAVOURS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFlavour(f)}
                      className={`px-4 py-2 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                        flavour === f
                          ? 'bg-secondary-container text-on-secondary-container border-primary font-semibold'
                          : 'border-outline-variant/40 text-on-surface hover:border-primary'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs uppercase tracking-widest text-on-surface-variant font-semibold block">
                  Vision &amp; Floral Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      notes: validateRequiredText(e.target.value, 'Vision & floral notes', 10),
                    }));
                  }}
                  placeholder="Share inspiration, venue florals, or dietary requests..."
                  aria-invalid={Boolean(errors.notes)}
                  className={`w-full bg-surface-container-low border rounded-xl p-4 text-sm text-on-surface placeholder:text-outline resize-none focus:outline-none focus:ring-2 ${
                    errors.notes ? 'border-red-500 focus:ring-red-400/40' : 'border-outline-variant/30 focus:ring-primary/40'
                  }`}
                />
                {errors.notes && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.notes}</p>
                )}
              </div>

              <div className="bg-surface-container-low rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-widest text-on-surface-variant block">
                    Estimated Studio Commission
                  </span>
                  <span className="font-serif text-3xl text-primary tabular-nums">
                    ${estimatedTotal.toFixed(2)}
                  </span>
                </div>
                <button
                  type="submit"
                  className="px-7 py-4 bg-primary text-on-primary rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-95 shadow-lg cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Request Tasting &amp; Consultation</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
