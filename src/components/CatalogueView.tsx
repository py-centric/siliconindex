import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellRing,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Cpu,
  Globe,
  Moon,
  RefreshCw,
  Scale,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type {
  ComponentType,
  FilterState,
  HardwareProduct,
  PriceAlert,
  ProductCategory,
  RegionCode,
} from '../types/hardware';
import {
  countActiveFilters,
  DEFAULT_FILTERS,
  extractFilterOptions,
  filterAndSortCatalogue,
} from '../utils/filtering';
import { formatCurrency, getBestOffer } from '../utils/pricing';
import { resolveRecentlyViewedProducts } from '../utils/recentHistory';
import {
  getRegionConfig,
  localizeRetailerName,
  SUPPORTED_REGIONS,
} from '../utils/regions';
import {
  getProductReleaseTelemetry,
  type CatalogueViewMode,
} from '../utils/priceVolatilityAndReleases';
import {
  evaluateLaptopUpgradability,
  getBrandTrustProfile,
  getRetailerTrustProfile,
  getTrustBadgeToneClass,
} from '../utils/trustAndUpgradability';
import {
  CatalogueAlternateView,
  CatalogueReleaseRadarStrip,
} from './CatalogueMultiViewRenderer';
import { HardwareMedia } from './HardwareMedia';
import { Tooltip } from './Tooltip';
import { TrendingCarousel } from './TrendingCarousel';

interface CatalogueViewProps {
  products: HardwareProduct[];
  filters: FilterState;
  alerts: PriceAlert[];
  compareIds: string[];
  recentProductIds: string[];
  theme: 'light' | 'dark';
  region: RegionCode;
  isRefreshingPrices: boolean;
  lastMarketSync: string;
  onChangeFilters: (next: FilterState) => void;
  onSelectProduct: (id: string) => void;
  onClearRecent: () => void;
  onQuickTrack: (product: HardwareProduct) => void;
  onToggleCompare: (id: string) => void;
  onClearCompare: () => void;
  onOpenCompare: () => void;
  onAddToBuilder?: (product: HardwareProduct) => void;
  onRefreshPrices: () => void;
  onToggleTheme: () => void;
  onChangeRegion: (region: RegionCode) => void;
  onOpenBlog?: () => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | ProductCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'laptop', label: 'Laptops' },
  { id: 'phone', label: 'Phones' },
  { id: 'console', label: 'Consoles' },
  { id: 'component', label: 'PC Parts' },
];

const COMPONENT_SUBTYPES: Array<{ id: 'all' | ComponentType; label: string }> = [
  { id: 'all', label: 'All Components' },
  { id: 'cpu', label: 'CPUs' },
  { id: 'gpu', label: 'GPUs' },
  { id: 'motherboard', label: 'Motherboards' },
  { id: 'ram', label: 'Memory (RAM)' },
  { id: 'psu', label: 'Power Supplies' },
  { id: 'case', label: 'PC Cases' },
];

