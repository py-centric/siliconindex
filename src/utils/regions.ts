import type { RegionCode, RetailerOffer } from '../types/hardware';

export interface RegionalRetailerMapping {
  name: string;
  url: string;
}

export interface RegionConfig {
  code: RegionCode;
  name: string;
  shortLabel: string;
  currencyCode: string;
  currencySymbol: string;
  exchangeRate: number;
  vatImportFactor: number;
  taxNote: string;
  retailerMap: Record<string, RegionalRetailerMapping>;
}

export const SUPPORTED_REGIONS: RegionConfig[] = [
  {
    code: 'US',
    name: 'United States',
    shortLabel: 'United States (USD)',
    currencyCode: 'USD',
    currencySymbol: '$',
    exchangeRate: 1,
    vatImportFactor: 1,
    taxNote: 'Excl. state sales tax',
    retailerMap: {
      'Micro Center': { name: 'Micro Center', url: 'https://www.microcenter.com' },
      Newegg: { name: 'Newegg', url: 'https://www.newegg.com' },
      Amazon: { name: 'Amazon', url: 'https://www.amazon.com' },
      'Best Buy': { name: 'Best Buy', url: 'https://www.bestbuy.com' },
      'B&H Photo': { name: 'B&H Photo', url: 'https://www.bhphotovideo.com' },
    },
  },
  {
    code: 'ZA',
    name: 'South Africa',
    shortLabel: 'South Africa (ZAR)',
    currencyCode: 'ZAR',
    currencySymbol: 'R',
    exchangeRate: 18.65,
    vatImportFactor: 1.18,
    taxNote: 'Incl. 15% VAT & ZA import est.',
    retailerMap: {
      'Micro Center': { name: 'Wootware', url: 'https://www.wootware.co.za' },
      Newegg: { name: 'Evetech', url: 'https://www.evetech.co.za' },
      Amazon: { name: 'Takealot', url: 'https://www.takealot.com' },
      'Best Buy': { name: 'Dreamware Tech', url: 'https://www.dreamwaretech.co.za' },
      'B&H Photo': { name: 'Progenix', url: 'https://progenix.co.za' },
    },
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    shortLabel: 'United Kingdom (GBP)',
    currencyCode: 'GBP',
    currencySymbol: '£',
    exchangeRate: 0.79,
    vatImportFactor: 1.12,
    taxNote: 'Incl. 20% UK VAT',
    retailerMap: {
      'Micro Center': { name: 'Scan UK', url: 'https://www.scan.co.uk' },
      Newegg: { name: 'Overclockers UK', url: 'https://www.overclockers.co.uk' },
      Amazon: { name: 'Amazon UK', url: 'https://www.amazon.co.uk' },
      'Best Buy': { name: 'Currys', url: 'https://www.currys.co.uk' },
      'B&H Photo': { name: 'CCL Online', url: 'https://www.cclonline.com' },
    },
  },
  {
    code: 'EU',
    name: 'European Union',
    shortLabel: 'Europe (EUR)',
    currencyCode: 'EUR',
    currencySymbol: '€',
    exchangeRate: 0.93,
    vatImportFactor: 1.14,
    taxNote: 'Incl. EU VAT',
    retailerMap: {
      'Micro Center': { name: 'Mindfactory', url: 'https://www.mindfactory.de' },
      Newegg: { name: 'Alternate', url: 'https://www.alternate.de' },
      Amazon: { name: 'Amazon DE', url: 'https://www.amazon.de' },
      'Best Buy': { name: 'Caseking', url: 'https://www.caseking.de' },
      'B&H Photo': { name: 'LDLC', url: 'https://www.ldlc.com' },
    },
  },
  {
    code: 'AU',
    name: 'Australia',
    shortLabel: 'Australia (AUD)',
    currencyCode: 'AUD',
    currencySymbol: 'A$',
    exchangeRate: 1.54,
    vatImportFactor: 1.1,
    taxNote: 'Incl. 10% GST',
    retailerMap: {
      'Micro Center': { name: 'PCCaseGear', url: 'https://www.pccasegear.com' },
      Newegg: { name: 'Scorptec', url: 'https://www.scorptec.com.au' },
      Amazon: { name: 'Amazon AU', url: 'https://www.amazon.com.au' },
      'Best Buy': { name: 'Umart', url: 'https://www.umart.com.au' },
      'B&H Photo': { name: 'Mwave', url: 'https://www.mwave.com.au' },
    },
  },
];

const REGION_BY_CODE = new Map<RegionCode, RegionConfig>(
  SUPPORTED_REGIONS.map((r) => [r.code, r])
);

export function isValidRegionCode(value: unknown): value is RegionCode {
  return typeof value === 'string' && REGION_BY_CODE.has(value as RegionCode);
}

export function getRegionConfig(code: RegionCode = 'US'): RegionConfig {
  return REGION_BY_CODE.get(code) ?? SUPPORTED_REGIONS[0];
}

export function convertUsdToRegion(usdAmount: number, region: RegionCode = 'US'): number {
  if (!Number.isFinite(usdAmount)) return 0;
  if (region === 'US') return Math.round(usdAmount);
  const cfg = getRegionConfig(region);
  const raw = usdAmount * cfg.exchangeRate * cfg.vatImportFactor;
  if (region === 'ZA') {
    const abs = Math.abs(raw);
    const step = abs >= 1000 ? 10 : 5;
    return Math.round(raw / step) * step;
  }
  return Math.round(raw);
}

export function convertRegionToUsd(localAmount: number, region: RegionCode = 'US'): number {
  if (!Number.isFinite(localAmount) || localAmount <= 0) return 0;
  if (region === 'US') return Math.round(localAmount);
  const cfg = getRegionConfig(region);
  const divisor = cfg.exchangeRate * cfg.vatImportFactor;
  return Math.max(1, Math.round(localAmount / divisor));
}

export function formatLocalAmount(localAmount: number, region: RegionCode = 'US'): string {
  const cfg = getRegionConfig(region);
  const isNegative = localAmount < 0;
  const formattedDigits = Math.abs(Math.round(localAmount)).toLocaleString('en-US');
  const prefix = region === 'ZA' ? `${cfg.currencySymbol} ` : cfg.currencySymbol;
  return `${isNegative ? '-' : ''}${prefix}${formattedDigits}`;
}

export function formatRegionalCurrency(usdAmount: number, region: RegionCode = 'US'): string {
  const converted = convertUsdToRegion(usdAmount, region);
  return formatLocalAmount(converted, region);
}

export function localizeRetailerName(retailer: string, region: RegionCode = 'US'): string {
  if (region === 'US') return retailer;
  const cfg = getRegionConfig(region);
  return cfg.retailerMap[retailer]?.name ?? retailer;
}

export function localizeRetailerOffer(
  offer: RetailerOffer,
  region: RegionCode = 'US'
): RetailerOffer {
  if (region === 'US') return offer;
  const cfg = getRegionConfig(region);
  const mapped = cfg.retailerMap[offer.retailer];
  if (!mapped) return offer;
  return {
    ...offer,
    retailer: mapped.name,
    url: mapped.url,
  };
}
