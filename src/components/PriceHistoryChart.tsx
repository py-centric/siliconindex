import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PriceHistoryPoint, RegionCode } from '../types/hardware';
import {
  analyzePriceTrend,
  filterHistoryByRange,
  formatCurrency,
  type TimeRangeKey,
} from '../utils/pricing';
import {
  convertUsdToRegion,
  formatLocalAmount,
  getRegionConfig,
  localizeRetailerName,
} from '../utils/regions';
import { Tooltip } from './Tooltip';

interface PriceHistoryChartProps {
  history: PriceHistoryPoint[];
  msrp: number;
  targetPrice?: number;
  region?: RegionCode;
  theme?: 'light' | 'dark';
}

interface ChartDatum {
  date: string;
  shortDate: string;
  price: number;
  movingAvg: number;
  usdPrice: number;
  retailer: string;
}

const RANGES: TimeRangeKey[] = ['30D', '90D', '6M', '1Y'];

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${monthNames[monthIdx]} ${parts[2]}`;
}

function formatCompactAxisTick(value: number, region: RegionCode): string {
  const cfg = getRegionConfig(region);
  const prefix = region === 'ZA' ? `${cfg.currencySymbol} ` : cfg.currencySymbol;
  if (Math.abs(value) >= 10000) {
    const inK = Math.round((value / 1000) * 10) / 10;
    return `${prefix}${inK}k`;
  }
  return `${prefix}${Math.round(value).toLocaleString('en-US')}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
  region: RegionCode;
  localMsrp: number;
  showMovingAvg: boolean;
}

function PriceTooltip({
  active,
  payload,
  region,
  localMsrp,
  showMovingAvg,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0].payload;
  const delta = datum.price - localMsrp;
  const deltaPct = localMsrp > 0 ? Math.round((delta / localMsrp) * 1000) / 10 : 0;

  return (
    <div className="glass-popover rounded-2xl px-3.5 py-2.5">
      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
        {datum.date}
      </div>
      <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-50">
        {formatLocalAmount(datum.price, region)}
      </div>
      {showMovingAvg && (
        <div className="mt-0.5 font-mono text-[11px] text-indigo-600 tabular-nums dark:text-indigo-400">
          3-Pt Moving Avg: {formatLocalAmount(datum.movingAvg, region)}
        </div>
      )}
      <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
        Lowest at <span className="font-medium">{datum.retailer}</span>
      </div>
      <div
        className={`mt-1 font-mono text-[11px] font-medium tabular-nums ${
          delta <= 0
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-amber-600 dark:text-amber-400'
        }`}
      >
        {delta <= 0 ? `${deltaPct}% vs MSRP` : `+${deltaPct}% above MSRP`}
      </div>
    </div>
  );
}

