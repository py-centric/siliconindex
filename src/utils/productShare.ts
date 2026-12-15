import type { HardwareProduct, RegionCode } from '../types/hardware';
import { formatCurrency, getBestOffer, type MarketStatistics } from './pricing';
import { getRegionConfig, isValidRegionCode, localizeRetailerName } from './regions';

export type SocialSnippetFormat = 'x' | 'reddit' | 'discord';

export function buildProductDeepLink(
  baseUrl: string,
  productId: string,
  region: RegionCode = 'US'
): string {
  try {
    const parsed = new URL(baseUrl);
    parsed.search = '';
    parsed.hash = '';
    parsed.searchParams.set('product', productId);
    parsed.searchParams.set('region', region);
    return parsed.toString();
  } catch {
    const cleanBase = baseUrl.split('?')[0].split('#')[0];
    return `${cleanBase}?product=${encodeURIComponent(productId)}&region=${encodeURIComponent(region)}`;
  }
}

export function parseProductDeepLink(search: string): {
  productId: string | null;
  region: RegionCode | null;
} {
  const params = new URLSearchParams(search);
  const rawProduct = params.get('product')?.trim() || null;
  const rawRegion = params.get('region')?.trim().toUpperCase();
  const region = isValidRegionCode(rawRegion) ? rawRegion : null;
  return {
    productId: rawProduct,
    region,
  };
}

export function generateSocialSnippet(
  format: SocialSnippetFormat,
  product: HardwareProduct,
  stats: MarketStatistics,
  region: RegionCode,
  deepLink: string
): string {
  const best = getBestOffer(product);
  const regionCfg = getRegionConfig(region);
  const localBestPrice = formatCurrency(best.totalPrice, region);
  const localMsrp = formatCurrency(product.msrp, region);
  const localAtl = formatCurrency(stats.allTimeLow, region);
  const local30dAvg = formatCurrency(stats.thirtyDayAverage, region);
  const localRetailer = localizeRetailerName(best.retailer, region);
  const highlights = product.keyHighlights.slice(0, 3).join(' · ');

  if (format === 'x') {
    const deltaLabel =
      best.msrpDelta < 0
        ? ` (${best.msrpDeltaPct}% vs MSRP)`
        : best.msrpDelta > 0
        ? ` (+${best.msrpDeltaPct}% vs MSRP)`
        : ' (at MSRP)';
    return [
      `${product.name} - ${localBestPrice} at ${localRetailer}${deltaLabel}`,
      `${highlights}`,
      `ATL: ${localAtl} · 30D Avg: ${local30dAvg} · Volatility: ${stats.volatilityIndex}/100 (${stats.volatilityLabel})`,
      deepLink,
    ].join('\n');
  }

  if (format === 'reddit') {
    return [
      `### [${product.name}](${deepLink})`,
      `**${product.brand}** · ${product.architecture} (${product.processNode}) · ${regionCfg.name} (${regionCfg.currencyCode})`,
      '',
      `- **Lowest Landed Price:** **${localBestPrice}** at ${localRetailer} (MSRP ${localMsrp})`,
      `- **All-Time Low:** ${localAtl}${stats.allTimeLowDate ? ` (${stats.allTimeLowDate})` : ''}`,
      `- **30-Day Average:** ${local30dAvg} · **Price Volatility Index:** ${stats.volatilityIndex}/100 (${stats.volatilityLabel})`,
      `- **Key Specs:** ${product.keyHighlights.join(' | ')}`,
    ].join('\n');
  }

  // Discord / concise spec card
  return [
    `**${product.name}** (${regionCfg.name} · ${regionCfg.currencyCode})`,
    `> **Best Price:** ${localBestPrice} at ${localRetailer} (MSRP ${localMsrp})`,
    `> **Market Stats:** ATL ${localAtl} | 30D Avg ${local30dAvg} | Volatility ${stats.volatilityIndex}/100 (${stats.volatilityLabel})`,
    `> **Specs:** ${highlights}`,
    `Link: ${deepLink}`,
  ].join('\n');
}
