import React, { useMemo, useRef, useState } from 'react';
import {
  ComponentType,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import {
  applyComponentToBuild,
  PredictiveSearchSuggestion,
  searchBuilderComponents,
} from '../utils/builderCostAndSearch';
import { getBestOffer } from '../utils/pricing';
import {
  convertUsdToRegion,
  formatLocalAmount,
  localizeRetailerName,
} from '../utils/regions';
import {
  getBrandTrustProfile,
  getRetailerTrustProfile,
} from '../utils/trustAndUpgradability';
import { StoreLogo } from './StoreLogo';
import {
  ArrowRightLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Scale,
  Search,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';

interface BuilderPredictiveSearchAndCarouselProps {
  products: HardwareProduct[];
  activeBuild: PcBuildSelection;
  compareIds: string[];
  region: RegionCode;
  onChangeBuild: (nextBuild: PcBuildSelection) => void;
  onToggleCompare: (productId: string) => void;
}

const SLOT_FILTER_TABS: Array<{ id: 'all' | ComponentType; label: string }> = [
  { id: 'all', label: 'All Parts' },
  { id: 'cpu', label: 'CPU' },
  { id: 'gpu', label: 'GPU' },
  { id: 'motherboard', label: 'Board' },
  { id: 'ram', label: 'RAM' },
  { id: 'psu', label: 'PSU' },
  { id: 'case', label: 'Case' },
];

export const BuilderPredictiveSearchAndCarousel: React.FC<
  BuilderPredictiveSearchAndCarouselProps
> = ({ products, activeBuild, compareIds, region, onChangeBuild, onToggleCompare }) => {
  const [query, setQuery] = useState('');
  const [slotFilter, setSlotFilter] = useState<'all' | ComponentType>('all');
  const [isFocused, setIsFocused] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [recentSwappedNotice, setRecentSwappedNotice] = useState<string | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(
    () =>
      searchBuilderComponents(query, products, activeBuild, {
        slotFilter,
        region,
        limit: 8,
      }),
    [query, products, activeBuild, slotFilter, region]
  );

  // Curated PC component deals carousel items sorted by biggest MSRP discount & benchmark index
  const carouselComponents = useMemo(() => {
    const compList = products.filter((p) => p.category === 'component' && p.componentType);
    return [...compList].sort((a, b) => {
      const bestA = getBestOffer(a);
      const bestB = getBestOffer(b);
      return bestA.msrpDeltaPct - bestB.msrpDeltaPct;
    });
  }, [products]);

  const visibleCarouselSlice = useMemo(() => {
    if (carouselComponents.length === 0) return [];
    const items: HardwareProduct[] = [];
    const count = Math.min(3, carouselComponents.length);
    for (let i = 0; i < count; i++) {
      items.push(carouselComponents[(carouselIndex + i) % carouselComponents.length]);
    }
    return items;
  }, [carouselComponents, carouselIndex]);

  const handleSelectSuggestion = (item: PredictiveSearchSuggestion) => {
    const nextBuild = applyComponentToBuild(activeBuild, item.product);
    onChangeBuild(nextBuild);
    setRecentSwappedNotice(
      `Swapped ${item.product.name} into ${item.slotLabel} (${item.localizedPriceFormatted} at ${item.lowestRetailer})`
    );
    setQuery('');
    setIsFocused(false);
  };

  const handleSwapCarouselProduct = (product: HardwareProduct) => {
    const nextBuild = applyComponentToBuild(activeBuild, product);
    onChangeBuild(nextBuild);
    const best = getBestOffer(product);
    const localPrice = formatLocalAmount(convertUsdToRegion(best.totalPrice, region), region);
    const store = localizeRetailerName(best.retailer, region);
    setRecentSwappedNotice(
      `Loaded ${product.name} into active build (${localPrice} via ${store})`
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsFocused(true);
      setHighlightedIndex((prev) =>
        suggestions.length > 0 ? (prev + 1) % suggestions.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsFocused(true);
      setHighlightedIndex((prev) =>
        suggestions.length > 0
          ? (prev - 1 + suggestions.length) % suggestions.length
          : 0
      );
    } else if (e.key === 'Enter' && isFocused && suggestions[highlightedIndex]) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setIsFocused(false);
    }
  };

  const showDropdown = isFocused || query.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* 1. Material 3 Expressive x Liquid Glass Predictive Component Search Bar */}
      <div
        data-testid="builder-predictive-search"
        className="glass-surface relative z-20 rounded-[28px] p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-xs font-medium text-blue-600 dark:text-sky-400">
              Predictive Component Finder &amp; Instant Slot Swap
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Search by Part Name, Slot Type, or Silicon Specification
            </h2>
          </div>

          {/* Slot Filter Segmented Control */}
          <div
            className="flex flex-wrap items-center gap-1 rounded-2xl bg-slate-200/70 p-1 dark:bg-slate-900/90"
            role="tablist"
            aria-label="Filter predictive component search by slot"
          >
            {SLOT_FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={slotFilter === tab.id}
                data-testid={`predictive-slot-tab-${tab.id}`}
                onClick={() => {
                  setSlotFilter(tab.id);
                  setHighlightedIndex(0);
                  setIsFocused(true);
                }}
                className={`rounded-xl px-2.5 py-1 text-xs font-medium transition-all ${
                  slotFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-sky-500 dark:text-slate-950 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Input Field */}
        <div className="relative mt-3.5">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            data-testid="builder-predictive-search-input"
            onFocus={() => setIsFocused(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightedIndex(0);
              setIsFocused(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder='Try "9800X3D", "GDDR7", "AM5 motherboard", "325mm SFF case", or "1200W ATX 3.1"...'
            className="w-full rounded-2xl border border-slate-200/90 bg-white/90 py-3 pr-24 pl-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
          />
          {query || isFocused ? (
            <button
              type="button"
              data-testid="predictive-search-close"
              onClick={() => {
                setQuery('');
                setIsFocused(false);
              }}
              className="absolute top-1/2 right-3 -translate-y-1/2 inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          ) : (
            <div className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 hidden sm:flex items-center gap-1 text-[11px] font-mono text-slate-400">
              <span>{suggestions.length} ready</span>
            </div>
          )}
        </div>

        {/* Quick Spec Search Prompts */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Quick specs:</span>
          {['GDDR7', 'AM5', 'LGA1851', 'CL28 DDR5', 'ATX 3.1', '325mm'].map((term) => (
            <button
              key={term}
              type="button"
              data-testid={`predictive-quick-chip-${term.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => {
                setQuery(term);
                setIsFocused(true);
                setHighlightedIndex(0);
              }}
              className="rounded-lg border border-slate-200/80 bg-white/60 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:border-blue-500/40 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:text-sky-400"
            >
              {term}
            </button>
          ))}
        </div>

        {/* Swapped Feedback Notice */}
        {recentSwappedNotice && (
          <div
            data-testid="predictive-swap-notice"
            className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <span className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 shrink-0" />
              {recentSwappedNotice}
            </span>
            <button
              type="button"
              onClick={() => setRecentSwappedNotice(null)}
              className="text-emerald-600 hover:underline dark:text-emerald-300"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Predictive Results Popover List */}
        {showDropdown && (
          <div
            data-testid="predictive-search-results"
            className="mt-3 max-h-96 overflow-y-auto rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-2xl dark:border-slate-700/80 dark:bg-slate-950/95"
          >
            {suggestions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No PC components matched &ldquo;{query}&rdquo;. Try searching by socket (AM5, LGA1851), memory (DDR5, GDDR7), or wattage.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {suggestions.map((item, idx) => {
                  const isHighlighted = idx === highlightedIndex;
                  const priceDeltaSign = item.priceDeltaUsd > 0 ? '+' : '';
                  const localDelta = formatLocalAmount(
                    convertUsdToRegion(item.priceDeltaUsd, region),
                    region
                  );

                  return (
                    <div
                      key={item.product.id}
                      data-testid={`predictive-result-row-${item.product.id}`}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`flex flex-col justify-between gap-3 rounded-xl p-3 transition-colors sm:flex-row sm:items-center ${
                        isHighlighted
                          ? 'bg-blue-50/80 dark:bg-slate-900'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-900/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold uppercase text-blue-600 dark:text-sky-400">
                            {item.slotLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.product.brand}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium ${
                              item.compatibilityStatus === 'incompatible'
                                ? 'text-rose-600 dark:text-rose-400'
                                : item.compatibilityStatus === 'warning'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {item.compatibilityStatus === 'incompatible'
                              ? 'Socket / Clearance Conflict'
                              : item.compatibilityStatus === 'warning'
                              ? 'Tight Headroom'
                              : 'Direct Fit'}
                          </span>
                        </div>

                        <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                          {item.product.name}
                        </div>

                        <div className="mt-0.5 font-mono text-xs text-slate-600 dark:text-slate-400 truncate">
                          {item.matchedSpecSnippet}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {item.localizedPriceFormatted}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Best at {item.lowestRetailer} ·{' '}
                            <span
                              className={
                                item.priceDeltaUsd <= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }
                            >
                              {item.isAlreadyInstalled
                                ? 'Active in Slot'
                                : `${priceDeltaSign}${localDelta}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-testid={`predictive-compare-${item.product.id}`}
                            aria-pressed={compareIds.includes(item.product.id)}
                            onClick={() => onToggleCompare(item.product.id)}
                            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                              compareIds.includes(item.product.id)
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            {compareIds.includes(item.product.id) ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                In Compare
                              </>
                            ) : (
                              <>
                                <Scale className="h-3.5 w-3.5" />
                                Compare
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            data-testid={`predictive-select-${item.product.id}`}
                            onClick={() => handleSelectSuggestion(item)}
                            disabled={item.isAlreadyInstalled}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all shrink-0 ${
                              item.isAlreadyInstalled
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-default'
                                : 'bg-blue-600 text-white hover:bg-blue-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400'
                            }`}
                          >
                            {item.isAlreadyInstalled ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Installed
                              </>
                            ) : (
                              <>
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                                Replace Part
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Material 3 Expressive x Liquid Glass Featured Component Deals Carousel */}
      <section
        data-testid="builder-component-carousel"
        aria-label="Lowest-Retailer Component Deals Carousel"
        className="glass-surface rounded-[28px] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-sky-400">
              <Sparkles className="h-3.5 w-3.5" />
              Live Retailer Arbitrage Carousel · Instant Rig Upgrade
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Lowest-Price Component Deals Ready to Swap into Your Build
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {(carouselIndex % Math.max(1, carouselComponents.length)) + 1} /{' '}
              {carouselComponents.length}
            </span>
            <button
              type="button"
              data-testid="builder-carousel-prev"
              aria-label="Previous component deal"
              onClick={() =>
                setCarouselIndex(
                  (prev) =>
                    (prev - 1 + carouselComponents.length) %
                    Math.max(1, carouselComponents.length)
                )
              }
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              data-testid="builder-carousel-next"
              aria-label="Next component deal"
              onClick={() =>
                setCarouselIndex(
                  (prev) => (prev + 1) % Math.max(1, carouselComponents.length)
                )
              }
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {visibleCarouselSlice.map((product) => {
            const best = getBestOffer(product);
            const localizedRetailer = localizeRetailerName(best.retailer, region);
            const localizedPrice = formatLocalAmount(
              convertUsdToRegion(best.totalPrice, region),
              region
            );
            const isInstalled =
              activeBuild.cpuId === product.id ||
              activeBuild.gpuId === product.id ||
              activeBuild.motherboardId === product.id ||
              activeBuild.ramId === product.id ||
              activeBuild.psuId === product.id ||
              activeBuild.caseId === product.id;
            const isCompared = compareIds.includes(product.id);
            const brandTrust = getBrandTrustProfile(product.brand);
            const retailerTrust = getRetailerTrustProfile(localizedRetailer);

            return (
              <article
                key={product.id}
                data-testid={`builder-carousel-card-${product.id}`}
                className="glass-card flex flex-col justify-between rounded-[22px] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono uppercase font-semibold text-blue-600 dark:text-sky-400">
                      {product.componentType?.toUpperCase()} · {product.brand}
                    </span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                      {best.msrpDeltaPct < 0
                        ? `${Math.abs(best.msrpDeltaPct)}% below MSRP`
                        : 'At MSRP'}
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                    {product.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                    {product.keyHighlights.slice(0, 2).join(' · ')}
                  </p>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    Brand Trust {brandTrust.trustIndex}/100 ({brandTrust.ratingOutOf5}★) · Store {retailerTrust.trustIndex}/100
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {localizedPrice}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <StoreLogo storeName={localizedRetailer} size="xs" />
                      <span className="truncate">{localizedRetailer}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`builder-carousel-compare-${product.id}`}
                      aria-pressed={isCompared}
                      aria-label={
                        isCompared
                          ? `Remove ${product.name} from side-by-side comparison`
                          : `Compare ${product.name}`
                      }
                      onClick={() => onToggleCompare(product.id)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                        isCompared
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isCompared ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>In Compare</span>
                        </>
                      ) : (
                        <>
                          <Scale className="h-3.5 w-3.5" />
                          <span>Compare</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`carousel-swap-${product.id}`}
                      onClick={() => handleSwapCarouselProduct(product)}
                      disabled={isInstalled}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
                        isInstalled
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-default'
                          : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400'
                      }`}
                    >
                      {isInstalled ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          In Build
                        </>
                      ) : (
                        <>
                          <Zap className="h-3.5 w-3.5" />
                          Swap In
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Carousel Slide Dots */}
        <div className="mt-3.5 flex justify-center gap-1.5">
          {carouselComponents.map((prod, idx) => (
            <button
              key={prod.id}
              type="button"
              aria-label={`Jump to component deal ${idx + 1}: ${prod.name}`}
              onClick={() => setCarouselIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === carouselIndex
                  ? 'w-6 bg-blue-600 dark:bg-sky-400'
                  : 'w-1.5 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
