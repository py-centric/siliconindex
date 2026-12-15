import type { HardwareProduct } from '../types/hardware';
import { getBestOffer } from './pricing';

export interface TrendingProductEntry {
  product: HardwareProduct;
  trendTag: string;
  trendScore: number;
}

/**
 * Ranks hardware items for the Trending Products carousel by combining enthusiast
 * benchmark index, active discount below MSRP, and release recency.
 */
export function getTrendingProducts(
  catalogue: HardwareProduct[],
  limit: number = 6
): TrendingProductEntry[] {
  if (limit <= 0 || catalogue.length === 0) return [];

  const scored = catalogue.map((product) => {
    const best = getBestOffer(product);
    const discountPct = best.msrpDelta < 0 ? Math.abs(best.msrpDeltaPct) : 0;
    const recencyBonus = product.releaseQuarter.includes('2026')
      ? 60
      : product.releaseQuarter.includes('2025')
      ? 35
      : 10;
    const trendScore = Math.round(product.baselineScore + discountPct * 9 + recencyBonus);

    let trendTag: string;
    if (discountPct >= 10) {
      trendTag = `${discountPct}% below MSRP`;
    } else if (product.baselineScore >= 940) {
      trendTag = 'Top Benchmark Leader';
    } else if (product.releaseQuarter.includes('2026')) {
      trendTag = `${product.releaseQuarter} Flagship`;
    } else {
      trendTag = 'High Community Demand';
    }

    return { product, trendTag, trendScore };
  });

  scored.sort((a, b) => b.trendScore - a.trendScore);
  return scored.slice(0, limit);
}

/**
 * Finds related hardware products matching the current item by component type,
 * category, socket/memory platform, and comparable price tier.
 */
export function getSimilarProducts(
  target: HardwareProduct,
  catalogue: HardwareProduct[],
  limit: number = 4
): HardwareProduct[] {
  if (limit <= 0) return [];

  const targetPrice = getBestOffer(target).totalPrice;

  const candidates = catalogue
    .filter((item) => item.id !== target.id)
    .map((item) => {
      let score = 0;

      if (target.componentType && item.componentType === target.componentType) {
        score += 100;
      } else if (item.category === target.category) {
        score += 55;
      }

      if (
        target.compatibility.socket &&
        item.compatibility.socket &&
        item.compatibility.socket === target.compatibility.socket
      ) {
        score += 35;
      }

      if (
        target.compatibility.memoryType &&
        item.compatibility.memoryType &&
        item.compatibility.memoryType === target.compatibility.memoryType
      ) {
        score += 18;
      }

      if (item.brand === target.brand) {
        score += 10;
      }

      const itemPrice = getBestOffer(item).totalPrice;
      const priceDiffRatio = Math.abs(itemPrice - targetPrice) / Math.max(200, targetPrice);
      score += Math.max(0, 24 - Math.round(priceDiffRatio * 24));

      return { item, score };
    });

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.item.baselineScore - a.item.baselineScore;
  });

  return candidates.slice(0, limit).map((c) => c.item);
}
