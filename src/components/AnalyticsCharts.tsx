import { ArrowUpRight, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FLAVOR_DEMAND_METRICS, MONTHLY_ANALYTICS_12M } from '../data/catalog';
import { useAppDispatch } from '../store';
import { setActiveCategory } from '../store/catalogSlice';
import { ProductCategory } from '../types';

type MetricMode = 'spend' | 'orders' | 'bouquetsPaired';
type RangeMode = '6m' | '12m';

interface CategoryMixItem {
  category: ProductCategory;
  label: string;
  percent: number;
  orders: number;
  color: string;
}

const CATEGORY_MIX: CategoryMixItem[] = [
  { category: 'Flavour', label: 'Flavour Cakes', percent: 38, orders: 294, color: 'var(--color-primary)' },
  { category: 'Designer', label: 'Designer Cakes', percent: 28, orders: 216, color: 'var(--color-secondary)' },
  { category: 'Bouquets', label: 'Floral Bouquets', percent: 20, orders: 154, color: '#c48390' },
  { category: 'Bento', label: 'Bento Cakes', percent: 14, orders: 108, color: 'var(--color-tertiary)' },
];

export function AnalyticsCharts() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const [metric, setMetric] = useState<MetricMode>('spend');
  const [range, setRange] = useState<RangeMode>('12m');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(11);
  const [activeSlice, setActiveSlice] = useState<number>(0);
  const [activeFlavorId, setActiveFlavorId] = useState<string>(FLAVOR_DEMAND_METRICS[0].id);

  const chartData = useMemo(() => {
    return range === '6m' ? MONTHLY_ANALYTICS_12M.slice(-6) : MONTHLY_ANALYTICS_12M;
  }, [range]);

  const safeHoverIdx = hoveredIdx !== null && hoveredIdx < chartData.length ? hoveredIdx : chartData.length - 1;
  const activePoint = chartData[safeHoverIdx];

  const maxVal = useMemo(() => {
    const vals = chartData.map((d) => d[metric]);
    return Math.max(...vals, 1) * 1.15;
  }, [chartData, metric]);

  // SVG dimensions for smooth responsive scaling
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
    spend: 'Studio Spend',
    orders: 'Total Orders',
    bouquetsPaired: 'Bouquets Paired',
  };

  // Donut geometry
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    let offset = 0;
    return CATEGORY_MIX.map((item, idx) => {
      const length = (item.percent / 100) * circumference;
      const seg = { ...item, idx, dashArray: `${length} ${circumference - length}`, dashOffset: -offset };
      offset += length;
      return seg;
    });
  }, [circumference]);

  const focusedCategory = CATEGORY_MIX[activeSlice];
  const maxFlavorOrders = Math.max(...FLAVOR_DEMAND_METRICS.map((f) => f.orders));

  return (
    <section aria-label="Bakery Analytics and Tasting Insights" className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold mb-1.5">
            Atelier Telemetry
          </p>
          <h2 className="font-serif text-3xl text-on-surface tracking-tight">
            Tasting &amp; Order Insights
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low">
            {(['spend', 'orders', 'bouquetsPaired'] as MetricMode[]).map((m) => (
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
                {m === 'spend' ? 'Revenue' : m === 'orders' ? 'Orders' : 'Pairings'}
              </button>
            ))}
          </div>

          <div className="inline-flex p-1 rounded-xl bg-surface-container-low">
            {(['6m', '12m'] as RangeMode[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase transition-all cursor-pointer ${
                  range === r
                    ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Grid: Area Chart + Donut Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Chart 1: Smooth Area Chart */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-3xl p-6 md:p-8 editorial-shadow flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-on-surface-variant font-medium">
                {metricLabel[metric]} · {activePoint.month}
              </span>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="font-serif text-3xl md:text-4xl text-on-surface tabular-nums">
                  {formatMetricValue(activePoint[metric], metric)}
                </span>
                <span className="text-xs font-medium text-primary tabular-nums">
                  {activePoint.orders} orders · {activePoint.bouquetsPaired} floral pairings
                </span>
              </div>
            </div>
            <span className="text-xs text-on-surface-variant">Hover or tap points to inspect</span>
          </div>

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

              {/* Horizontal Gridlines */}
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
                      {metric === 'spend' ? `$${(gridVal / 1000).toFixed(1)}k` : gridVal}
                    </text>
                  </g>
                );
              })}

              {/* Area Fill */}
              <path d={areaPath} fill="url(#sonaliAreaGrad)" />

              {/* Smooth Curve */}
              <path
                d={smoothLinePath}
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="3"
                strokeLinecap="round"
              />

              {/* Active Crosshair */}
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

              {/* Data Points + Month Labels */}
              {points.map((pt, i) => {
                const isSelected = i === safeHoverIdx;
                return (
                  <g key={pt.data.month}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 6.5 : 4}
                      fill={isSelected ? 'var(--color-primary)' : 'var(--color-surface-container-lowest)'}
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
                    {/* Invisible generous hit target for mouse & touch */}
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
        </div>

        {/* Chart 2: Collection Mix Donut */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-3xl p-6 md:p-8 editorial-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif text-xl text-on-surface">Collection Mix</h3>
              <p className="text-xs text-on-surface-variant">Tap a slice to explore category</p>
            </div>
            <button
              type="button"
              onClick={() => {
                dispatch(setActiveCategory(focusedCategory.category));
                navigate('/shop');
              }}
              className="text-xs font-semibold text-primary inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              Shop {focusedCategory.category}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6 my-auto">
            <div className="relative w-40 h-40 shrink-0">
              <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
                {donutSegments.map((seg) => {
                  const isActive = seg.idx === activeSlice;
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
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="font-serif text-2xl text-on-surface tabular-nums">
                  {focusedCategory.percent}%
                </span>
                <span className="text-[11px] text-on-surface-variant font-medium">
                  {focusedCategory.orders} orders
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {CATEGORY_MIX.map((item, idx) => {
                const isActive = idx === activeSlice;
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
        </div>
      </div>

      {/* Chart 3: Signature Flavor Popularity Interactive Bar Chart */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-8 editorial-shadow">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h3 className="font-serif text-xl text-on-surface">
              Most Requested Botanical &amp; Flavour Profiles
            </h3>
            <p className="text-xs text-on-surface-variant">
              Seasonal demand across studio commissions &amp; storefront orders
            </p>
          </div>
          <span className="text-xs font-medium text-primary">Click any bar to view confection</span>
        </div>

        <div className="space-y-4">
          {FLAVOR_DEMAND_METRICS.map((item) => {
            const widthPct = Math.round((item.orders / maxFlavorOrders) * 100);
            const isSelected = activeFlavorId === item.id;
            return (
              <div
                key={item.id}
                onMouseEnter={() => setActiveFlavorId(item.id)}
                onClick={() => navigate(`/product/${item.productSlug}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/product/${item.productSlug}`);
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
                    <span className="font-semibold text-primary">+{item.growthPct}% YoY</span>
                    <span className="font-bold text-on-surface">{item.orders} orders</span>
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
    </section>
  );
}