export function CatalogueView({
  products,
  filters,
  alerts,
  compareIds,
  recentProductIds,
  theme,
  region,
  isRefreshingPrices,
  lastMarketSync,
  onChangeFilters,
  onSelectProduct,
  onClearRecent,
  onQuickTrack,
  onToggleCompare,
  onClearCompare,
  onOpenCompare,
  onAddToBuilder,
  onRefreshPrices,
  onToggleTheme,
  onChangeRegion,
  onOpenBlog,
}: CatalogueViewProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [recentDropdownOpen, setRecentDropdownOpen] = useState(false);
  const [viewMode, setViewMode] = useState<CatalogueViewMode>('balanced');
  const recentDropdownRef = useRef<HTMLDivElement | null>(null);
  const regionCfg = getRegionConfig(region);

  const options = useMemo(() => extractFilterOptions(products), [products]);
  const filteredProducts = useMemo(
    () => filterAndSortCatalogue(products, filters),
    [products, filters]
  );
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);
  const trackedSet = useMemo(() => new Set(alerts.map((a) => a.productId)), [alerts]);
  const comparedItems = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );
  const recentProducts = useMemo(
    () => resolveRecentlyViewedProducts(recentProductIds, products),
    [recentProductIds, products]
  );

  useEffect(() => {
    if (!recentDropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        recentDropdownRef.current &&
        !recentDropdownRef.current.contains(event.target as Node)
      ) {
        setRecentDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRecentDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [recentDropdownOpen]);

  const update = (patch: Partial<FilterState>) => {
    onChangeFilters({ ...filters, ...patch });
  };

  const renderFilterControls = () => (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Hardware Filters
        </h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={() => onChangeFilters(DEFAULT_FILTERS)}
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Reset ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Component Sub-Type */}
      <div className="space-y-1.5">
        <label
          htmlFor="filter-component-type"
          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          Component Type
        </label>
        <select
          id="filter-component-type"
          value={filters.componentType}
          onChange={(e) => {
            const val = e.target.value as 'all' | ComponentType;
            update({
              componentType: val,
              category: val === 'all' ? filters.category : 'component',
            });
          }}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {COMPONENT_SUBTYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Brand */}
      <div className="space-y-1.5">
        <label
          htmlFor="filter-brand"
          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          Manufacturer / Brand
        </label>
        <select
          id="filter-brand"
          value={filters.brand}
          onChange={(e) => update({ brand: e.target.value })}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="all">All Manufacturers</option>
          {options.brands.map((brand) => (
            <option key={brand} value={brand}>
              {brand}
            </option>
          ))}
        </select>
      </div>

      {/* Socket / Platform */}
      <div className="space-y-1.5">
        <label
          htmlFor="filter-socket"
          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          CPU / Board Socket
        </label>
        <select
          id="filter-socket"
          value={filters.socket}
          onChange={(e) => update({ socket: e.target.value })}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="all">Any Socket</option>
          {options.sockets.map((socket) => (
            <option key={socket} value={socket}>
              Socket {socket}
            </option>
          ))}
        </select>
      </div>

      {/* Memory Type */}
      <div className="space-y-1.5">
        <label
          htmlFor="filter-memory"
          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          Memory Standard
        </label>
        <select
          id="filter-memory"
          value={filters.memoryType}
          onChange={(e) => update({ memoryType: e.target.value })}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <option value="all">All Memory Standards</option>
          {options.memoryTypes.map((mem) => (
            <option key={mem} value={mem}>
              {mem}
            </option>
          ))}
        </select>
      </div>

      {/* Price Ceiling */}
      <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <label
            htmlFor="filter-max-price"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Max Price Ceiling
          </label>
          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatCurrency(filters.maxPrice, region)}
          </span>
        </div>
        <input
          id="filter-max-price"
          type="range"
          min={150}
          max={4500}
          step={50}
          value={filters.maxPrice}
          onChange={(e) => update({ maxPrice: Number(e.target.value) })}
          className="w-full accent-blue-600"
        />
        <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
          <span>{formatCurrency(150, region)}</span>
          <span>{formatCurrency(4500, region)}</span>
        </div>
      </div>

      {/* In Stock Only */}
      <label className="flex cursor-pointer items-center gap-2.5 border-t border-slate-200 pt-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
        <input
          type="checkbox"
          checked={filters.inStockOnly}
          onChange={(e) => update({ inStockOnly: e.target.checked })}
          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
        />
        <span>In-stock retailers only</span>
      </label>
    </div>
  );

  return (
    <div className="space-y-7">
      {/* Intro & Live Workspace Toolbar (Material 3 Expressive Liquid Glass Header Card) */}
      <section className="glass-surface space-y-5 rounded-[28px] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 sm:text-3xl dark:text-slate-50">
              Enthusiast Hardware Index
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Verified silicon specifications, live multi-retailer pricing, interactive market trends, overclocking telemetry, and community-tested builds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenBlog && (
              <Tooltip content="Switch from the Hardware Catalogue to your Personal Tech Blog & Markdown Studio">
                <button
                  type="button"
                  onClick={onOpenBlog}
                  data-testid="switch-to-blog-btn"
                  className="inline-flex items-center gap-2 rounded-2xl border border-indigo-400/50 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-900 backdrop-blur-md transition-transform duration-150 hover:scale-[1.02] hover:bg-indigo-500/25 whitespace-nowrap shrink-0 dark:border-indigo-400/40 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/30"
                >
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Personal Tech Blog</span>
                </button>
              </Tooltip>
            )}

            <Tooltip content="Switch local currency, VAT estimates, and regional retailers">
              <div className="relative inline-flex items-center">
                <Globe
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
                />
                <select
                  aria-label="Select market region and currency"
                  value={region}
                  onChange={(e) => onChangeRegion(e.target.value as RegionCode)}
                  className="rounded-2xl border border-slate-200/80 bg-white/80 py-2 pl-8 pr-7 text-xs font-semibold text-slate-800 backdrop-blur-md hover:bg-white focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {SUPPORTED_REGIONS.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            </Tooltip>

            <Tooltip content="Refresh real-time retailer quotes across all indexed hardware">
              <button
                type="button"
                onClick={onRefreshPrices}
                disabled={isRefreshingPrices}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-800 backdrop-blur-md transition-transform duration-150 hover:scale-[1.02] hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
                {isRefreshingPrices ? 'Updating Prices...' : 'Refresh Live Prices'}
              </button>
            </Tooltip>

            <Tooltip content={`Switch interface to ${theme === 'dark' ? 'light' : 'dark'} glass theme`} align="end">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-800 backdrop-blur-md transition-transform duration-150 hover:scale-[1.02] hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    <span>Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-slate-600" />
                    <span>Dark Mode</span>
                  </>
                )}
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Category segmented bar + Search + Sort */}
        <div className="flex flex-col gap-3 pt-1 xl:flex-row xl:items-center xl:justify-between">
          <div
            className="flex items-center gap-0.5 overflow-x-auto rounded-2xl bg-slate-200/65 p-1 backdrop-blur-md sm:gap-1 dark:bg-slate-800/75"
            role="tablist"
            aria-label="Hardware categories"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = filters.category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() =>
                    update({
                      category: tab.id,
                      componentType: tab.id === 'component' ? filters.componentType : 'all',
                    })
                  }
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 sm:px-3.5 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={filters.search}
                onChange={(e) => update({ search: e.target.value })}
                aria-label="Search hardware by name, architecture, or spec"
                placeholder="Search RTX 5090, AM5, OLED..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              aria-label="Sort hardware catalogue"
              value={filters.sortBy}
              onChange={(e) =>
                update({ sortBy: e.target.value as FilterState['sortBy'] })
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="highest_benchmark">Top Benchmark Index</option>
              <option value="lowest_price">Lowest Live Price</option>
              <option value="biggest_drop">Biggest Drop vs MSRP</option>
              <option value="newest">Newest Release</option>
            </select>

            {/* Recent Searches Quick Dropdown (mobile + desktop quick jump) */}
            <div ref={recentDropdownRef} className="relative">
              <button
                type="button"
                data-testid="recent-searches-dropdown-btn"
                aria-expanded={recentDropdownOpen}
                aria-haspopup="menu"
                onClick={() => setRecentDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                <span>Recent Searches</span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  ({recentProducts.length}/5)
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    recentDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {recentDropdownOpen && (
                <div
                  data-testid="recent-searches-dropdown-menu"
                  role="menu"
                  className="glass-popover absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl"
                >
                  <div className="flex items-center justify-between border-b border-slate-200/80 px-3.5 py-2.5 dark:border-slate-800/80">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Recently Viewed Hardware
                    </span>
                    {recentProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onClearRecent();
                          setRecentDropdownOpen(false);
                        }}
                        className="text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {recentProducts.length === 0 ? (
                    <p className="px-3.5 py-4 text-xs text-slate-500 dark:text-slate-400">
                      Open any hardware item to track your last 5 viewed devices here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100/80 dark:divide-slate-800/80">
                      {recentProducts.map((item) => {
                        const best = getBestOffer(item);
                        const itemCategory = item.componentType
                          ? item.componentType.toUpperCase()
                          : item.category.charAt(0).toUpperCase() + item.category.slice(1);
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setRecentDropdownOpen(false);
                                onSelectProduct(item.id);
                              }}
                              className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/70"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                  {item.name}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {item.brand} · {itemCategory}
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                                {formatCurrency(best.totalPrice, region)}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-white whitespace-nowrap shrink-0 lg:hidden dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>
        </div>
      </section>

      {/* Trending Hardware Carousel */}
      <TrendingCarousel
        products={products}
        trackedSet={trackedSet}
        compareIds={compareIds}
        region={region}
        onSelectProduct={onSelectProduct}
        onQuickTrack={onQuickTrack}
        onToggleCompare={onToggleCompare}
        onAddToBuilder={onAddToBuilder}
      />

      {/* Hardware Release Calendar & Upcoming Next-Gen Radar */}
      <CatalogueReleaseRadarStrip
        products={products}
        region={region}
        onSelectProduct={onSelectProduct}
      />

      {/* Mobile collapsible filters */}
      {mobileFiltersOpen && (
        <div className="glass-surface rounded-[24px] p-5 lg:hidden">
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              aria-label="Close mobile filters"
              className="rounded-xl p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {renderFilterControls()}
        </div>
      )}

      {/* Main Split: Sticky Left Filter Rail + 3-Column Catalogue Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-5">
            <div className="glass-surface rounded-[24px] p-5">
              {renderFilterControls()}
            </div>

            {/* Recent Searches Sidebar Card (tracks last 5 viewed hardware items) */}
            <section
              data-testid="recent-searches-sidebar"
              aria-label="Recent Searches"
              className="glass-surface rounded-[24px] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Recent Searches</span>
                </h2>
                {recentProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearRecent}
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Clear
                  </button>
                )}
              </div>

              {recentProducts.length === 0 ? (
                <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Your last 5 viewed hardware items appear here for quick navigation.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {recentProducts.map((item) => {
                    const best = getBestOffer(item);
                    const itemCategory = item.componentType
                      ? item.componentType.toUpperCase()
                      : item.category.charAt(0).toUpperCase() + item.category.slice(1);
                    return (
                      <li key={item.id} data-testid={`recent-item-${item.id}`}>
                        <button
                          type="button"
                          onClick={() => onSelectProduct(item.id)}
                          className="group flex w-full flex-col gap-0.5 py-2.5 text-left transition-colors"
                        >
                          <span className="line-clamp-1 text-xs font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                            {item.name}
                          </span>
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400">
                              {item.brand} · {itemCategory}
                            </span>
                            <span className="font-mono font-medium text-slate-800 tabular-nums dark:text-slate-200">
                              {formatCurrency(best.totalPrice, region)}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </aside>

        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/65 px-4 py-3 sm:flex-row sm:items-center dark:border-slate-800/80 dark:bg-slate-950/55">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Showing <strong className="font-mono text-slate-900 tabular-nums dark:text-slate-100">{filteredProducts.length}</strong> of {products.length} indexed devices · {regionCfg.name} ({regionCfg.currencyCode}) · {regionCfg.taxNote} · Checked {new Date(lastMarketSync).toLocaleTimeString()}
            </span>

            {/* Multi-View Option Switcher: Detailed Data-Driven -> Standard -> Calm Summary -> Doom-Scroll Feed */}
            <div
              data-testid="catalogue-view-mode-switcher"
              role="group"
              aria-label="Catalogue display density and view style"
              className="inline-flex flex-wrap items-center gap-1 rounded-full bg-slate-200/75 p-1 dark:bg-slate-800/85"
            >
              {(
                [
                  { id: 'balanced', label: 'Standard Cards' },
                  { id: 'data_dense', label: 'Data-Driven Matrix' },
                  { id: 'calm_summary', label: 'Calm Summary' },
                  { id: 'doom_scroll', label: 'Quick Feed (Doom Scroll)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`view-mode-btn-${opt.id}`}
                  aria-pressed={viewMode === opt.id}
                  onClick={() => setViewMode(opt.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                    viewMode === opt.id
                      ? 'bg-slate-900 text-white shadow-xs dark:bg-blue-600'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {comparedItems.length > 0 && (
            <div
              data-testid="hardware-compare-tray"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 dark:border-blue-900/60 dark:bg-blue-950/30"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
                  <Scale className="h-3.5 w-3.5" />
                  Hardware Compare ({comparedItems.length}/4)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {comparedItems.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 dark:border-blue-800/70 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <span className="max-w-[160px] truncate">{item.name}</span>
                      <button
                        type="button"
                        onClick={() => onToggleCompare(item.id)}
                        aria-label={`Remove ${item.name} from Hardware Compare`}
                        className="rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClearCompare}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={onOpenCompare}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Compare Side-by-Side
                </button>
              </div>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                No hardware matches your current filters
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try broadening the socket, memory standard, or price ceiling.
              </p>
              <button
                type="button"
                onClick={() => onChangeFilters(DEFAULT_FILTERS)}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Reset All Filters
              </button>
            </div>
          ) : viewMode !== 'balanced' ? (
            <CatalogueAlternateView
              mode={viewMode}
              products={filteredProducts}
              region={region}
              trackedSet={trackedSet}
              compareIds={compareIds}
              onSelectProduct={onSelectProduct}
              onQuickTrack={onQuickTrack}
              onToggleCompare={onToggleCompare}
              onAddToBuilder={onAddToBuilder}
            />
          ) : (
            <div
              className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3"
              data-testid="catalogue-grid"
            >
              {filteredProducts.map((product) => {
                const best = getBestOffer(product);
                const localizedBestStore = localizeRetailerName(best.retailer, region);
                const brandTrust = getBrandTrustProfile(product.brand);
                const retailerTrust = getRetailerTrustProfile(localizedBestStore);
                const laptopUpgradability = evaluateLaptopUpgradability(product);
                const isTracked = trackedSet.has(product.id);
                const isCompared = compareIds.includes(product.id);
                const releaseInfo = getProductReleaseTelemetry(product);
                const categoryLabel = product.componentType
                  ? product.componentType.toUpperCase()
                  : product.category.charAt(0).toUpperCase() + product.category.slice(1);

                return (
                  <article
                    key={product.id}
                    data-testid={`catalogue-card-${product.id}`}
                    className="glass-card group flex flex-col overflow-hidden rounded-[24px]"
                  >
                    <div className="relative overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product.id)}
                        className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                      >
                        <HardwareMedia
                          imageUrl={product.imageUrl}
                          diagramKind={product.diagramKind}
                          alt={product.name}
                          label={`${product.architecture} · ${product.processNode}`}
                        />
                      </button>

                      {/* On-Hover / Focus-Within Quick Actions Overlay */}
                      <div
                        data-testid={`card-hover-actions-${product.id}`}
                        className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 opacity-0 translate-y-1.5 transition-[opacity,transform] duration-150 ease-out group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100"
                      >
                        <div className="flex items-center gap-1 rounded-full bg-slate-950/75 p-1 backdrop-blur-md ring-1 ring-white/20">
                          <Tooltip content={isTracked ? 'View price alert' : 'Quick track price drop'}>
                            <button
                              type="button"
                              onClick={() => onQuickTrack(product)}
                              aria-label={`Hover track ${product.name}`}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                                isTracked
                                  ? 'bg-emerald-500 text-white'
                                  : 'text-white/90 hover:bg-white/20'
                              }`}
                            >
                              {isTracked ? (
                                <BellRing className="h-3.5 w-3.5" />
                              ) : (
                                <Bell className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </Tooltip>
                          <Tooltip content={isCompared ? 'Remove from Compare' : 'Compare side-by-side'}>
                            <button
                              type="button"
                              onClick={() => onToggleCompare(product.id)}
                              aria-label={`Hover compare ${product.name}`}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                                isCompared
                                  ? 'bg-blue-500 text-white'
                                  : 'text-white/90 hover:bg-white/20'
                              }`}
                            >
                              {isCompared ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Scale className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </Tooltip>
                          {product.category === 'component' && onAddToBuilder && (
                            <Tooltip content="Add straight to PC Builder">
                              <button
                                type="button"
                                onClick={() => onAddToBuilder(product)}
                                aria-label={`Hover add ${product.name} to PC Builder`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/20"
                              >
                                <Cpu className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                          )}
                        </div>

                        <Tooltip content="Open interactive charts & specs" align="end">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product.id)}
                            aria-label={`Quick view ${product.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-white/95 px-3 text-[11px] font-semibold text-slate-900 shadow-sm hover:bg-white"
                          >
                            <span>Quick View</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      {/* Clean unboxed metadata kicker with Brand Trust rating */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {product.brand}
                        </span>
                        <span
                          data-testid={`card-brand-trust-${product.id}`}
                          className={`font-mono text-[11px] font-semibold tabular-nums ${getTrustBadgeToneClass(
                            brandTrust.trustIndex
                          )}`}
                        >
                          {brandTrust.trustIndex}/100 ({brandTrust.ratingOutOf5}★)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {releaseInfo.formattedReleaseDate}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-base font-semibold leading-snug text-slate-900 dark:text-slate-50">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product.id)}
                          className="text-left hover:text-blue-600 focus-visible:underline focus-visible:outline-none dark:hover:text-blue-400"
                        >
                          {product.name}
                        </button>
                      </h3>

                      <p className="mt-1.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {product.keyHighlights.slice(0, 2).join(' · ')}
                      </p>

                      {laptopUpgradability && (
                        <div
                          data-testid={`laptop-upgradability-score-${product.id}`}
                          className={`mt-2.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] tabular-nums ${
                            laptopUpgradability.tone === 'emerald'
                              ? 'border-emerald-500/35 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-300'
                              : laptopUpgradability.tone === 'amber'
                              ? 'border-amber-500/35 bg-amber-50/70 text-amber-800 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-300'
                              : 'border-rose-500/35 bg-rose-50/70 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span>Upgradability {laptopUpgradability.score}/100 ({laptopUpgradability.scoreOutOf10}/10)</span>
                            <span>{laptopUpgradability.shortLabel}</span>
                          </div>
                        </div>
                      )}

                      <div className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                        <span>Next refresh: {releaseInfo.formattedUpcomingDate}</span>
                        <span>({releaseInfo.daysUntilUpcoming}d)</span>
                      </div>

                      {/* Live pricing row with Retailer Trust Index */}
                      <div className="mt-auto pt-4">
                        <div className="flex items-baseline justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                          <div className="min-w-0">
                            <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                              {formatCurrency(best.totalPrice, region)}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              Best at {localizedBestStore}
                            </div>
                            <div
                              data-testid={`card-retailer-trust-${product.id}`}
                              className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400"
                            >
                              Store Trust{' '}
                              <span className={`font-semibold ${getTrustBadgeToneClass(retailerTrust.trustIndex)}`}>
                                {retailerTrust.trustIndex}/100 ({retailerTrust.ratingOutOf5}★)
                              </span>
                            </div>
                          </div>
                          <div className="text-right font-mono text-xs tabular-nums shrink-0">
                            {best.msrpDelta < 0 ? (
                              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                {best.msrpDeltaPct}% vs MSRP
                              </span>
                            ) : best.msrpDelta > 0 ? (
                              <span className="font-medium text-amber-600 dark:text-amber-400">
                                +{best.msrpDeltaPct}% vs MSRP
                              </span>
                            ) : (
                              <span className="text-slate-500 dark:text-slate-400">At MSRP</span>
                            )}
                            <div className="text-[11px] text-slate-400 dark:text-slate-500">
                              MSRP {formatCurrency(product.msrp, region)}
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="mt-3 space-y-2">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product.id)}
                            className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                          >
                            Specs &amp; Prices
                          </button>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => onQuickTrack(product)}
                              aria-label={
                                isTracked
                                  ? `Manage price alert for ${product.name}`
                                  : `Track price for ${product.name}`
                              }
                              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                isTracked
                                  ? 'border-emerald-600/40 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                              }`}
                            >
                              {isTracked ? (
                                <BellRing className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <Bell className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span>{isTracked ? 'Tracked' : 'Track Price'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleCompare(product.id)}
                              aria-pressed={isCompared}
                              data-testid={`hardware-compare-btn-${product.id}`}
                              aria-label={
                                isCompared
                                  ? `Remove ${product.name} from Hardware Compare`
                                  : `Add ${product.name} to Hardware Compare`
                              }
                              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                isCompared
                                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                              }`}
                            >
                              {isCompared ? (
                                <Check className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <Scale className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span>{isCompared ? 'In Compare' : 'Hardware Compare'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
