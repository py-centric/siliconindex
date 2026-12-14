import type { RegionCode, RetailerOffer } from '../types/hardware.ts';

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
  exchangeRateBps: bigint;
  vatImportFactorBps: bigint;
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
    exchangeRateBps: 10_000n,
    vatImportFactorBps: 10_000n,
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
    exchangeRateBps: 186_500n,
    vatImportFactorBps: 11_800n,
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
    exchangeRateBps: 7_900n,
    vatImportFactorBps: 11_200n,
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
    exchangeRateBps: 9_300n,
    vatImportFactorBps: 11_400n,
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
    exchangeRateBps: 15_400n,
    vatImportFactorBps: 11_000n,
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

const BPS_PRODUCT_SCALE = 100_000_000n;

function roundHalfUpToStep(value: bigint, step: bigint): bigint {
  if (step <= 1n) return value;
  if (value >= 0n) {
    return ((value + step / 2n) / step) * step;
  }
  return -(((-value + step / 2n) / step) * step);
}

export function isValidRegionCode(value: unknown): value is RegionCode {
  return typeof value === 'string' && REGION_BY_CODE.has(value as RegionCode);
}

export function getRegionConfig(code: RegionCode = 'US'): RegionConfig {
  return REGION_BY_CODE.get(code) ?? SUPPORTED_REGIONS[0];
}

export function convertUsdCentsToRegionCents(
  usdCents: bigint,
  region: RegionCode = 'US'
): bigint {
  if (region === 'US') return usdCents;
  const cfg = getRegionConfig(region);
  const numerator = usdCents * cfg.exchangeRateBps * cfg.vatImportFactorBps;
  const rawCents =
    numerator >= 0n
      ? (numerator + BPS_PRODUCT_SCALE / 2n) / BPS_PRODUCT_SCALE
      : -((-numerator + BPS_PRODUCT_SCALE / 2n) / BPS_PRODUCT_SCALE);

  if (region === 'ZA') {
    const abs = rawCents < 0n ? -rawCents : rawCents;
    const stepCents = abs >= 100_000n ? 1_000n : 500n;
    return roundHalfUpToStep(rawCents, stepCents);
  }
  return roundHalfUpToStep(rawCents, 100n);
}

export const convertUsdToRegion = convertUsdCentsToRegionCents;

export function convertRegionCentsToUsdCents(
  localCents: bigint,
  region: RegionCode = 'US'
): bigint {
  if (localCents <= 0n) return 0n;
  if (region === 'US') return localCents;
  const cfg = getRegionConfig(region);
  const denom = cfg.exchangeRateBps * cfg.vatImportFactorBps;
  const usdCents = (localCents * BPS_PRODUCT_SCALE + denom / 2n) / denom;
  const roundedUsdCents = roundHalfUpToStep(usdCents, 100n);
  return roundedUsdCents < 100n ? 100n : roundedUsdCents;
}

export const convertRegionToUsd = convertRegionCentsToUsdCents;

function formatGroupingComma(whole: bigint): string {
  return whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatLocalCents(localCents: bigint, region: RegionCode = 'US'): string {
  const cfg = getRegionConfig(region);
  const isNegative = localCents < 0n;
  const abs = isNegative ? -localCents : localCents;
  const whole = abs / 100n;
  const frac = abs % 100n;
  const wholeStr = formatGroupingComma(whole);
  const formattedDigits =
    frac === 0n ? wholeStr : `${wholeStr}.${frac.toString().padStart(2, '0')}`;
  const prefix = region === 'ZA' ? `${cfg.currencySymbol} ` : cfg.currencySymbol;
  return `${isNegative ? '-' : ''}${prefix}${formattedDigits}`;
}

export const formatLocalAmount = formatLocalCents;

export function formatZarCents(zarCents: bigint): string {
  const isNegative = zarCents < 0n;
  const abs = isNegative ? -zarCents : zarCents;
  const whole = abs / 100n;
  const frac = abs % 100n;
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${isNegative ? '-' : ''}R ${grouped}.${frac.toString().padStart(2, '0')}`;
}

export function formatRegionalCurrency(
  usdCents: bigint,
  region: RegionCode = 'US'
): string {
  const converted = convertUsdCentsToRegionCents(usdCents, region);
  return formatLocalCents(converted, region);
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
