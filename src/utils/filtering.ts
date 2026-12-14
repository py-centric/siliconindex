import type { FilterState, HardwareProduct } from '../types/hardware.ts';
import { getBestOffer } from './pricing.ts';

export const DEFAULT_FILTERS: FilterState = {
  search: '',
  category: 'all',
  componentType: 'all',
  brand: 'all',
  socket: 'all',
  memoryType: 'all',
  architecture: 'all',
  maxPriceCents: 450_000n,
  inStockOnly: false,
  sortBy: 'highest_benchmark',
};

export function extractFilterOptions(products: HardwareProduct[]) {
  const brands = Array.from(new Set(products.map((p) => p.brand))).sort();
  const sockets = Array.from(
    new Set(
      products
        .map((p) => p.compatibility.socket)
        .filter((v): v is string => Boolean(v))
    )
  ).sort();
  const memoryTypes = Array.from(
    new Set(
      products
        .map((p) => p.compatibility.memoryType)
        .filter((v): v is NonNullable<HardwareProduct['compatibility']['memoryType']> => Boolean(v))
    )
  ).sort();
  const architectures = Array.from(new Set(products.map((p) => p.architecture))).sort();

  return { brands, sockets, memoryTypes, architectures };
}

export function filterAndSortCatalogue(
  products: HardwareProduct[],
  filters: FilterState
): HardwareProduct[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (filters.category !== 'all' && product.category !== filters.category) {
      return false;
    }

    if (
      filters.componentType !== 'all' &&
      product.componentType !== filters.componentType
    ) {
      return false;
    }

    if (filters.brand !== 'all' && product.brand !== filters.brand) {
      return false;
    }

    if (
      filters.socket !== 'all' &&
      product.compatibility.socket !== filters.socket
    ) {
      return false;
    }

    if (
      filters.memoryType !== 'all' &&
      product.compatibility.memoryType !== filters.memoryType
    ) {
      return false;
    }

    if (
      filters.architecture !== 'all' &&
      product.architecture !== filters.architecture
    ) {
      return false;
    }

    const best = getBestOffer(product);
    if (best.totalPriceCents > filters.maxPriceCents) {
      return false;
    }

    if (filters.inStockOnly && !best.inStock) {
      return false;
    }

    if (query) {
      const searchable = [
        product.name,
        product.brand,
        product.architecture,
        product.tagline,
        product.compatibility.socket ?? '',
        product.compatibility.chipset ?? '',
        product.compatibility.memoryType ?? '',
        ...product.keyHighlights,
        ...product.specs.map((s) => `${s.label} ${s.value}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(query)) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const bestA = getBestOffer(a);
    const bestB = getBestOffer(b);

    switch (filters.sortBy) {
      case 'lowest_price':
        return bestA.totalPriceCents < bestB.totalPriceCents
          ? -1
          : bestA.totalPriceCents > bestB.totalPriceCents
          ? 1
          : 0;
      case 'biggest_drop':
        return bestA.msrpDeltaPct - bestB.msrpDeltaPct;
      case 'newest':
        return b.releaseQuarter.localeCompare(a.releaseQuarter);
      case 'highest_benchmark':
      default:
        return b.baselineScore - a.baselineScore;
    }
  });
}

export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  if (filters.search.trim()) count++;
  if (filters.category !== 'all') count++;
  if (filters.componentType !== 'all') count++;
  if (filters.brand !== 'all') count++;
  if (filters.socket !== 'all') count++;
  if (filters.memoryType !== 'all') count++;
  if (filters.architecture !== 'all') count++;
  if (filters.maxPriceCents < DEFAULT_FILTERS.maxPriceCents) count++;
  if (filters.inStockOnly) count++;
  return count;
}
