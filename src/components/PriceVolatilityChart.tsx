import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Calendar,
  Clock,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  HardwareProduct,
  PriceHistoryPoint,
  RegionCode,
} from '../types/hardware';
import {
  buildSixMonthPriceVolatilityReport,
  getProductReleaseTelemetry,
  type ReleaseLifecycleStatus,
  type SixMonthVolatilityDatum,
  type VolatilityRegimeLabel,
} from '../utils/priceVolatilityAndReleases';
import {
  convertUsdToRegion,
  formatLocalAmount,
  getRegionConfig,
} from '../utils/regions';

interface PriceVolatilityChartProps {
  history: PriceHistoryPoint[];
  msrp: number;
  region?: RegionCode;
  theme?: 'light' | 'dark';
}

function getRegimeBadgeStyle(regime: VolatilityRegimeLabel): string {
  switch (regime) {
    case 'Launch Premium Decay':
    case 'Downward Correction':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'High Dispersion':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300';
    default:
      return 'border-blue-500/35 bg-blue-500/10 text-blue-700 dark:text-blue-300';
  }
}

function formatCompactTick(value: number, region: RegionCode): string {
  const cfg = getRegionConfig(region);
  const prefix = region === 'ZA' ? `${cfg.currencySymbol} ` : cfg.currencySymbol;
  if (Math.abs(value) >= 10000) {
    return `${prefix}${(value / 1000).toFixed(1)}k`;
  }
  return `${prefix}${Math.round(value).toLocaleString('en-US')}`;
}

interface VolatilityTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: SixMonthVolatilityDatum }>;
  region: RegionCode;
  mode: 'corridor' | 'swings';
}

function VolatilityTooltip({
  active,
  payload,
  region,
  mode,
}: VolatilityTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;

  return (
    <div className="glass-popover rounded-2xl px-3.5 py-2.5 text-xs">
      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
        {d.date} · {d.retailer}
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-4">
        <span className="text-slate-500 dark:text-slate-400">Market Price:</span>
        <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-50">
          {formatLocalAmount(d.price, region)}
        </span>
      </div>
      {mode === 'corridor' ? (
        <>
          <div className="mt-0.5 flex items-baseline justify-between gap-4 font-mono text-[11px] tabular-nums">
            <span className="text-slate-500 dark:text-slate-400">6M Rolling Mean:</span>
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {formatLocalAmount(d.rollingMean, region)}
            </span>
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-4 font-mono text-[11px] tabular-nums">
            <span className="text-slate-500 dark:text-slate-400">±1σ Volatility Band:</span>
            <span className="text-slate-700 dark:text-slate-300">
              {formatLocalAmount(d.lowerBand, region)} - {formatLocalAmount(d.upperBand, region)}
            </span>
          </div>
        </>
      ) : (
        <div className="mt-0.5 flex items-baseline justify-between gap-4 font-mono text-[11px] tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">Interval Swing:</span>
          <span
            className={
              d.swingPct <= 0
                ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                : 'font-semibold text-rose-600 dark:text-rose-400'
            }
          >
            {d.swingPct > 0 ? `+${d.swingPct}%` : `${d.swingPct}%`} (
            {d.swingDeltaLocal >= 0 ? '+' : ''}
            {formatLocalAmount(d.swingDeltaLocal, region)})
          </span>
        </div>
      )}
    </div>
  );
}

