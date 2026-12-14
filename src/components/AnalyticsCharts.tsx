import { ArrowUpRight, Loader2, RefreshCw, Star } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, listFirestoreUserOrderIds } from '../firebase';
import { useAppDispatch, useAppSelector } from '../store';
import { setActiveCategory } from '../store/catalogSlice';
import { LiveAnalyticsResponse, ProductCategory } from '../types';

type MetricMode = 'spend' | 'orders' | 'itemsCount';

export function AnalyticsCharts() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const products = useAppSelector((s) => s.catalog.products);
  const customerPhone = useAppSelector((s) => s.account.profile.phone);
  const isAuthenticated = useAppSelector((s) => s.account.auth.isAuthenticated);
  const uid = useAppSelector((s) => s.account.auth.uid);

  const [analytics, setAnalytics] = useState<LiveAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [metric, setMetric] = useState<MetricMode>('spend');
  const [hoveredIdx, setHoveredIdx] = useState<number>(5);
  const [activeSlice, setActiveSlice] = useState<number>(0);
  const [activeProductId, setActiveProductId] = useState<string>('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers: Record<string, string> = {};
      const params = new URLSearchParams();
      if (isAuthenticated && auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken();
        headers.Authorization = `Bearer ${idToken}`;
        if (customerPhone) {
          params.set('phone', customerPhone);
        }
        if (uid) {
          const orderIds = await listFirestoreUserOrderIds(uid).catch(() => [] as string[]);
          if (orderIds.length > 0) {
            params.set('orderIds', orderIds.join(','));
          }
        }
      }
      const qs = params.toString();
      const res = await fetch(`/api/analytics${qs ? `?${qs}` : ''}`, { headers });
      const data = (await res.json()) as LiveAnalyticsResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load live bakery insights.');
      }
      setAnalytics(data);
      if (data.monthlyActivity?.length) {
        setHoveredIdx(data.monthlyActivity.length - 1);
      }
      if (data.topProducts?.length) {
        setActiveProductId((prev) => prev || data.topProducts[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch live analytics.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, customerPhone, uid]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const chartData = analytics?.monthlyActivity || [];
  const categoryMix = analytics?.categoryMix || [];
  const topProducts = analytics?.topProducts || [];

  const safeHoverIdx =
    chartData.length > 0 ? Math.min(hoveredIdx, chartData.length - 1) : 0;
  const activePoint = chartData[safeHoverIdx];

  const maxVal = useMemo(() => {
    if (chartData.length === 0) return 10;
    const vals = chartData.map((d) => d[metric]);
    return Math.max(...vals, 1) * 1.15;
  }, [chartData, metric]);

  const W = 640;
  const H = 230;
  const PAD_X = 28;
  const PAD_TOP = 24;
  const PAD_BOTTOM = 30;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_TOP - PAD_BOTTOM;

  const points = useMemo(() => {
    return chartData.map((d, i) => {
      const x = PAD_X + (chartData.length > 1 ? (i / (chartData.length - 1)) * plotW : plotW / 2);
      const y = PAD_TOP + plotH - (d[metric] / maxVal) * plotH;
      return { x, y, data: d };
    });
  }, [chartData, metric, maxVal, plotW, plotH]);

  const smoothLinePath = useMemo(() => {
    if (points.length === 0) return '';
    return points.reduce((acc, p, i, arr) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = arr[i - 1];
      const cpX = (prev.x + p.x) / 2;
      return `${acc} C ${cpX} ${prev.y}, ${cpX} ${p.y}, ${p.x} ${p.y}`;
    }, '');
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return '';
    const last = points[points.length - 1];
    const first = points[0];
    return `${smoothLinePath} L ${last.x} ${PAD_TOP + plotH} L ${first.x} ${PAD_TOP + plotH} Z`;
  }, [smoothLinePath, points, plotH]);

  const formatMetricValue = (val: number, mode: MetricMode) => {
    if (mode === 'spend') return `$${val.toLocaleString()}`;
    return `${val.toLocaleString()}`;
  };

  const metricLabel: Record<MetricMode, string> = {
    spend: 'Your Monthly Spend',
    orders: 'Your Orders',
    itemsCount: 'Creations Ordered',
  };

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    let offset = 0;
    return categoryMix.map((item, idx) => {
      const length = (item.percent / 100) * circumference;
      const seg = {
        ...item,
        idx,
        dashArray: `${length} ${Math.max(0, circumference - length)}`,
        dashOffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [categoryMix, circumference]);

  const safeSliceIdx =
    categoryMix.length > 0 ? Math.min(activeSlice, categoryMix.length - 1) : 0;
  const focusedCategory = categoryMix[safeSliceIdx];

  const maxMetricScore = useMemo(() => {
    if (topProducts.length === 0) return 1;
    return Math.max(...topProducts.map((p) => p.reviews || Math.round(p.rating * 10)), 1);
  }, [topProducts]);

  const navigateToProduct = (productSlug: string, category: ProductCategory) => {
    const exactMatch = products.find((p) => p.slug === productSlug);
    if (exactMatch) {
      navigate(`/product/${exactMatch.slug}`);
      return;
    }
    const categoryMatch =
      products.find((p) => p.category === category || p.tags.includes(category)) || products[0];
    if (categoryMatch) {
      navigate(`/product/${categoryMatch.slug}`);
      return;
    }
    navigate('/shop');
  };

  if (loading && !analytics) {
    return (
      <section aria-label="Bakery Analytics" className="bg-surface-container-lowest rounded-3xl p-10 text-center editorial-shadow">
        <Loader2 className="w-6 h-6 text-primary mx-auto animate-spin mb-3" />
        <p className="text-sm text-on-surface-variant">Loading live catalog &amp; order insights...</p>
      </section>
    );
  }

  if (error && !analytics) {
    return (
      <section aria-label="Bakery Analytics Error" className="bg-surface-container-lowest rounded-3xl p-8 text-center editorial-shadow space-y-3">
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        <button
          type="button"
          onClick={loadAnalytics}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-primary hover:underline cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Insights Sync</span>
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Live Bakery Insights" className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold mb-1.5">
            Live Kitchen Data
          </p>
          <h2 className="font-serif text-3xl text-on-surface tracking-tight">
            Catalog &amp; Order Insights
          </h2>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-surface-container-low">
          {(['spend', 'orders', 'itemsCount'] as MetricMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                metric === m
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {m === 'spend' ? 'Spend' : m === 'orders' ? 'Orders' : 'Items'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Activity Area Chart + Catalog Mix Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-3xl p-6 md:p-8 editorial-shadow flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                {metricLabel[metric]} · {activePoint?.month || 'Recent'}
              </span>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-serif text-3xl md:text-4xl text-on-surface tabular-nums">
                  {activePoint ? formatMetricValue(activePoint[metric], metric) : '$0'}
                </span>
                {activePoint && (
                  <span className="text-xs font-medium text-primary tabular-nums">
                    {activePoint.orders} orders · {activePoint.itemsCount} creations
                  </span>
                )}
              </div>
            </div>
            <span className="text-xs text-on-surface-variant">
              {isAuthenticated
                ? 'Synced from your verified order history'
                : 'Sign in to view your personal monthly activity'}
            </span>
          </div>

          {points.length > 0 && (
            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full h-56 md:h-64 overflow-visible select-none"
                role="img"
                aria-label={`Interactive ${metricLabel[metric]} chart`}
              >
                <defs>
                  <linearGradient id="sonaliAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = PAD_TOP + plotH - ratio * plotH;
                  const gridVal = Math.round(maxVal * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={PAD_X}
                        y1={y}
                        x2={W - PAD_X}
                        y2={y}
                        stroke="var(--color-outline-variant)"
                        strokeOpacity="0.25"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={PAD_X - 6}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-on-surface-variant text-[10px] tabular-nums"
                      >
                        {metric === 'spend' ? `$${gridVal}` : gridVal}
                      </text>
                    </g>
                  );
                })}

                <path d={areaPath} fill="url(#sonaliAreaGrad)" />
                <path
                  d={smoothLinePath}
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {points[safeHoverIdx] && (
                  <line
                    x1={points[safeHoverIdx].x}
                    y1={PAD_TOP}
                    x2={points[safeHoverIdx].x}
                    y2={PAD_TOP + plotH}
                    stroke="var(--color-primary)"
                    strokeOpacity="0.35"
                    strokeDasharray="3 3"
                  />
                )}

                {points.map((pt, i) => {
                  const isSelected = i === safeHoverIdx;
                  return (
                    <g key={pt.data.month}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 6.5 : 4}
                        fill={
                          isSelected
                            ? 'var(--color-primary)'
                            : 'var(--color-surface-container-lowest)'
                        }
                        stroke="var(--color-primary)"
                        strokeWidth={isSelected ? 3 : 2}
                        className="transition-all duration-150"
                      />
                      <text
                        x={pt.x}
                        y={H - 6}
                        textAnchor="middle"
                        className={`text-[11px] font-medium ${
                          isSelected ? 'fill-primary font-bold' : 'fill-on-surface-variant'
                        }`}
                      >
                        {pt.data.month}
                      </text>
                      <rect
                        x={pt.x - plotW / (points.length * 2)}
                        y={0}
                        width={plotW / points.length}
                        height={H}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(i)}
                        onClick={() => setHoveredIdx(i)}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Chart 2: Live Collection Mix Donut */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-3xl p-6 md:p-8 editorial-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif text-xl text-on-surface">Live Collection Mix</h3>
              <p className="text-xs text-on-surface-variant">Derived from active studio menu</p>
            </div>
            {focusedCategory && (
              <button
                type="button"
                onClick={() => {
                  dispatch(setActiveCategory(focusedCategory.category as ProductCategory));
                  navigate('/shop');
                }}
                className="text-xs font-semibold text-primary inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                Shop {focusedCategory.category}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {categoryMix.length === 0 ? (
            <p className="text-sm text-on-surface-variant py-12 text-center">
              No active catalog categories available yet.
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6 my-auto">
              <div className="relative w-40 h-40 shrink-0">
                <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
                  {donutSegments.map((seg) => {
                    const isActive = seg.idx === safeSliceIdx;
                    return (
                      <circle
                        key={seg.category}
                        cx="75"
                        cy="75"
                        r={radius}
                        fill="transparent"
                        stroke={seg.color}
                        strokeWidth={isActive ? 20 : 14}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setActiveSlice(seg.idx)}
                        onClick={() => setActiveSlice(seg.idx)}
                      />
                    );
                  })}
                </svg>
                {focusedCategory && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="font-serif text-2xl text-on-surface tabular-nums">
                      {focusedCategory.percent}%
                    </span>
                    <span className="text-[11px] text-on-surface-variant font-medium">
                      {focusedCategory.count} items
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 w-full space-y-2.5">
                {categoryMix.map((item, idx) => {
                  const isActive = idx === safeSliceIdx;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onMouseEnter={() => setActiveSlice(idx)}
                      onClick={() => setActiveSlice(idx)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-surface-container-low' : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-xs font-medium text-on-surface truncate">
                          {item.label}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-primary tabular-nums ml-2">
                        {item.percent}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Chart 3: Top Rated Creations from Admin DB */}
      {topProducts.length > 0 && (
        <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-8 editorial-shadow">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <h3 className="font-serif text-xl text-on-surface">
                Highest-Rated Kitchen Creations
              </h3>
              <p className="text-xs text-on-surface-variant">
                Live catalog rankings across {analytics?.totalCatalogCount || topProducts.length}{' '}
                active confections
              </p>
            </div>
            <span className="text-xs font-medium text-primary">Click any item to view</span>
          </div>

          <div className="space-y-4">
            {topProducts.map((item) => {
              const score = item.reviews || Math.round(item.rating * 10);
              const widthPct = Math.max(12, Math.round((score / maxMetricScore) * 100));
              const isSelected = activeProductId === item.id;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setActiveProductId(item.id)}
                  onClick={() => navigateToProduct(item.productSlug, item.category)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigateToProduct(item.productSlug, item.category);
                    }
                  }}
                  className={`group rounded-2xl p-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-3">
                      <span className="font-serif text-base text-on-surface group-hover:text-primary transition-colors">
                        {item.name}
                      </span>
                      <span className="text-xs text-on-surface-variant">· {item.category}</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1 text-on-surface-variant">
                        <Star className="w-3.5 h-3.5 text-primary fill-primary" />
                        {item.rating.toFixed(1)}
                      </span>
                      <span className="font-semibold text-primary">
                        {item.reviews} reviews
                      </span>
                      <span className="font-bold text-on-surface">${item.price.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: isSelected
                          ? 'var(--color-primary)'
                          : 'var(--color-secondary)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
