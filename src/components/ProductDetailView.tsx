import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Info,
  RefreshCw,
  Scale,
  Share2,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import type {
  BenchmarkEntry,
  HardwareProduct,
  PriceAlert,
  RegionCode,
} from '../types/hardware';
import {
  computeMarketStatistics,
  formatCurrency,
  getBestOffer,
  getOfferTotal,
} from '../utils/pricing';
import {
  getOverclockPreset,
  isOverclockableProduct,
  type OverclockSettings,
} from '../utils/overclocking';
import { getSimilarProducts } from '../utils/recommendations';
import {
  convertRegionToUsd,
  convertUsdToRegion,
  formatLocalAmount,
  getRegionConfig,
  localizeRetailerName,
  localizeRetailerOffer,
} from '../utils/regions';
import { getEnthusiastHighlightSpecs } from '../utils/recentHistory';
import { getProductReleaseTelemetry } from '../utils/priceVolatilityAndReleases';
import {
  evaluateLaptopUpgradability,
  getBrandTrustProfile,
  getRetailerTrustProfile,
  getTrustBadgeToneClass,
} from '../utils/trustAndUpgradability';
import { HardwareMedia } from './HardwareMedia';
import { OverclockingPanel } from './OverclockingPanel';
import { PriceHistoryChart } from './PriceHistoryChart';
import {
  PriceVolatilityChart,
  ProductReleaseRoadmapCard,
} from './PriceVolatilityChart';
import { ProductShareModal } from './ProductShareModal';
import { Tooltip } from './Tooltip';

interface ProductDetailViewProps {
  product: HardwareProduct;
  allProducts: HardwareProduct[];
  benchmarks: BenchmarkEntry[];
  existingAlert?: PriceAlert;
  isCompared: boolean;
  isRefreshingPrices: boolean;
  region: RegionCode;
  theme: 'light' | 'dark';
  onBack: () => void;
  onSelectProduct: (productId: string) => void;
  onSaveAlert: (productId: string, targetPrice: number) => void;
  onToggleCompare: (productId: string) => void;
  onAddToBuilder: (product: HardwareProduct) => void;
  onRefreshPrices: () => void;
  onOpenBenchmarks: (productId: string) => void;
}

const SPEC_GROUPS: Array<HardwareProduct['specs'][number]['group']> = [
  'Silicon & Compute',
  'Memory & Storage',
  'Display & I/O',
  'Power, Thermals & Chassis',
];