export function PriceHistoryChart({
  history,
  msrp,
  targetPrice,
  region = 'US',
  theme = 'light',
}: PriceHistoryChartProps) {
  const [range, setRange] = useState<TimeRangeKey>('1Y');
  const [showMovingAvg, setShowMovingAvg] = useState(true);

  const visibleHistory = useMemo(
    () => filterHistoryByRange(history, range),
    [history, range]
  );

  const trend = useMemo(() => analyzePriceTrend(visibleHistory), [visibleHistory]);

  const chartData: ChartDatum[] = useMemo(() => {
    const localized = visibleHistory.map((pt) => ({
      date: pt.date,
      shortDate: formatShortDate(pt.date),
      price: convertUsdToRegion(pt.price, region),
      usdPrice: pt.price,
      retailer: localizeRetailerName(pt.retailer, region),
    }));

    return localized.map((pt, idx) => {
      const start = Math.max(0, idx - 2);
      const windowSlice = localized.slice(start, idx + 1);
      const avg = Math.round(
        windowSlice.reduce((sum, item) => sum + item.price, 0) / windowSlice.length
      );
      return {
        ...pt,
        movingAvg: avg,
      };
    });
  }, [visibleHistory, region]);

  const localMsrp = useMemo(() => convertUsdToRegion(msrp, region), [msrp, region]);
  const localTarget = useMemo(
    () => (targetPrice ? convertUsdToRegion(targetPrice, region) : undefined),
    [targetPrice, region]
  );

  const { yMin, yMax } = useMemo(() => {
    const vals = [
      ...chartData.map((d) => d.price),
      ...(showMovingAvg ? chartData.map((d) => d.movingAvg) : []),
      localMsrp,
      ...(localTarget ? [localTarget] : []),
    ];
    if (vals.length === 0) return { yMin: 0, yMax: 100 };
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const step = region === 'ZA' ? 500 : 25;
    const min = Math.max(0, Math.floor((rawMin * 0.94) / step) * step);
    const max = Math.ceil((rawMax * 1.05) / step) * step;
    return { yMin: min, yMax: Math.max(max, min + step) };
  }, [chartData, localMsrp, localTarget, region, showMovingAvg]);

  const isDark = theme === 'dark';
  const strokeColor = isDark ? '#60A5FA' : '#2563EB';
  const avgStrokeColor = isDark ? '#A5B4FC' : '#6366F1';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.28)';
  const axisTickColor = isDark ? '#94A3B8' : '#64748B';
  const msrpLineColor = isDark ? '#64748B' : '#94A3B8';
  const targetLineColor = isDark ? '#34D399' : '#059669';
  const latestPoint = chartData[chartData.length - 1];
  const regionCfg = getRegionConfig(region);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Historical Market Price Trend ({regionCfg.currencyCode})
          </h3>
          {latestPoint && (
            <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Latest ({latestPoint.date}) · {formatLocalAmount(latestPoint.price, region)} at{' '}
              {latestPoint.retailer}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tooltip content="Toggle 3-point smoothed moving average trend line">
            <button
              type="button"
              data-testid="toggle-moving-avg-btn"
              aria-pressed={showMovingAvg}
              onClick={() => setShowMovingAvg((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                showMovingAvg
                  ? 'border-indigo-500/40 bg-indigo-50/80 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200/80 bg-white/75 text-slate-600 hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-900/75 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Moving Avg
            </button>
          </Tooltip>

          <div
            className="inline-flex items-center gap-1 rounded-2xl bg-slate-200/70 p-1 backdrop-blur-md dark:bg-slate-800/80"
            role="group"
            aria-label="Chart timeframe"
          >
            {RANGES.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`rounded-xl px-3 py-1 font-mono text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
                  range === key
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 gap-4 border-y border-slate-200/80 py-3 sm:grid-cols-4 dark:border-slate-800/80">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Period Low</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatCurrency(trend.lowestPrice, region)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Period Average</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatCurrency(trend.averagePrice, region)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Period High</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatCurrency(trend.highestPrice, region)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Trend ({range})</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              trend.changePct <= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {trend.changePct > 0 ? `+${trend.changePct}%` : `${trend.changePct}%`}
          </div>
        </div>
      </div>

      {/* Compact inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 bg-blue-600 dark:bg-blue-400" aria-hidden="true" />
          Lowest Market Price
        </span>
        {showMovingAvg && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-0 w-3.5 border-t-2 border-dotted border-indigo-500 dark:border-indigo-300"
              aria-hidden="true"
            />
            3-Pt Moving Avg
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <span className="h-0 w-3.5 border-t border-dashed border-slate-400" aria-hidden="true" />
          MSRP ({formatLocalAmount(localMsrp, region)})
        </span>
        {localTarget && (
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            <span
              className="h-0 w-3.5 border-t border-dashed border-emerald-600 dark:border-emerald-400"
              aria-hidden="true"
            />
            Alert Target ({formatLocalAmount(localTarget, region)})
          </span>
        )}
      </div>

      {/* Interactive Recharts LineChart Visualization */}
      <div
        className="h-[264px] w-full min-w-0"
        data-testid="price-history-rechart"
        role="img"
        aria-label={`Interactive historical market price line chart over ${range} in ${regionCfg.currencyCode}`}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart
            data={chartData}
            margin={{ top: 12, right: 16, left: 6, bottom: 4 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke={gridColor}
            />

            <XAxis
              dataKey="shortDate"
              tick={{ fill: axisTickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              tickLine={false}
              axisLine={{ stroke: gridColor }}
              minTickGap={24}
            />

            <YAxis
              domain={[yMin, yMax]}
              width={region === 'ZA' ? 72 : 58}
              tickFormatter={(val: number) => formatCompactAxisTick(val, region)}
              tick={{ fill: axisTickColor, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              tickLine={false}
              axisLine={false}
            />

            <RechartsTooltip
              content={
                <PriceTooltip
                  region={region}
                  localMsrp={localMsrp}
                  showMovingAvg={showMovingAvg}
                />
              }
              cursor={{ stroke: strokeColor, strokeOpacity: 0.35, strokeWidth: 1.25 }}
            />

            <ReferenceLine
              y={localMsrp}
              stroke={msrpLineColor}
              strokeDasharray="4 4"
              strokeWidth={1.25}
            />

            {localTarget !== undefined && (
              <ReferenceLine
                y={localTarget}
                stroke={targetLineColor}
                strokeDasharray="5 3"
                strokeWidth={1.5}
              />
            )}

            {showMovingAvg && (
              <Line
                type="monotone"
                dataKey="movingAvg"
                name="Moving Average"
                stroke={avgStrokeColor}
                strokeWidth={1.75}
                strokeDasharray="4 4"
                dot={false}
                activeDot={{ r: 3.5, fill: avgStrokeColor }}
                isAnimationActive={false}
              />
            )}

            <Line
              type="monotone"
              dataKey="price"
              name="Lowest Market Price"
              stroke={strokeColor}
              strokeWidth={2.5}
              dot={{
                r: 3,
                fill: strokeColor,
                stroke: isDark ? '#0B0F17' : '#FFFFFF',
                strokeWidth: 1.5,
              }}
              activeDot={{
                r: 6,
                fill: strokeColor,
                stroke: isDark ? '#0B0F17' : '#FFFFFF',
                strokeWidth: 2.5,
              }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
