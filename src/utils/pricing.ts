import type {
  HardwareProduct,
  PriceAlert,
  PriceHistoryPoint,
  RegionCode,
  RetailerOffer,
} from '../types/hardware.ts';
import { formatRegionalCurrency } from './regions.ts';

export interface BestOfferSummary {
  retailer: string;
  priceCents: bigint;
  shippingCents: bigint;
  totalPriceCents: bigint;
  inStock: boolean;
  msrpDeltaCents: bigint;
  msrpDeltaPct: number;
}

export interface PriceTrendSummary {
  lowestPriceCents: bigint;
  highestPriceCents: bigint;
  averagePriceCents: bigint;
  currentPriceCents: bigint;
  changePct: number;
  allTimeLowDate: string;
  isAtAllTimeLow: boolean;
}

export interface EvaluatedAlert {
  alert: PriceAlert;
  product: HardwareProduct;
  currentBestCents: bigint;
  bestRetailer: string;
  deltaFromTargetCents: bigint; // negative or 0n means target hit
  isTriggered: boolean;
}

export function getOfferTotal(offer: RetailerOffer): bigint {
  return offer.priceCents + offer.shippingCents;
}

function compareBigIntAsc(a: bigint, b: bigint): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function getBestOffer(product: HardwareProduct): BestOfferSummary {
  const inStockOffers = product.retailers.filter((r) => r.inStock);
  const pool = inStockOffers.length > 0 ? inStockOffers : product.retailers;
  if (pool.length === 0) {
    return {
      retailer: 'MSRP',
      priceCents: product.msrpCents,
      shippingCents: 0n,
      totalPriceCents: product.msrpCents,
      inStock: false,
      msrpDeltaCents: 0n,
      msrpDeltaPct: 0,
    };
  }

  const best = [...pool].sort((a, b) => compareBigIntAsc(getOfferTotal(a), getOfferTotal(b)))[0];
  const totalPriceCents = getOfferTotal(best);
  const msrpDeltaCents = totalPriceCents - product.msrpCents;
  const msrpDeltaPct =
    product.msrpCents > 0n
      ? Math.round((Number(msrpDeltaCents) / Number(product.msrpCents)) * 1000) / 10
      : 0;

  return {
    retailer: best.retailer,
    priceCents: best.priceCents,
    shippingCents: best.shippingCents,
    totalPriceCents,
    inStock: best.inStock,
    msrpDeltaCents,
    msrpDeltaPct,
  };
}

export type TimeRangeKey = '30D' | '90D' | '6M' | '1Y';

export function filterHistoryByRange(
  history: PriceHistoryPoint[],
  range: TimeRangeKey
): PriceHistoryPoint[] {
  if (history.length <= 2) return history;
  const countMap: Record<TimeRangeKey, number> = {
    '30D': 2,
    '90D': 4,
    '6M': 7,
    '1Y': history.length,
  };
  const take = Math.min(history.length, countMap[range]);
  return history.slice(history.length - take);
}

export function analyzePriceTrend(history: PriceHistoryPoint[]): PriceTrendSummary {
  if (history.length === 0) {
    return {
      lowestPriceCents: 0n,
      highestPriceCents: 0n,
      averagePriceCents: 0n,
      currentPriceCents: 0n,
      changePct: 0,
      allTimeLowDate: '',
      isAtAllTimeLow: false,
    };
  }

  let lowest = history[0];
  let highest = history[0];
  let sumCents = 0n;

  for (const pt of history) {
    sumCents += pt.priceCents;
    if (pt.priceCents <= lowest.priceCents) lowest = pt;
    if (pt.priceCents > highest.priceCents) highest = pt;
  }

  const count = BigInt(history.length);
  const averagePriceCents = (sumCents + count / 2n) / count;
  const first = history[0].priceCents;
  const current = history[history.length - 1].priceCents;
  const changePct =
    first > 0n
      ? Math.round(((Number(current - first)) / Number(first)) * 1000) / 10
      : 0;

  return {
    lowestPriceCents: lowest.priceCents,
    highestPriceCents: highest.priceCents,
    averagePriceCents,
    currentPriceCents: current,
    changePct,
    allTimeLowDate: lowest.date,
    isAtAllTimeLow: current <= lowest.priceCents,
  };
}