export function ProductDetailView({
  product,
  allProducts,
  benchmarks,
  existingAlert,
  isCompared,
  isRefreshingPrices,
  region,
  theme,
  onBack,
  onSelectProduct,
  onSaveAlert,
  onToggleCompare,
  onAddToBuilder,
  onRefreshPrices,
  onOpenBenchmarks,
}: ProductDetailViewProps) {
  const best = getBestOffer(product);
  const regionCfg = getRegionConfig(region);
  const defaultTargetUsd =
    existingAlert?.targetPrice ?? Math.max(50, Math.round(best.totalPrice * 0.94));
  const [targetInput, setTargetInput] = useState(
    String(convertUsdToRegion(defaultTargetUsd, region))
  );
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);
  const [alertError, setAlertError] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const ocKind: 'cpu' | 'gpu' = product.componentType === 'cpu' ? 'cpu' : 'gpu';
  const [ocSettings, setOcSettings] = useState<OverclockSettings>(() =>
    getOverclockPreset(ocKind, 'stock')
  );

  const marketStats = useMemo(
    () => computeMarketStatistics(product.priceHistory, best.totalPrice),
    [product.priceHistory, best.totalPrice]
  );
  const enthusiastHighlights = useMemo(
    () => getEnthusiastHighlightSpecs(product),
    [product]
  );
  const similarProducts = useMemo(
    () => getSimilarProducts(product, allProducts, 4),
    [product, allProducts]
  );
  const releaseTelemetry = useMemo(
    () => getProductReleaseTelemetry(product),
    [product]
  );

  useEffect(() => {
    setTargetInput(String(convertUsdToRegion(defaultTargetUsd, region)));
  }, [product.id, region, existingAlert?.targetPrice, defaultTargetUsd]);

  useEffect(() => {
    setOcSettings(getOverclockPreset(ocKind, 'stock'));
  }, [product.id, ocKind]);

  const sortedOffers = [...product.retailers]
    .sort((a, b) => getOfferTotal(a) - getOfferTotal(b))
    .map((offer) => localizeRetailerOffer(offer, region));
  const deviceBenchmarks = benchmarks.filter((b) => b.productId === product.id);
  const localBestRetailer = localizeRetailerName(best.retailer, region);
  const maxLocalTarget = convertUsdToRegion(25000, region);

  const handleAlertSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(targetInput);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > maxLocalTarget) {
      setAlertError(`Enter a valid target price in ${regionCfg.currencyCode} above 0.`);
      setAlertFeedback(null);
      return;
    }
    setAlertError(null);
    const usdTarget = convertRegionToUsd(numeric, region);
    onSaveAlert(product.id, usdTarget);
    setAlertFeedback(
      `Price drop alert active for ${formatLocalAmount(Math.round(numeric), region)}.`
    );
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalogue
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Tooltip content="Generate deep link and social snippets">
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-700 backdrop-blur-md transition-transform duration-150 hover:scale-[1.02] hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </Tooltip>

          <Tooltip content={isCompared ? 'Remove from Hardware Compare tray' : 'Add to side-by-side comparison (up to 4 items)'}>
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition-transform duration-150 hover:scale-[1.02] whitespace-nowrap shrink-0 ${
                isCompared
                  ? 'border-blue-600/60 bg-blue-50/90 text-blue-700 dark:border-blue-500/60 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              {isCompared ? 'In Compare List' : 'Add to Compare'}
            </button>
          </Tooltip>

          {product.category === 'component' && (
            <Tooltip content="Assign this part directly to your active PC Builder slot">
              <button
                type="button"
                onClick={() => onAddToBuilder(product)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-transform duration-150 hover:scale-[1.02] hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <Cpu className="h-3.5 w-3.5" />
                Add to PC Builder
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Balanced 2-Column Overview */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        <div className="glass-surface overflow-hidden rounded-[26px] lg:col-span-5">
          <HardwareMedia
            imageUrl={product.imageUrl}
            diagramKind={product.diagramKind}
            alt={product.name}
            label={`${product.architecture} · ${product.processNode}`}
            className="lg:h-full"
          />
        </div>

        <div className="glass-surface flex flex-col justify-between rounded-[26px] p-6 lg:col-span-7">
          <div>
            {(() => {
              const brandTrust = getBrandTrustProfile(product.brand);
              return (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {product.brand}
                  </span>
                  <span
                    data-testid="detail-brand-trust-kicker"
                    className={`font-mono font-semibold tabular-nums ${getTrustBadgeToneClass(
                      brandTrust.trustIndex
                    )}`}
                  >
                    Brand Trust {brandTrust.trustIndex}/100 ({brandTrust.ratingOutOf5}★)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{product.architecture}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{product.processNode}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="detail-header-release-date"
                    className="font-mono font-medium text-slate-700 dark:text-slate-300"
                  >
                    Released {releaseTelemetry.formattedReleaseDate} ({product.releaseQuarter})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                    Next Refresh: {releaseTelemetry.formattedUpcomingDate}
                  </span>
                </div>
              );
            })()}

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
              {product.name}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {product.tagline}
            </p>

            {/* Unboxed technical highlights grid */}
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-slate-200 py-4 dark:border-slate-800">
              {product.keyHighlights.map((highlight, idx) => (
                <div key={highlight} className="font-mono text-xs text-slate-800 dark:text-slate-200">
                  <span className="mr-2 text-slate-400">0{idx + 1}</span>
                  {highlight}
                </div>
              ))}
            </dl>
          </div>

          {/* Live Best Price & Direct Price Drop Alert Form */}
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Lowest Verified Landed Price ({regionCfg.name})
                </div>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                    {formatCurrency(best.totalPrice, region)}
                  </span>
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    at {localBestRetailer}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {regionCfg.taxNote}
                </div>
              </div>
              <div className="text-right font-mono text-xs tabular-nums">
                <div className="text-slate-500 dark:text-slate-400">
                  Launch MSRP {formatCurrency(product.msrp, region)}
                </div>
                <div
                  className={
                    best.msrpDelta <= 0
                      ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                      : 'font-semibold text-amber-600 dark:text-amber-400'
                  }
                >
                  {best.msrpDelta <= 0
                    ? `Save ${formatCurrency(Math.abs(best.msrpDelta), region)} (${best.msrpDeltaPct}%)`
                    : `+${formatCurrency(best.msrpDelta, region)} above MSRP`}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleAlertSubmit}
              className="flex flex-col gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:items-end dark:border-slate-800"
            >
              <div className="flex-1">
                <label
                  htmlFor="detail-target-price"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Price Drop Alert Target ({regionCfg.currencyCode})
                </label>
                <input
                  id="detail-target-price"
                  type="number"
                  min={1}
                  max={maxLocalTarget}
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Bell className="h-3.5 w-3.5" />
                {existingAlert ? 'Update Price Alert' : 'Set Price Alert'}
              </button>
            </form>

            {alertError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                {alertError}
              </p>
            )}
            {alertFeedback && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {alertFeedback}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Brand Trust Index, Retailer Trust Index & Laptop Upgradability Score Intelligence */}
      {(() => {
        const brandTrust = getBrandTrustProfile(product.brand);
        const bestRetailerTrust = getRetailerTrustProfile(localBestRetailer);
        const laptopUpgradability = evaluateLaptopUpgradability(product);

        return (
          <section
            data-testid="trust-and-upgradability-section"
            className="space-y-6"
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Brand Trust Index Card */}
              <div
                data-testid="brand-trust-card"
                className="glass-surface rounded-[26px] p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Manufacturer Reliability &amp; Warranty Telemetry
                      </div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {product.brand} Brand Trust Index
                      </h2>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div
                      data-testid="brand-trust-score-value"
                      className={`text-xl font-extrabold ${getTrustBadgeToneClass(
                        brandTrust.trustIndex
                      )}`}
                    >
                      {brandTrust.trustIndex}/100 · {brandTrust.ratingOutOf5}★
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {brandTrust.tierLabel}
                    </div>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-200/80 py-3 font-mono text-xs tabular-nums dark:border-slate-800/80">
                  <div>
                    <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                      Warranty Honor
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      {brandTrust.warrantyHonorPct}% Approved
                    </dd>
                  </div>
                  <div>
                    <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                      BIOS / Driver Life
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      {brandTrust.firmwareLongevityScore}/100
                    </dd>
                  </div>
                  <div>
                    <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                      Factory Coverage
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      {brandTrust.standardWarrantyYears} {brandTrust.standardWarrantyYears === 1 ? 'Year' : 'Years'}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {brandTrust.rmaSupportSummary}
                </p>
              </div>

              {/* Best Retailer Trust Index Card */}
              <div
                data-testid="retailer-trust-card"
                className="glass-surface rounded-[26px] p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Lowest-Price Fulfillment &amp; RMA Verification
                      </div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {localBestRetailer} Retailer Trust Index
                      </h2>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div
                      data-testid="retailer-trust-score-value"
                      className={`text-xl font-extrabold ${getTrustBadgeToneClass(
                        bestRetailerTrust.trustIndex
                      )}`}
                    >
                      {bestRetailerTrust.trustIndex}/100 · {bestRetailerTrust.ratingOutOf5}★
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {bestRetailerTrust.tierLabel}
                    </div>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-200/80 py-3 font-mono text-xs tabular-nums dark:border-slate-800/80">
                  <div>
                    <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                      Return Window
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      {bestRetailerTrust.returnWindowDays} Days
                    </dd>
                  </div>
                  <div>
                    <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                      RMA Turnaround
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      {bestRetailerTrust.rmaTurnaroundLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                      Price Match
                    </dt>
                    <dd className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                      {bestRetailerTrust.priceMatchAvailable ? 'Supported' : 'Direct Quote'}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {bestRetailerTrust.summary}
                </p>
              </div>
            </div>

            {/* Laptop Upgradability & Repairability Score Panel (Laptops Only) */}
            {laptopUpgradability && (
              <div
                data-testid="laptop-upgradability-panel"
                className="glass-surface rounded-[26px] p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                        laptopUpgradability.tone === 'emerald'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : laptopUpgradability.tone === 'amber'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      <Wrench className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Post-Purchase Hardware Longevity &amp; Internal Access Audit
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        Laptop Upgradability Score · {laptopUpgradability.grade}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {laptopUpgradability.verdictSummary}
                      </p>
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div
                      data-testid="laptop-upgradability-detail-score"
                      className={`text-2xl font-extrabold ${
                        laptopUpgradability.tone === 'emerald'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : laptopUpgradability.tone === 'amber'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {laptopUpgradability.score}/100 ({laptopUpgradability.scoreOutOf10}/10)
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {laptopUpgradability.shortLabel}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                  {laptopUpgradability.pillars.map((pillar) => {
                    const pct = Math.round((pillar.score / pillar.maxScore) * 100);
                    return (
                      <div
                        key={pillar.id}
                        data-testid={`laptop-upgradability-pillar-${pillar.id}`}
                        className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800/80 dark:bg-slate-950/60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {pillar.label}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
                            {pillar.score}/{pillar.maxScore}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          {pillar.statusText}
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              pillar.upgradable
                                ? 'bg-emerald-600 dark:bg-emerald-400'
                                : 'bg-amber-500 dark:bg-amber-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                          {pillar.detail}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* Live Multi-Retailer Pricing & Historical Chart */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="glass-surface rounded-[26px] p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Real-Time Retailer Comparison ({regionCfg.name})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sorted by total landed price · Verified Retailer Trust Index &amp; RMA Window
                </p>
              </div>
              <Tooltip content="Pull fresh live retailer quotes across tracked stores" align="end">
                <button
                  type="button"
                  onClick={onRefreshPrices}
                  disabled={isRefreshingPrices}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/75 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-900/75 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </Tooltip>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2.5 font-medium">Retailer</th>
                    <th className="pb-2.5 font-medium">Trust Index</th>
                    <th className="pb-2.5 font-medium">Stock</th>
                    <th className="pb-2.5 text-right font-medium">Landed</th>
                    <th className="pb-2.5 text-right font-medium">Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedOffers.map((offer, idx) => {
                    const total = getOfferTotal(offer);
                    const storeTrust = getRetailerTrustProfile(offer.retailer);
                    return (
                      <tr key={offer.retailer} data-testid={`retailer-offer-row-${idx}`}>
                        <td className="py-3 pr-2">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {offer.retailer}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {offer.shipping === 0
                              ? 'Free shipping'
                              : `+${formatCurrency(offer.shipping, region)} ship`}
                            {idx === 0 && offer.inStock ? ' · Best Price' : ''}
                          </div>
                        </td>
                        <td className="py-3 pr-2 font-mono text-xs tabular-nums">
                          <div className={`font-semibold ${getTrustBadgeToneClass(storeTrust.trustIndex)}`}>
                            {storeTrust.trustIndex}/100 · {storeTrust.ratingOutOf5}★
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {storeTrust.returnWindowDays}d return · {storeTrust.rmaTurnaroundLabel}
                          </div>
                        </td>
                        <td className="py-3 pr-2">
                          {offer.inStock ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              In Stock
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                              <XCircle className="h-3.5 w-3.5" />
                              Out of Stock
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {formatCurrency(total, region)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <a
                            href={offer.url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Visit ${offer.retailer} offer for ${product.name}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Store
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-surface space-y-5 rounded-[26px] p-6 lg:col-span-7">
            {/* Market Summary Statistics alongside Historical Chart */}
            <dl
              data-testid="market-summary-stats"
              className="grid grid-cols-1 gap-4 border-b border-slate-200/80 pb-5 sm:grid-cols-3 dark:border-slate-800/80"
            >
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  All-Time Low
                </dt>
                <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-slate-50">
                  {formatCurrency(marketStats.allTimeLow, region)}
                </dd>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {marketStats.isAtAllTimeLow
                    ? 'At all-time low today'
                    : `${marketStats.allTimeLowDate} · ${localizeRetailerName(marketStats.allTimeLowRetailer, region)}`}
                </p>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  30-Day Average
                </dt>
                <dd className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-slate-50">
                  {formatCurrency(marketStats.thirtyDayAverage, region)}
                </dd>
                <p
                  className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                    marketStats.thirtyDayDeltaPct <= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {marketStats.thirtyDayDeltaPct === 0
                    ? 'In line with 30D avg'
                    : marketStats.thirtyDayDeltaPct < 0
                    ? `${marketStats.thirtyDayDeltaPct}% below 30D avg`
                    : `+${marketStats.thirtyDayDeltaPct}% above 30D avg`}
                </p>
              </div>

              <div>
                <dt className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Price Volatility Index</span>
                  <Tooltip
                    content="0-100 index measuring historical price swings and dispersion relative to average market price."
                    align="end"
                  >
                    <Info className="h-3.5 w-3.5 text-slate-400" />
                  </Tooltip>
                </dt>
                <dd className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-slate-50">
                    {marketStats.volatilityIndex} / 100
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      marketStats.volatilityLabel === 'Low'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : marketStats.volatilityLabel === 'Moderate'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {marketStats.volatilityLabel}
                  </span>
                </dd>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  Range {formatCurrency(marketStats.allTimeLow, region)}-{formatCurrency(marketStats.allTimeHigh, region)}
                </p>
              </div>
            </dl>

            <PriceHistoryChart
              history={product.priceHistory}
              msrp={product.msrp}
              targetPrice={existingAlert?.targetPrice}
              region={region}
              theme={theme}
            />
          </div>
      </section>

      {/* 6-Month Historical Price Volatility Chart (Recharts) & Silicon Release Roadmap */}
      <PriceVolatilityChart
        history={product.priceHistory}
        msrp={product.msrp}
        region={region}
        theme={theme}
      />

      <ProductReleaseRoadmapCard product={product} />

      {/* CPU & GPU Overclocking & Power Draw Simulator */}
      {isOverclockableProduct(product) && (
        <OverclockingPanel
          product={product}
          settings={ocSettings}
          onChange={setOcSettings}
        />
      )}

      {/* Enthusiast Technical Specifications Sheet */}
      <section className="glass-surface rounded-[26px] p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Enthusiast Technical Specifications
        </h2>

        {enthusiastHighlights.length > 0 && (
          <dl
            data-testid="enthusiast-spec-highlights"
            className="mt-4 grid grid-cols-1 gap-4 border-y border-slate-200 py-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800"
          >
            {enthusiastHighlights.map((entry) => (
              <div key={entry.id} className="space-y-1">
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {entry.label}
                </dt>
                <dd className="font-mono text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                  {entry.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-5 grid grid-cols-1 gap-8 md:grid-cols-2">
          {SPEC_GROUPS.map((group) => {
            const rows = product.specs.filter((s) => s.group === group);
            if (rows.length === 0) return null;
            return (
              <div key={group}>
                <h3 className="border-b border-slate-200 pb-2 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {group}
                </h3>
                <dl className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {rows.map((spec) => (
                    <div
                      key={spec.label}
                      className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between sm:gap-4"
                    >
                      <dt className="text-xs text-slate-500 dark:text-slate-400">
                        {spec.label}
                      </dt>
                      <dd className="font-mono text-xs font-medium text-slate-900 sm:text-right dark:text-slate-100">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })}
        </div>
      </section>

      {/* Community Benchmarks for this Device */}
      <section className="glass-surface rounded-[26px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              User-Submitted Benchmarks ({deviceBenchmarks.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-world thermal, acoustic, and throughput runs logged by hardware owners
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenBenchmarks(product.id)}
            className="rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Submit Your Run
          </button>
        </div>

        {deviceBenchmarks.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            No community benchmark runs logged for this device yet. Be the first to submit verified telemetry.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-200/80 dark:divide-slate-800/80">
            {deviceBenchmarks.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {entry.suite}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.driverOrBios}</span>
                    <span aria-hidden="true">·</span>
                    <span>by {entry.submittedBy}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {entry.configNote}
                  </p>
                </div>
                <div className="flex items-center gap-5 font-mono text-xs tabular-nums">
                  <div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-50">
                      {entry.score.toLocaleString()} {entry.unit}
                    </div>
                  </div>
                  <div className="text-right text-slate-500 dark:text-slate-400">
                    <div>
                      {entry.peakTempC}°C · {entry.powerDrawW}W
                    </div>
                    <div>{entry.noiseDba > 0 ? `${entry.noiseDba} dBA` : 'Passive'}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Similar Hardware Products */}
      {similarProducts.length > 0 && (
        <section
          data-testid="similar-products-section"
          aria-label="Similar Hardware"
          className="glass-surface rounded-[26px] p-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Similar Hardware
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comparable alternatives matched by architecture, component class, and price bracket
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similarProducts.map((sim) => {
              const simBest = getBestOffer(sim);
              const simCat = sim.componentType
                ? sim.componentType.toUpperCase()
                : sim.category.charAt(0).toUpperCase() + sim.category.slice(1);
              return (
                <article
                  key={sim.id}
                  data-testid={`similar-card-${sim.id}`}
                  className="glass-card group relative flex flex-col overflow-hidden rounded-[22px]"
                >
                  <div className="relative overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(sim.id)}
                      className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                    >
                      <HardwareMedia
                        imageUrl={sim.imageUrl}
                        diagramKind={sim.diagramKind}
                        alt={sim.name}
                        label={`${sim.architecture}`}
                      />
                    </button>
                    <div className="pointer-events-none absolute right-2.5 bottom-2.5 flex items-center gap-1.5 opacity-0 translate-y-1 transition-[opacity,transform] duration-150 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100">
                      <Tooltip content="Add to side-by-side comparison" align="end">
                        <button
                          type="button"
                          onClick={() => onToggleCompare(sim.id)}
                          aria-label={`Compare ${sim.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/75 text-white backdrop-blur-md ring-1 ring-white/20 hover:bg-blue-600"
                        >
                          <Scale className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip content={`Inspect ${sim.name}`} align="end">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(sim.id)}
                          aria-label={`View ${sim.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-sm hover:bg-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {sim.brand}
                      </span>{' '}
                      · {simCat}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-50">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(sim.id)}
                        className="line-clamp-2 text-left hover:text-blue-600 focus-visible:underline focus-visible:outline-none dark:hover:text-blue-400"
                      >
                        {sim.name}
                      </button>
                    </h3>
                    <div className="mt-auto flex items-baseline justify-between gap-2 pt-3">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-50">
                        {formatCurrency(simBest.totalPrice, region)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        Index {sim.baselineScore}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {shareModalOpen && (
        <ProductShareModal
          product={product}
          stats={marketStats}
          region={region}
          onClose={() => setShareModalOpen(false)}
        />
      )}
    </div>
  );
}
