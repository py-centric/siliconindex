import { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  BellRing,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Flame,
  Scale,
  Sparkles,
} from 'lucide-react';
import type {
  HardwareProduct,
  RegionCode,
} from '../types/hardware';
import { formatCurrency, getBestOffer } from '../utils/pricing';
import {
  buildQuickDigestCard,
  buildSixMonthPriceVolatilityReport,
  getProductReleaseTelemetry,
  getUpcomingHardwareRoadmap,
  type CatalogueViewMode,
} from '../utils/priceVolatilityAndReleases';
import { localizeRetailerName } from '../utils/regions';
import {
  evaluateLaptopUpgradability,
  getBrandTrustProfile,
  getRetailerTrustProfile,
} from '../utils/trustAndUpgradability';
import { HardwareMedia } from './HardwareMedia';

interface CatalogueReleaseRadarStripProps {
  products: HardwareProduct[];
  region: RegionCode;
  onSelectProduct: (id: string) => void;
}

export function CatalogueReleaseRadarStrip({
  products,
  region,
  onSelectProduct,
}: CatalogueReleaseRadarStripProps) {
  const [expanded, setExpanded] = useState(true);
  const roadmap = getUpcomingHardwareRoadmap(products).slice(0, 4);

  return (
    <section
      data-testid="catalogue-release-radar"
      aria-label="Upcoming and Recent Hardware Release Dates"
      className="glass-surface rounded-[26px] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            <Calendar className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Hardware Release Calendar &amp; Upcoming Next-Gen Radar
              </h2>
              <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                4 Imminent Refreshes Tracked
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified launch dates alongside projected next-gen silicon refresh windows (Zen 6, RTX 50-Ti, M5 Max, Galaxy S27)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/80 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          {expanded ? (
            <>
              Hide Radar <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Show Release Dates <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {roadmap.map(({ product, telemetry }) => {
            const best = getBestOffer(product);
            return (
              <div
                key={product.id}
                data-testid={`release-radar-card-${product.id}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/70 p-3.5 transition-colors hover:border-indigo-400/60 dark:border-slate-800/80 dark:bg-slate-950/55"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      Released {telemetry.formattedReleaseDate}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300">
                      <Clock className="h-2.5 w-2.5" />
                      Next in {telemetry.daysUntilUpcoming}d
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className="mt-1.5 text-left text-xs font-bold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                  >
                    {product.name}
                  </button>
                  <div className="mt-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                    Upcoming: {telemetry.upcomingRefreshName}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    Target Window: {telemetry.formattedUpcomingDate}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px] dark:border-slate-800/70">
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {formatCurrency(best.totalPrice, region)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Inspect <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Multi-View Mode Renderer: Data-Driven Matrix, Calm Summary, and Doom-Scroll Feed
// -----------------------------------------------------------------------------

interface CatalogueAlternateViewProps {
  mode: Exclude<CatalogueViewMode, 'balanced'>;
  products: HardwareProduct[];
  region: RegionCode;
  trackedSet: Set<string>;
  compareIds: string[];
  onSelectProduct: (id: string) => void;
  onQuickTrack: (product: HardwareProduct) => void;
  onToggleCompare: (id: string) => void;
  onAddToBuilder?: (product: HardwareProduct) => void;
}

export function CatalogueAlternateView({
  mode,
  products,
  region,
  trackedSet,
  compareIds,
  onSelectProduct,
  onQuickTrack,
  onToggleCompare,
  onAddToBuilder,
}: CatalogueAlternateViewProps) {
  const [activeDoomIdx, setActiveDoomIdx] = useState(0);

  if (mode === 'data_dense') {
    return (
      <div
        data-testid="catalogue-view-data-dense"
        className="glass-surface overflow-hidden rounded-[26px]"
      >
        <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800/80 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Data-Driven Silicon Telemetry Matrix
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                High-density comparison of architecture, process node, release date, upcoming refresh window, 6-month price volatility, and landed pricing
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
              {products.length} Indexed Rows
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/90 bg-slate-100/70 font-mono text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="py-3 pl-5 pr-3 font-semibold">Hardware &amp; Architecture</th>
                <th className="px-3 py-3 font-semibold">Node / Spec</th>
                <th className="px-3 py-3 font-semibold">Release &amp; Next-Gen</th>
                <th className="px-3 py-3 font-semibold">6M Volatility</th>
                <th className="px-3 py-3 text-right font-semibold">Index</th>
                <th className="px-3 py-3 text-right font-semibold">Best Price</th>
                <th className="py-3 pl-3 pr-5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {products.map((product) => {
                const best = getBestOffer(product);
                const localizedStore = localizeRetailerName(best.retailer, region);
                const brandTrust = getBrandTrustProfile(product.brand);
                const retailerTrust = getRetailerTrustProfile(localizedStore);
                const laptopUpgradability = evaluateLaptopUpgradability(product);
                const rel = getProductReleaseTelemetry(product);
                const vol = buildSixMonthPriceVolatilityReport(
                  product.priceHistory,
                  product.msrp,
                  region
                );
                const isTracked = trackedSet.has(product.id);
                const isCompared = compareIds.includes(product.id);

                return (
                  <tr
                    key={product.id}
                    data-testid={`data-dense-row-${product.id}`}
                    className="transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-900/50"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product.id)}
                        className="text-left font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {product.name}
                      </button>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {product.brand} ({brandTrust.trustIndex}/100 · {brandTrust.ratingOutOf5}★) · {product.architecture}
                      </div>
                      {laptopUpgradability && (
                        <div className="mt-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Upgradability: {laptopUpgradability.score}/100 ({laptopUpgradability.shortLabel})
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      <div>{product.processNode}</div>
                      <div className="truncate max-w-[180px] text-slate-500 dark:text-slate-400">
                        {product.keyHighlights[0]}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px]">
                      <div className="text-slate-800 dark:text-slate-200">
                        {rel.formattedReleaseDate}
                      </div>
                      <div className="text-[10px] text-indigo-600 dark:text-indigo-400">
                        Next: {rel.formattedUpcomingDate} ({rel.daysUntilUpcoming}d)
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] tabular-nums">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {vol.volatilityIndex}/100 · {vol.regime}
                      </div>
                      <div
                        className={
                          vol.netSixMonthChangePct <= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }
                      >
                        6M Drift:{' '}
                        {vol.netSixMonthChangePct > 0
                          ? `+${vol.netSixMonthChangePct}%`
                          : `${vol.netSixMonthChangePct}%`}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 tabular-nums dark:text-slate-100">
                      {product.baselineScore}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <div className="font-bold text-slate-900 dark:text-slate-50">
                        {formatCurrency(best.totalPrice, region)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {localizedStore} · Trust {retailerTrust.trustIndex}/100 ({retailerTrust.ratingOutOf5}★)
                      </div>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product.id)}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          Specs
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleCompare(product.id)}
                          aria-label={`Compare ${product.name}`}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                            isCompared
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          <Scale className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickTrack(product)}
                          aria-label={`Track ${product.name}`}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                            isTracked
                              ? 'border-emerald-600/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {isTracked ? (
                            <BellRing className="h-3.5 w-3.5" />
                          ) : (
                            <Bell className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'calm_summary') {
    return (
      <div
        data-testid="catalogue-view-calm-summary"
        className="space-y-4"
      >
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-50/40 px-4 py-3 text-xs text-slate-700 dark:border-emerald-500/25 dark:bg-emerald-950/25 dark:text-slate-300">
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            Calm Summary View:
          </strong>{' '}
          Distilled, low-noise hardware briefs showing only the essential buying window verdict, exact release dates, and verified lowest price.
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {products.map((product) => {
            const best = getBestOffer(product);
            const localizedStore = localizeRetailerName(best.retailer, region);
            const brandTrust = getBrandTrustProfile(product.brand);
            const retailerTrust = getRetailerTrustProfile(localizedStore);
            const laptopUpgradability = evaluateLaptopUpgradability(product);
            const digest = buildQuickDigestCard(product, best.totalPrice, region);

            return (
              <article
                key={product.id}
                data-testid={`calm-card-${product.id}`}
                className="glass-surface flex flex-col justify-between rounded-[26px] p-6 transition-transform duration-150 hover:scale-[1.005]"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {digest.headlineTag} · Brand Trust {brandTrust.trustIndex}/100 ({brandTrust.ratingOutOf5}★)
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        digest.priceVerdictTone === 'emerald'
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : digest.priceVerdictTone === 'amber'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-blue-500/12 text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      {digest.priceVerdictChip}
                    </span>
                  </div>

                  <h3 className="mt-2 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.id)}
                      className="text-left hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      {product.name}
                    </button>
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {digest.oneLineSummary}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-mono dark:bg-slate-800/90">
                      <Calendar className="h-3 w-3 text-blue-500" />
                      {digest.releaseBadgeText}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2.5 py-1 font-mono text-indigo-700 dark:text-indigo-300">
                      <Sparkles className="h-3 w-3" />
                      {digest.upcomingRadarText}
                    </span>
                    {laptopUpgradability && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1 font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                        Upgradability {laptopUpgradability.score}/100 ({laptopUpgradability.shortLabel})
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-200/70 pt-4 dark:border-slate-800/70">
                  <div>
                    <div className="font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                      {formatCurrency(best.totalPrice, region)}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      at {localizedStore} · Store Trust {retailerTrust.trustIndex}/100 ({retailerTrust.ratingOutOf5}★)
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {product.category === 'component' && onAddToBuilder && (
                      <button
                        type="button"
                        onClick={() => onAddToBuilder(product)}
                        className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        + Builder
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.id)}
                      className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      Quick Read
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // mode === 'doom_scroll' ("Quick-Digest Feed · Doom Scroll")
  const clampedIdx = Math.min(Math.max(0, activeDoomIdx), Math.max(0, products.length - 1));

  return (
    <div
      data-testid="catalogue-view-doom-scroll"
      className="mx-auto max-w-2xl space-y-6"
    >
      {/* Feed Header & Quick Jump Bar */}
      <div className="glass-surface sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-amber-500" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Quick-Digest Silicon Stream ({clampedIdx + 1} / {products.length})
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="doom-scroll-prev-btn"
            disabled={clampedIdx <= 0}
            onClick={() => {
              const next = Math.max(0, clampedIdx - 1);
              setActiveDoomIdx(next);
              const el = document.getElementById(`doom-feed-card-${next}`);
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            ↑ Prev Card
          </button>
          <button
            type="button"
            data-testid="doom-scroll-next-btn"
            disabled={clampedIdx >= products.length - 1}
            onClick={() => {
              const next = Math.min(products.length - 1, clampedIdx + 1);
              setActiveDoomIdx(next);
              const el = document.getElementById(`doom-feed-card-${next}`);
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white disabled:opacity-40 dark:bg-blue-600"
          >
            ↓ Next Card
          </button>
        </div>
      </div>

      {/* Vertical Doom-Scroll Feed Stream */}
      <div className="space-y-6">
        {products.map((product, idx) => {
          const best = getBestOffer(product);
          const digest = buildQuickDigestCard(product, best.totalPrice, region);
          const isTracked = trackedSet.has(product.id);
          const isCompared = compareIds.includes(product.id);

          return (
            <article
              key={product.id}
              id={`doom-feed-card-${idx}`}
              data-testid={`doom-card-${product.id}`}
              onMouseEnter={() => setActiveDoomIdx(idx)}
              className="glass-surface overflow-hidden rounded-[28px] border border-slate-200/90 transition-all dark:border-slate-800/90"
            >
              {/* Top Media Banner */}
              <div className="relative h-52 w-full overflow-hidden">
                <HardwareMedia
                  imageUrl={product.imageUrl}
                  diagramKind={product.diagramKind}
                  alt={product.name}
                  label={digest.headlineTag}
                  className="h-full w-full"
                />
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] font-bold text-white backdrop-blur-md">
                    #{String(idx + 1).padStart(2, '0')} · Index {product.baselineScore}
                  </span>
                  <span className="rounded-full bg-emerald-500/90 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs backdrop-blur-md">
                    {digest.priceVerdictChip}
                  </span>
                </div>
              </div>

              {/* Quick Info Digest Body */}
              <div className="space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {digest.headlineTag}
                    </div>
                    <h3 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
                      {product.name}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums dark:text-slate-50">
                      {formatCurrency(best.totalPrice, region)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Best at {localizeRetailerName(best.retailer, region)}
                    </div>
                  </div>
                </div>

                {/* Calm 30-Second TL;DR Box */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800/80 dark:bg-slate-900/60">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    10-Second Buying Verdict &amp; Release Cadence
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {digest.oneLineSummary}
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-2 pt-2 border-t border-slate-200/70 sm:grid-cols-2 text-[11px] font-mono dark:border-slate-800/70">
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                      <span className="truncate">{digest.releaseBadgeText}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{digest.upcomingRadarText}</span>
                    </div>
                  </div>
                </div>

                {/* Top 3 Bite-Sized Silicon Highlights + Volatility Pulse */}
                <div className="flex flex-wrap items-center gap-2">
                  {digest.quickFacts.map((fact) => (
                    <span
                      key={fact}
                      className="rounded-xl border border-slate-200/80 bg-white/80 px-2.5 py-1 font-mono text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-300"
                    >
                      {fact}
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 font-mono text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    <Activity className="h-3 w-3" />
                    {digest.volatilityPulseText}
                  </span>
                </div>

                {/* Quick Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onQuickTrack(product)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                        isTracked
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {isTracked ? (
                        <BellRing className="h-3.5 w-3.5" />
                      ) : (
                        <Bell className="h-3.5 w-3.5" />
                      )}
                      {isTracked ? 'Alert Active' : 'Track Price'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleCompare(product.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                        isCompared
                          ? 'border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <Scale className="h-3.5 w-3.5" />
                      {isCompared ? 'Comparing' : 'Compare'}
                    </button>

                    {product.category === 'component' && onAddToBuilder && (
                      <button
                        type="button"
                        onClick={() => onAddToBuilder(product)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <Cpu className="h-3.5 w-3.5" />
                        + PC Builder
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Full Telemetry &amp; 6M Volatility
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
