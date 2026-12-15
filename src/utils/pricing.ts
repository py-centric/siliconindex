import type {
  HardwareProduct,
  PriceAlert,
  PriceHistoryPoint,
  RegionCode,
  RetailerOffer,
} from '../types/hardware';
import { formatRegionalCurrency } from './regions';

export interface BestOfferSummary {
  retailer: string;
  price: number;
  shipping: number;
  totalPrice: number;
  inStock: boolean;
  msrpDelta: number;
  msrpDeltaPct: number;
}

export interface PriceTrendSummary {
  lowestPrice: number;
  highestPrice: number;
  averagePrice: number;
  currentPrice: number;
  changePct: number;
  allTimeLowDate: string;
  isAtAllTimeLow: boolean;
}

export interface EvaluatedAlert {
  alert: PriceAlert;
  product: HardwareProduct;
  currentBest: number;
  bestRetailer: string;
  deltaFromTarget: number; // negative or 0 means target hit
  isTriggered: boolean;
}

export function getOfferTotal(offer: RetailerOffer): number {
  return offer.price + offer.shipping;
}

export function getBestOffer(product: HardwareProduct): BestOfferSummary {
  const inStockOffers = product.retailers.filter((r) => r.inStock);
  const pool = inStockOffers.length > 0 ? inStockOffers : product.retailers;
  if (pool.length === 0) {
    return {
      retailer: 'MSRP',
      price: product.msrp,
      shipping: 0,
      totalPrice: product.msrp,
      inStock: false,
      msrpDelta: 0,
      msrpDeltaPct: 0,
    };
  }

  const best = [...pool].sort((a, b) => getOfferTotal(a) - getOfferTotal(b))[0];
  const totalPrice = getOfferTotal(best);
  const msrpDelta = totalPrice - product.msrp;
  const msrpDeltaPct = product.msrp > 0 ? Math.round((msrpDelta / product.msrp) * 1000) / 10 : 0;

  return {
    retailer: best.retailer,
    price: best.price,
    shipping: best.shipping,
    totalPrice,
    inStock: best.inStock,
    msrpDelta,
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
      lowestPrice: 0,
      highestPrice: 0,
      averagePrice: 0,
      currentPrice: 0,
      changePct: 0,
      allTimeLowDate: '',
      isAtAllTimeLow: false,
    };
  }

  let lowest = history[0];
  let highest = history[0];
  let sum = 0;

  for (const pt of history) {
    sum += pt.price;
    if (pt.price <= lowest.price) lowest = pt;
    if (pt.price > highest.price) highest = pt;
  }

  const first = history[0].price;
  const current = history[history.length - 1].price;
  const changePct = first > 0 ? Math.round(((current - first) / first) * 1000) / 10 : 0;

  return {
    lowestPrice: lowest.price,
    highestPrice: highest.price,
    averagePrice: Math.round(sum / history.length),
    currentPrice: current,
    changePct,
    allTimeLowDate: lowest.date,
    isAtAllTimeLow: current <= lowest.price,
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
    const deltaFromTarget = best.totalPrice - alert.targetPrice;
    const isTriggered = alert.active && best.totalPrice <= alert.targetPrice;
    result.push({
      alert,
      product,
      currentBest: best.totalPrice,
      bestRetailer: best.retailer,
      deltaFromTarget,
      isTriggered,
    });
  }

  return result.sort((a, b) => {
    if (a.isTriggered !== b.isTriggered) return a.isTriggered ? -1 : 1;
    return a.deltaFromTarget - b.deltaFromTarget;
  });
}

export interface MarketStatistics {
  allTimeLow: number;
  allTimeLowDate: string;
  allTimeLowRetailer: string;
  allTimeHigh: number;
  thirtyDayAverage: number;
  thirtyDayDeltaPct: number;
  volatilityIndex: number;
  volatilityLabel: 'Low' | 'Moderate' | 'High';
  isAtAllTimeLow: boolean;
}

export function computeMarketStatistics(
  history: PriceHistoryPoint[],
  currentBestPrice?: number
): MarketStatistics {
  if (history.length === 0) {
    const fallback = currentBestPrice ?? 0;
    return {
      allTimeLow: fallback,
      allTimeLowDate: '',
      allTimeLowRetailer: '',
      allTimeHigh: fallback,
      thirtyDayAverage: fallback,
      thirtyDayDeltaPct: 0,
      volatilityIndex: 0,
      volatilityLabel: 'Low',
      isAtAllTimeLow: true,
    };
  }

  let lowest = history[0];
  let highest = history[0];
  let sum = 0;

  for (const pt of history) {
    sum += pt.price;
    if (pt.price <= lowest.price) lowest = pt;
    if (pt.price > highest.price) highest = pt;
  }

  const latestPrice = currentBestPrice ?? history[history.length - 1].price;
  const allTimeLow = Math.min(lowest.price, latestPrice);
  const allTimeHigh = Math.max(highest.price, latestPrice);
  const allTimeLowDate = latestPrice < lowest.price ? history[history.length - 1].date : lowest.date;
  const allTimeLowRetailer =
    latestPrice < lowest.price ? history[history.length - 1].retailer : lowest.retailer;

  const recent30d = filterHistoryByRange(history, '30D');
  const thirtyDayAverage = Math.round(
    recent30d.reduce((acc, pt) => acc + pt.price, 0) / Math.max(recent30d.length, 1)
  );
  const thirtyDayDeltaPct =
    thirtyDayAverage > 0
      ? Math.round(((latestPrice - thirtyDayAverage) / thirtyDayAverage) * 1000) / 10
      : 0;

  const mean = sum / history.length;
  const variance =
    history.reduce((acc, pt) => acc + (pt.price - mean) ** 2, 0) / history.length;
  const stdDev = Math.sqrt(variance);
  const cvPct = mean > 0 ? (stdDev / mean) * 100 : 0;
  const spreadPct = mean > 0 ? ((allTimeHigh - allTimeLow) / mean) * 100 : 0;
  const volatilityIndex = Math.round(Math.min(100, cvPct * 4.5 + spreadPct * 1.4));
  const volatilityLabel: MarketStatistics['volatilityLabel'] =
    volatilityIndex < 20 ? 'Low' : volatilityIndex < 45 ? 'Moderate' : 'High';

  return {
    allTimeLow,
    allTimeLowDate,
    allTimeLowRetailer,
    allTimeHigh,
    thirtyDayAverage,
    thirtyDayDeltaPct,
    volatilityIndex,
    volatilityLabel,
    isAtAllTimeLow: latestPrice <= allTimeLow,
  };
}

export function formatCurrency(amount: number, region: RegionCode = 'US'): string {
  return formatRegionalCurrency(amount, region);
}