export function PriceVolatilityChart({
  history,
  msrp,
  region = 'US',
  theme = 'light',
}: PriceVolatilityChartProps) {
  const [viewMode, setViewMode] = useState<'corridor' | 'swings'>('corridor');
  const regionCfg = getRegionConfig(region);

  const report = useMemo(
    () => buildSixMonthPriceVolatilityReport(history, msrp, region),
    [history, msrp, region]
  );

  const localMsrp = useMemo(() => convertUsdToRegion(msrp, region), [msrp, region]);

  const { yMin, yMax } = useMemo(() => {
    const vals = [
      ...report.points.map((p) => p.lowerBand),
      ...report.points.map((p) => p.upperBand),
      ...report.points.map((p) => p.price),
      localMsrp,
    ];
    if (vals.length === 0) return { yMin: 0, yMax: 100 };
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const step = region === 'ZA' ? 500 : 25;
    const min = Math.max(0, Math.floor((rawMin * 0.94) / step) * step);
    const max = Math.ceil((rawMax * 1.05) / step) * step;
    return { yMin: min, yMax: Math.max(max, min + step) };
  }, [report.points, localMsrp, region]);

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.26)';
  const axisTickColor = isDark ? '#94A3B8' : '#64748B';
  const bandFillColor = isDark ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.14)';
  const priceLineColor = isDark ? '#38BDF8' : '#0284C7';
  const meanLineColor = isDark ? '#A5B4FC' : '#4F46E5';

  return (
    <div
      data-testid="price-volatility-chart-card"
      className="glass-surface space-y-4 rounded-[26px] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <Activity className="h-3.5 w-3.5" />
              6-Month Historical Price Volatility &amp; Dispersion
            </span>
            <span
              data-testid="volatility-regime-badge"
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRegimeBadgeStyle(
                report.regime
              )}`}
            >
              {report.regime}
            </span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            Last 6 Months Price Corridor &amp; Interval Swings ({regionCfg.currencyCode})
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {report.summary}
          </p>
        </div>

        <div
          role="group"
          aria-label="6-month volatility chart mode"
          className="inline-flex items-center gap-1 rounded-full bg-slate-200/75 p-1 dark:bg-slate-800/85"
        >
          <button
            type="button"
            data-testid="volatility-mode-corridor"
            aria-pressed={viewMode === 'corridor'}
            onClick={() => setViewMode('corridor')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              viewMode === 'corridor'
                ? 'bg-slate-900 text-white shadow-xs dark:bg-indigo-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            ±1σ Price Corridor
          </button>
          <button
            type="button"
            data-testid="volatility-mode-swings"
            aria-pressed={viewMode === 'swings'}
            onClick={() => setViewMode('swings')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              viewMode === 'swings'
                ? 'bg-slate-900 text-white shadow-xs dark:bg-indigo-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Interval Swing %
          </button>
        </div>
      </div>

      {/* 6-Month Volatility KPI Strip */}
      <div className="grid grid-cols-2 gap-3 border-y border-slate-200/80 py-3 sm:grid-cols-4 dark:border-slate-800/80">
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            6M Volatility Score
          </div>
          <div
            data-testid="six-month-volatility-score"
            className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100"
          >
            {report.volatilityIndex} / 100
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            6M Spread (High-Low)
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {formatLocalAmount(report.sixMonthSpread, region)}{' '}
            <span className="text-[11px] font-normal text-slate-500">
              (±{formatLocalAmount(report.standardDeviation, region)} σ)
            </span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Max Interval Swing
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
            ±{report.maxSingleSwingPct}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Net 6-Month Drift
          </div>
          <div
            className={`mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-bold tabular-nums ${
              report.netSixMonthChangePct <= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {report.netSixMonthChangePct <= 0 ? (
              <TrendingDown className="h-3.5 w-3.5" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5" />
            )}
            {report.netSixMonthChangePct > 0
              ? `+${report.netSixMonthChangePct}%`
              : `${report.netSixMonthChangePct}%`}
          </div>
        </div>
      </div>

      {/* Recharts 6-Month Visualization */}
      <div
        data-testid="price-volatility-rechart"
        role="img"
        aria-label={`Recharts 6-month historical price volatility chart (${viewMode}) in ${regionCfg.currencyCode}`}
        className="h-[250px] w-full min-w-0"
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {viewMode === 'corridor' ? (
            <ComposedChart
              data={report.points}
              margin={{ top: 10, right: 16, left: 6, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: axisTickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: gridColor }}
              />
              <YAxis
                domain={[yMin, yMax]}
                width={region === 'ZA' ? 72 : 58}
                tickFormatter={(v: number) => formatCompactTick(v, region)}
                tick={{ fill: axisTickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={false}
              />
              <RechartsTooltip
                content={<VolatilityTooltip region={region} mode="corridor" />}
              />
              <ReferenceLine
                y={localMsrp}
                stroke={axisTickColor}
                strokeDasharray="4 4"
                strokeWidth={1.2}
              />
              <Area
                type="monotone"
                dataKey="upperBand"
                stroke="none"
                fill={bandFillColor}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="rollingMean"
                name="6M Rolling Mean"
                stroke={meanLineColor}
                strokeWidth={1.75}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="price"
                name="Landed Price"
                stroke={priceLineColor}
                strokeWidth={2.5}
                dot={{
                  r: 3.5,
                  fill: priceLineColor,
                  stroke: isDark ? '#0B0F17' : '#FFFFFF',
                  strokeWidth: 1.5,
                }}
                isAnimationActive={false}
              />
            </ComposedChart>
          ) : (
            <ComposedChart
              data={report.points}
              margin={{ top: 10, right: 16, left: 6, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: axisTickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: gridColor }}
              />
              <YAxis
                width={52}
                tickFormatter={(v: number) => `${v > 0 ? `+${v}` : v}%`}
                tick={{ fill: axisTickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={false}
              />
              <RechartsTooltip
                content={<VolatilityTooltip region={region} mode="swings" />}
              />
              <ReferenceLine y={0} stroke={axisTickColor} strokeWidth={1.25} />
              <Bar dataKey="swingPct" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {report.points.map((entry) => (
                  <Cell
                    key={entry.date}
                    fill={entry.swingPct <= 0 ? '#10b981' : '#f43f5e'}
                  />
                ))}
              </Bar>
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Product Release Date & Upcoming Next-Gen Hardware Roadmap Card
// -----------------------------------------------------------------------------

interface ProductReleaseRoadmapCardProps {
  product: HardwareProduct;
}

function getLifecycleBadgeClass(status: ReleaseLifecycleStatus): string {
  switch (status) {
    case 'Recent Launch':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'Upcoming Refresh Announced':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300';
    case 'Mature Value Window':
      return 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    default:
      return 'border-blue-500/35 bg-blue-500/10 text-blue-700 dark:text-blue-300';
  }
}

export function ProductReleaseRoadmapCard({ product }: ProductReleaseRoadmapCardProps) {
  const telemetry = useMemo(() => getProductReleaseTelemetry(product), [product]);

  return (
    <section
      data-testid="product-release-roadmap-card"
      aria-label="Release Date and Upcoming Hardware Roadmap"
      className="glass-surface rounded-[26px] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Calendar className="h-3.5 w-3.5" />
              Silicon Release Cadence &amp; Upcoming Successor Radar
            </span>
            <span
              data-testid="product-lifecycle-badge"
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getLifecycleBadgeClass(
                telemetry.lifecycleStatus
              )}`}
            >
              {telemetry.lifecycleStatus}
            </span>
          </div>
          <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
            Launch History &amp; Next-Gen Release Window for {product.name}
          </h2>
        </div>

        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {telemetry.daysSinceRelease}d in market · Next refresh in{' '}
          <strong className="text-slate-900 dark:text-slate-100">
            {telemetry.daysUntilUpcoming} days
          </strong>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Current Product Exact Launch Date Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white/65 p-4 dark:border-slate-800/80 dark:bg-slate-950/50">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Verified Retail Release Date
            </span>
            <span className="rounded-md bg-slate-200/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {telemetry.releaseQuarter}
            </span>
          </div>
          <div
            data-testid="product-exact-release-date"
            className="mt-2 font-mono text-lg font-bold text-slate-900 dark:text-slate-50"
          >
            {telemetry.formattedReleaseDate}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {telemetry.buyingWindowVerdict}
          </p>
        </div>

        {/* Upcoming Next-Gen / Refresh Target Release Date Card */}
        <div className="rounded-2xl border border-indigo-500/25 bg-indigo-50/40 p-4 dark:border-indigo-400/25 dark:bg-indigo-950/30">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Upcoming Successor / Refresh
            </span>
            <span
              data-testid="product-upcoming-release-date"
              className="inline-flex items-center gap-1 rounded-full bg-indigo-600/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200"
            >
              <Clock className="h-3 w-3" />
              Est. {telemetry.formattedUpcomingDate}
            </span>
          </div>
          <div
            data-testid="product-upcoming-refresh-name"
            className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-50"
          >
            {telemetry.upcomingRefreshName}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {telemetry.upcomingArchitectureNote}
          </p>
        </div>
      </div>
    </section>
  );
}