export function evaluatePriceAlerts(
  alerts: PriceAlert[],
  products: HardwareProduct[]
): EvaluatedAlert[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const result: EvaluatedAlert[] = [];

  for (const alert of alerts) {
    const product = byId.get(alert.productId);
    if (!product) continue;
    const best = getBestOffer(product);
    const deltaFromTargetCents = best.totalPriceCents - alert.targetPriceCents;
    const isTriggered = alert.active && best.totalPriceCents <= alert.targetPriceCents;
    result.push({
      alert,
      product,
      currentBestCents: best.totalPriceCents,
      bestRetailer: best.retailer,
      deltaFromTargetCents,
      isTriggered,
    });
  }

  return result.sort((a, b) => {
    if (a.isTriggered !== b.isTriggered) return a.isTriggered ? -1 : 1;
    return compareBigIntAsc(a.deltaFromTargetCents, b.deltaFromTargetCents);
  });
}

export interface MarketStatistics {
  allTimeLowCents: bigint;
  allTimeLowDate: string;
  allTimeLowRetailer: string;
  allTimeHighCents: bigint;
  thirtyDayAverageCents: bigint;
  thirtyDayDeltaPct: number;
  volatilityIndex: number;
  volatilityLabel: 'Low' | 'Moderate' | 'High';
  isAtAllTimeLow: boolean;
}

export function computeMarketStatistics(
  history: PriceHistoryPoint[],
  currentBestPriceCents?: bigint
): MarketStatistics {
  if (history.length === 0) {
    const fallback = currentBestPriceCents ?? 0n;
    return {
      allTimeLowCents: fallback,
      allTimeLowDate: '',
      allTimeLowRetailer: '',
      allTimeHighCents: fallback,
      thirtyDayAverageCents: fallback,
      thirtyDayDeltaPct: 0,
      volatilityIndex: 0,
      volatilityLabel: 'Low',
      isAtAllTimeLow: true,
    };
  }

  let lowest = history[0];
  let highest = history[0];
  let sumCents = 0n;

  for (const pt of history) {
    sumCents += pt.priceCents;
    if (pt.priceCents <= lowest.priceCents) lowest = pt;
    if (pt.priceCents > highest.priceCents) highest = pt;
  }

  const latestPriceCents = currentBestPriceCents ?? history[history.length - 1].priceCents;
  const allTimeLowCents = lowest.priceCents < latestPriceCents ? lowest.priceCents : latestPriceCents;
  const allTimeHighCents = highest.priceCents > latestPriceCents ? highest.priceCents : latestPriceCents;
  const allTimeLowDate =
    latestPriceCents < lowest.priceCents ? history[history.length - 1].date : lowest.date;
  const allTimeLowRetailer =
    latestPriceCents < lowest.priceCents ? history[history.length - 1].retailer : lowest.retailer;

  const recent30d = filterHistoryByRange(history, '30D');
  const recentLen = BigInt(Math.max(recent30d.length, 1));
  const recentSum = recent30d.reduce((acc, pt) => acc + pt.priceCents, 0n);
  const thirtyDayAverageCents = (recentSum + recentLen / 2n) / recentLen;
  const thirtyDayDeltaPct =
    thirtyDayAverageCents > 0n
      ? Math.round(
          ((Number(latestPriceCents - thirtyDayAverageCents)) / Number(thirtyDayAverageCents)) *
            1000
        ) / 10
      : 0;

  const meanCents = Number(sumCents) / history.length;
  const variance =
    history.reduce((acc, pt) => acc + (Number(pt.priceCents) - meanCents) ** 2, 0) /
    history.length;
  const stdDev = Math.sqrt(variance);
  const cvPct = meanCents > 0 ? (stdDev / meanCents) * 100 : 0;
  const spreadPct =
    meanCents > 0 ? (Number(allTimeHighCents - allTimeLowCents) / meanCents) * 100 : 0;
  const volatilityIndex = Math.round(Math.min(100, cvPct * 4.5 + spreadPct * 1.4));
  const volatilityLabel: MarketStatistics['volatilityLabel'] =
    volatilityIndex < 20 ? 'Low' : volatilityIndex < 45 ? 'Moderate' : 'High';

  return {
    allTimeLowCents,
    allTimeLowDate,
    allTimeLowRetailer,
    allTimeHighCents,
    thirtyDayAverageCents,
    thirtyDayDeltaPct,
    volatilityIndex,
    volatilityLabel,
    isAtAllTimeLow: latestPriceCents <= allTimeLowCents,
  };
}

export function formatCurrency(amountCents: bigint, region: RegionCode = 'US'): string {
  return formatRegionalCurrency(amountCents, region);
}
