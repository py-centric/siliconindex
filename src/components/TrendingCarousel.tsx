import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Flame,
  Scale,
} from 'lucide-react';
import type { HardwareProduct, RegionCode } from '../types/hardware';
import { formatCurrency, getBestOffer } from '../utils/pricing';
import { getTrendingProducts } from '../utils/recommendations';
import { localizeRetailerName } from '../utils/regions';
import { HardwareMedia } from './HardwareMedia';
import { Tooltip } from './Tooltip';

interface TrendingCarouselProps {
  products: HardwareProduct[];
  trackedSet: Set<string>;
  compareIds: string[];
  region: RegionCode;
  onSelectProduct: (id: string) => void;
  onQuickTrack: (product: HardwareProduct) => void;
  onToggleCompare: (id: string) => void;
  onAddToBuilder?: (product: HardwareProduct) => void;
}

export function TrendingCarousel({
  products,
  trackedSet,
  compareIds,
  region,
  onSelectProduct,
  onQuickTrack,
  onToggleCompare,
  onAddToBuilder,
}: TrendingCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const trending = useMemo(() => getTrendingProducts(products, 6), [products]);

  if (trending.length === 0) return null;

  const scrollToSlide = (nextIdx: number) => {
    const clamped = (nextIdx + trending.length) % trending.length;
    setActiveIndex(clamped);
    const el = trackRef.current;
    if (!el) return;
    const card = el.children[clamped] as HTMLElement | undefined;
    if (card) {
      el.scrollTo({
        left: Math.max(0, card.offsetLeft - 4),
        behavior: 'smooth',
      });
    }
  };

  const handleScrollSync = () => {
    const el = trackRef.current;
    if (!el || el.children.length === 0) return;
    const firstCard = el.children[0] as HTMLElement;
    const step = firstCard.offsetWidth + 20;
    if (step <= 0) return;
    const idx = Math.round(el.scrollLeft / step);
    setActiveIndex(Math.max(0, Math.min(trending.length - 1, idx)));
  };

  return (
    <section
      data-testid="trending-carousel"
      aria-label="Trending Hardware Carousel"
      className="glass-surface rounded-[26px] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <Flame className="h-3.5 w-3.5" />
            <span>Trending Now</span>
          </div>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-slate-50">
            Most-Watched Enthusiast Hardware
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="mr-1 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {activeIndex + 1} / {trending.length}
          </span>
          <Tooltip content="Previous trending product">
            <button
              type="button"
              data-testid="trending-prev-btn"
              aria-label="Previous trending product"
              onClick={() => scrollToSlide(activeIndex - 1)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-700 backdrop-blur-md transition-transform duration-150 hover:scale-105 hover:bg-white hover:text-slate-950 active:scale-95 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </Tooltip>
          <Tooltip content="Next trending product">
            <button
              type="button"
              data-testid="trending-next-btn"
              aria-label="Next trending product"
              onClick={() => scrollToSlide(activeIndex + 1)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-700 backdrop-blur-md transition-transform duration-150 hover:scale-105 hover:bg-white hover:text-slate-950 active:scale-95 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </Tooltip>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={handleScrollSync}
        className="no-scrollbar mt-4 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 pt-1"
      >
        {trending.map(({ product, trendTag }, idx) => {
          const best = getBestOffer(product);
          const isTracked = trackedSet.has(product.id);
          const isCompared = compareIds.includes(product.id);
          const categoryLabel = product.componentType
            ? product.componentType.toUpperCase()
            : product.category.charAt(0).toUpperCase() + product.category.slice(1);

          return (
            <article
              key={product.id}
              data-testid={`trending-card-${product.id}`}
              className="glass-card group relative flex w-[290px] shrink-0 snap-start flex-col overflow-hidden rounded-[22px] sm:w-[320px]"
            >
              {/* Media with Hover Quick-Actions Overlay */}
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

                {/* On-Hover / Focus-Within Liquid Glass Quick Actions */}
                <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 opacity-0 translate-y-1.5 transition-[opacity,transform] duration-150 ease-out group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100">
                  <div className="flex items-center gap-1.5 rounded-full bg-slate-950/75 p-1 backdrop-blur-md ring-1 ring-white/20">
                    <Tooltip content={isTracked ? 'Manage price alert' : 'Quick track price drop'}>
                      <button
                        type="button"
                        onClick={() => onQuickTrack(product)}
                        aria-label={`Quick track ${product.name}`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                          isTracked
                            ? 'bg-emerald-500 text-white'
                            : 'text-white/90 hover:bg-white/20'
                        }`}
                      >
                        {isTracked ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                      </button>
                    </Tooltip>
                    <Tooltip content={isCompared ? 'Remove from Compare' : 'Add to Hardware Compare'}>
                      <button
                        type="button"
                        onClick={() => onToggleCompare(product.id)}
                        aria-label={`Quick compare ${product.name}`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                          isCompared
                            ? 'bg-blue-500 text-white'
                            : 'text-white/90 hover:bg-white/20'
                        }`}
                      >
                        {isCompared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                      </button>
                    </Tooltip>
                    {product.category === 'component' && onAddToBuilder && (
                      <Tooltip content="Add directly to PC Builder">
                        <button
                          type="button"
                          onClick={() => onAddToBuilder(product)}
                          aria-label={`Add ${product.name} to PC Builder`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/20"
                        >
                          <Cpu className="h-3.5 w-3.5" />
                        </button>
                      </Tooltip>
                    )}
                  </div>

                  <Tooltip content="Inspect full specs & price chart" align="end">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.id)}
                      aria-label={`Open ${product.name} details`}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-white/92 px-3 text-[11px] font-semibold text-slate-900 shadow-sm backdrop-blur-md transition-colors hover:bg-white"
                    >
                      <span>Inspect</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      0{idx + 1}
                    </span>{' '}
                    · {product.brand} · {categoryLabel}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400">
                    {trendTag}
                  </span>
                </div>

                <h3 className="mt-1.5 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-50">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className="line-clamp-1 text-left hover:text-blue-600 focus-visible:underline focus-visible:outline-none dark:hover:text-blue-400"
                  >
                    {product.name}
                  </button>
                </h3>

                <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
                  <div>
                    <div className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-50">
                      {formatCurrency(best.totalPrice, region)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {localizeRetailerName(best.retailer, region)}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">Index</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {product.baselineScore}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Carousel slide progress indicators */}
      <div className="mt-3 flex items-center justify-center gap-1.5" role="tablist" aria-label="Trending slide indicators">
        {trending.map((entry, idx) => (
          <button
            key={entry.product.id}
            type="button"
            role="tab"
            aria-selected={activeIndex === idx}
            aria-label={`Jump to trending item ${idx + 1}: ${entry.product.name}`}
            onClick={() => scrollToSlide(idx)}
            className={`h-1.5 rounded-full transition-all duration-200 ${
              activeIndex === idx
                ? 'w-7 bg-blue-600 dark:bg-blue-400'
                : 'w-2 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700 dark:hover:bg-slate-600'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
