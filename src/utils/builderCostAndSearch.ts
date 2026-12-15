import {
  ComponentType,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import { analyzePcBuild } from './compatibility';
import { getBestOffer, getOfferTotal } from './pricing';
import {
  convertUsdToRegion,
  formatLocalAmount,
  getRegionConfig,
  localizeRetailerName,
} from './regions';

export type UsTaxProfileId = 'US-OR' | 'US-TX' | 'US-NY' | 'US-CA';

export interface UsStateTaxProfile {
  id: UsTaxProfileId;
  label: string;
  shortLabel: string;
  ratePct: number;
  description: string;
}

export const US_STATE_TAX_PROFILES: UsStateTaxProfile[] = [
  {
    id: 'US-OR',
    label: 'Oregon / Delaware / NH (0.0% Tax-Free)',
    shortLabel: 'Tax-Free State (0%)',
    ratePct: 0.0,
    description: 'Zero state or local retail sales tax on computer hardware.',
  },
  {
    id: 'US-TX',
    label: 'Texas / Georgia / Virginia (6.25% State Tax)',
    shortLabel: 'Standard State (6.25%)',
    ratePct: 6.25,
    description: 'Baseline state sales tax applied at checkout across major US metros.',
  },
  {
    id: 'US-NY',
    label: 'New York / Illinois / Florida (8.25% Combined)',
    shortLabel: 'Metro Combined (8.25%)',
    ratePct: 8.25,
    description: 'Combined state and municipal county sales tax.',
  },
  {
    id: 'US-CA',
    label: 'California / Washington (9.5% Tech Corridor)',
    shortLabel: 'High-Tax Metro (9.5%)',
    ratePct: 9.5,
    description: 'Silicon Valley / Seattle combined state, county, and district sales tax.',
  },
];

export interface BuildCostLineItem {
  slot: ComponentType;
  slotLabel: string;
  productId: string;
  productName: string;
  brand: string;
  lowestRetailer: string;
  basePriceUsd: number;
  shippingUsd: number;
  lowestTotalUsd: number;
  highestRetailerTotalUsd: number;
  msrpUsd: number;
  msrpSavingsUsd: number;
  retailerSpreadSavingsUsd: number;
  inStock: boolean;
  localizedPriceFormatted: string;
}

export interface RegionalTaxImpactRow {
  regionCode: RegionCode;
  regionName: string;
  currencyCode: string;
  taxLabel: string;
  effectiveTaxRatePct: number;
  taxMode: 'additive' | 'inclusive';
  preTaxLocalFormatted: string;
  estimatedTaxLocalFormatted: string;
  grandTotalLocalFormatted: string;
  grandTotalUsdEquivalent: number;
}

export interface BuildCostAndTaxReport {
  lineItems: BuildCostLineItem[];
  installedSlotCount: number;
  subtotalUsd: number;
  shippingTotalUsd: number;
  combinedMsrpUsd: number;
  msrpSavingsUsd: number;
  retailerArbitrageSavingsUsd: number;
  activeRegion: RegionCode;
  activeTaxRatePct: number;
  activeTaxLabel: string;
  activeTaxMode: 'additive' | 'inclusive';
  preTaxFormatted: string;
  estimatedTaxFormatted: string;
  grandTotalFormatted: string;
  estimatedTaxUsd: number;
  grandTotalUsd: number;
  uniqueRetailers: string[];
  regionalTaxImpacts: RegionalTaxImpactRow[];
}

const SLOT_ORDER: Array<{
  slot: ComponentType;
  label: string;
  getKey: (b: PcBuildSelection) => string | undefined;
}> = [
  { slot: 'cpu', label: 'Processor (CPU)', getKey: (b) => b.cpuId },
  { slot: 'motherboard', label: 'Motherboard', getKey: (b) => b.motherboardId },
  { slot: 'gpu', label: 'Graphics Card (GPU)', getKey: (b) => b.gpuId },
  { slot: 'ram', label: 'Memory (RAM)', getKey: (b) => b.ramId },
  { slot: 'psu', label: 'Power Supply (PSU)', getKey: (b) => b.psuId },
  { slot: 'case', label: 'PC Case / Chassis', getKey: (b) => b.caseId },
];

const REGIONAL_VAT_RATES: Record<RegionCode, { ratePct: number; label: string; mode: 'additive' | 'inclusive' }> = {
  US: { ratePct: 8.25, label: 'US State & Local Sales Tax', mode: 'additive' },
  ZA: { ratePct: 15.0, label: 'South Africa 15% VAT + Import Duty', mode: 'inclusive' },
  GB: { ratePct: 20.0, label: 'United Kingdom 20% HMRC VAT', mode: 'inclusive' },
  EU: { ratePct: 20.0, label: 'European Union ~20% Standard VAT', mode: 'inclusive' },
  AU: { ratePct: 10.0, label: 'Australia 10% GST', mode: 'inclusive' },
};

export function calculateBuildTotalCostWithTax(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  region: RegionCode = 'US',
  usTaxProfileId: UsTaxProfileId = 'US-NY'
): BuildCostAndTaxReport {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const lineItems: BuildCostLineItem[] = [];

  for (const s of SLOT_ORDER) {
    const pid = s.getKey(selection);
    if (!pid) continue;
    const prod = byId.get(pid);
    if (!prod) continue;

    const best = getBestOffer(prod);
    const highestOfferTotal =
      prod.retailers.length > 0
        ? Math.max(...prod.retailers.map((r) => getOfferTotal(r)))
        : prod.msrp;

    const localizedRetailer = localizeRetailerName(best.retailer, region);
    const localAmount = convertUsdToRegion(best.totalPrice, region);

    lineItems.push({
      slot: s.slot,
      slotLabel: s.label,
      productId: prod.id,
      productName: prod.name,
      brand: prod.brand,
      lowestRetailer: localizedRetailer,
      basePriceUsd: best.price,
      shippingUsd: best.shipping,
      lowestTotalUsd: best.totalPrice,
      highestRetailerTotalUsd: highestOfferTotal,
      msrpUsd: prod.msrp,
      msrpSavingsUsd: Math.max(0, prod.msrp - best.totalPrice),
      retailerSpreadSavingsUsd: Math.max(0, highestOfferTotal - best.totalPrice),
      inStock: best.inStock,
      localizedPriceFormatted: formatLocalAmount(localAmount, region),
    });
  }

  const subtotalUsd = lineItems.reduce((acc, item) => acc + item.lowestTotalUsd, 0);
  const shippingTotalUsd = lineItems.reduce((acc, item) => acc + item.shippingUsd, 0);
  const combinedMsrpUsd = lineItems.reduce((acc, item) => acc + item.msrpUsd, 0);
  const msrpSavingsUsd = lineItems.reduce((acc, item) => acc + item.msrpSavingsUsd, 0);
  const retailerArbitrageSavingsUsd = lineItems.reduce(
    (acc, item) => acc + item.retailerSpreadSavingsUsd,
    0
  );

  const usProfile =
    US_STATE_TAX_PROFILES.find((p) => p.id === usTaxProfileId) ?? US_STATE_TAX_PROFILES[2];

  const uniqueRetailers = Array.from(new Set(lineItems.map((i) => i.lowestRetailer)));

  // Build cross-region tax impact comparison table
  const regionsOrder: RegionCode[] = ['US', 'ZA', 'GB', 'EU', 'AU'];
  const regionalTaxImpacts: RegionalTaxImpactRow[] = regionsOrder.map((rCode) => {
    const cfg = getRegionConfig(rCode);
    const vatMeta = REGIONAL_VAT_RATES[rCode];

    if (rCode === 'US') {
      const ratePct = usProfile.ratePct;
      const taxUsd = Math.round(subtotalUsd * (ratePct / 100));
      const grandUsd = subtotalUsd + taxUsd;
      return {
        regionCode: 'US',
        regionName: `${cfg.name} (${usProfile.shortLabel})`,
        currencyCode: cfg.currencyCode,
        taxLabel: usProfile.label,
        effectiveTaxRatePct: ratePct,
        taxMode: 'additive',
        preTaxLocalFormatted: formatLocalAmount(subtotalUsd, 'US'),
        estimatedTaxLocalFormatted: formatLocalAmount(taxUsd, 'US'),
        grandTotalLocalFormatted: formatLocalAmount(grandUsd, 'US'),
        grandTotalUsdEquivalent: grandUsd,
      };
    }

    // For VAT/GST-inclusive regions (ZA, GB, EU, AU), convertUsdToRegion includes VAT & import factor
    const grandLocal = convertUsdToRegion(subtotalUsd, rCode);
    const rateFraction = vatMeta.ratePct / 100;
    const preTaxLocal = Math.round(grandLocal / (1 + rateFraction));
    const embeddedTaxLocal = Math.max(0, grandLocal - preTaxLocal);
    const grandUsdEquiv = Math.round(subtotalUsd * cfg.vatImportFactor);

    return {
      regionCode: rCode,
      regionName: cfg.name,
      currencyCode: cfg.currencyCode,
      taxLabel: vatMeta.label,
      effectiveTaxRatePct: vatMeta.ratePct,
      taxMode: 'inclusive',
      preTaxLocalFormatted: formatLocalAmount(preTaxLocal, rCode),
      estimatedTaxLocalFormatted: formatLocalAmount(embeddedTaxLocal, rCode),
      grandTotalLocalFormatted: formatLocalAmount(grandLocal, rCode),
      grandTotalUsdEquivalent: grandUsdEquiv,
    };
  });

  const activeImpact =
    regionalTaxImpacts.find((r) => r.regionCode === region) ?? regionalTaxImpacts[0];

  const estimatedTaxUsd =
    region === 'US'
      ? Math.round(subtotalUsd * (usProfile.ratePct / 100))
      : Math.round(
          subtotalUsd *
            (getRegionConfig(region).vatImportFactor - 1)
        );

  const grandTotalUsd =
    region === 'US' ? subtotalUsd + estimatedTaxUsd : activeImpact.grandTotalUsdEquivalent;

  return {
    lineItems,
    installedSlotCount: lineItems.length,
    subtotalUsd,
    shippingTotalUsd,
    combinedMsrpUsd,
    msrpSavingsUsd,
    retailerArbitrageSavingsUsd,
    activeRegion: region,
    activeTaxRatePct: activeImpact.effectiveTaxRatePct,
    activeTaxLabel: activeImpact.taxLabel,
    activeTaxMode: activeImpact.taxMode,
    preTaxFormatted: activeImpact.preTaxLocalFormatted,
    estimatedTaxFormatted: activeImpact.estimatedTaxLocalFormatted,
    grandTotalFormatted: activeImpact.grandTotalLocalFormatted,
    estimatedTaxUsd,
    grandTotalUsd,
    uniqueRetailers,
    regionalTaxImpacts,
  };
}

export interface PredictiveSearchSuggestion {
  product: HardwareProduct;
  slot: ComponentType;
  slotLabel: string;
  matchedSpecSnippet: string;
  lowestPriceUsd: number;
  lowestRetailer: string;
  localizedPriceFormatted: string;
  currentlyInstalledName: string | null;
  priceDeltaUsd: number;
  wattageDelta: number;
  isAlreadyInstalled: boolean;
  compatibilityStatus: 'compatible' | 'warning' | 'incompatible';
  relevanceScore: number;
}

const SLOT_KEYWORDS: Record<ComponentType, string[]> = {
  cpu: ['cpu', 'processor', 'ryzen', 'core ultra', 'am5', 'lga1851', 'x3d', 'cores', 'threads'],
  gpu: ['gpu', 'graphics', 'video card', 'geforce', 'rtx', 'radeon', 'rx', 'vram', 'gddr7', 'dlss'],
  motherboard: ['motherboard', 'mobo', 'board', 'mainboard', 'x870e', 'z890', 'atx', 'chipset'],
  ram: ['ram', 'memory', 'ddr5', 'dimm', 'cl28', 'g.skill', 'trident', 'flare', '64gb'],
  psu: ['psu', 'power supply', 'watt', 'atx 3.1', '12v-2x6', 'platinum', 'gold', 'corsair'],
  case: ['case', 'chassis', 'enclosure', 'tower', 'sff', 'mesh', 'fractal', 'north'],
  storage: ['ssd', 'nvme', 'storage'],
};

const SLOT_LABELS: Record<ComponentType, string> = {
  cpu: 'Processor (CPU)',
  gpu: 'Graphics Card (GPU)',
  motherboard: 'Motherboard',
  ram: 'Memory (RAM)',
  psu: 'Power Supply (PSU)',
  case: 'PC Case / Chassis',
  storage: 'Storage',
};

export function applyComponentToBuild(
  currentBuild: PcBuildSelection,
  product: HardwareProduct
): PcBuildSelection {
  const next = { ...currentBuild };
  switch (product.componentType) {
    case 'cpu':
      next.cpuId = product.id;
      break;
    case 'gpu':
      next.gpuId = product.id;
      break;
    case 'motherboard':
      next.motherboardId = product.id;
      break;
    case 'ram':
      next.ramId = product.id;
      break;
    case 'psu':
      next.psuId = product.id;
      break;
    case 'case':
      next.caseId = product.id;
      break;
    default:
      break;
  }
  return next;
}

function getInstalledProductIdForSlot(
  build: PcBuildSelection,
  slot?: ComponentType
): string | undefined {
  switch (slot) {
    case 'cpu':
      return build.cpuId;
    case 'gpu':
      return build.gpuId;
    case 'motherboard':
      return build.motherboardId;
    case 'ram':
      return build.ramId;
    case 'psu':
      return build.psuId;
    case 'case':
      return build.caseId;
    default:
      return undefined;
  }
}

export function searchBuilderComponents(
  query: string,
  catalogue: HardwareProduct[],
  currentBuild: PcBuildSelection,
  options?: {
    slotFilter?: 'all' | ComponentType;
    region?: RegionCode;
    limit?: number;
  }
): PredictiveSearchSuggestion[] {
  const region = options?.region ?? 'US';
  const slotFilter = options?.slotFilter ?? 'all';
  const limit = options?.limit ?? 8;

  const components = catalogue.filter(
    (p) =>
      p.category === 'component' &&
      p.componentType &&
      (slotFilter === 'all' || p.componentType === slotFilter)
  );

  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const currentAnalysis = analyzePcBuild(currentBuild, catalogue);
  const normalizedQuery = query.trim().toLowerCase();
  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);

  const results: PredictiveSearchSuggestion[] = [];

  for (const product of components) {
    const slot = product.componentType!;
    let relevanceScore = 0;
    let matchedSpecSnippet = `${product.architecture} · ${product.processNode}`;

    if (queryTokens.length === 0) {
      // Default predictive suggestions ranked by baselineScore & value
      relevanceScore = product.baselineScore;
      if (product.keyHighlights[0]) {
        matchedSpecSnippet = product.keyHighlights.slice(0, 2).join(' · ');
      }
    } else {
      const nameLower = product.name.toLowerCase();
      const brandLower = product.brand.toLowerCase();
      const archLower = product.architecture.toLowerCase();
      const taglineLower = product.tagline.toLowerCase();
      const slotKws = SLOT_KEYWORDS[slot] || [];

      let allTokensMatched = true;

      for (const token of queryTokens) {
        let tokenScore = 0;
        if (nameLower.includes(token)) {
          tokenScore += nameLower.startsWith(token) ? 120 : 85;
        }
        if (brandLower.includes(token)) {
          tokenScore += 65;
        }
        if (slot.toLowerCase().includes(token) || slotKws.some((kw) => kw.includes(token))) {
          tokenScore += 55;
        }
        if (archLower.includes(token) || taglineLower.includes(token)) {
          tokenScore += 45;
        }

        // Check technical specifications & keyHighlights
        for (const spec of product.specs) {
          if (
            spec.label.toLowerCase().includes(token) ||
            spec.value.toLowerCase().includes(token)
          ) {
            tokenScore += 50;
            matchedSpecSnippet = `${spec.label}: ${spec.value}`;
            break;
          }
        }

        for (const hl of product.keyHighlights) {
          if (hl.toLowerCase().includes(token)) {
            tokenScore += 40;
            if (!matchedSpecSnippet.includes(':')) {
              matchedSpecSnippet = hl;
            }
          }
        }

        if (tokenScore === 0) {
          allTokensMatched = false;
          break;
        }
        relevanceScore += tokenScore;
      }

      if (!allTokensMatched) continue;
    }

    const best = getBestOffer(product);
    const installedId = getInstalledProductIdForSlot(currentBuild, slot);
    const installedProd = installedId ? byId.get(installedId) : undefined;
    const installedBestPrice = installedProd ? getBestOffer(installedProd).totalPrice : 0;

    const simulatedBuild = applyComponentToBuild(currentBuild, product);
    const simulatedAnalysis = analyzePcBuild(simulatedBuild, catalogue);
    const hasError = simulatedAnalysis.findings.some((f) => f.severity === 'error');
    const hasWarning = simulatedAnalysis.findings.some((f) => f.severity === 'warning');

    const compatibilityStatus: PredictiveSearchSuggestion['compatibilityStatus'] = hasError
      ? 'incompatible'
      : hasWarning
      ? 'warning'
      : 'compatible';

    results.push({
      product,
      slot,
      slotLabel: SLOT_LABELS[slot] || slot.toUpperCase(),
      matchedSpecSnippet,
      lowestPriceUsd: best.totalPrice,
      lowestRetailer: localizeRetailerName(best.retailer, region),
      localizedPriceFormatted: formatLocalAmount(
        convertUsdToRegion(best.totalPrice, region),
        region
      ),
      currentlyInstalledName: installedProd ? installedProd.name : null,
      priceDeltaUsd: best.totalPrice - installedBestPrice,
      wattageDelta: simulatedAnalysis.estimatedWatts - currentAnalysis.estimatedWatts,
      isAlreadyInstalled: installedId === product.id,
      compatibilityStatus,
      relevanceScore,
    });
  }

  return results
    .sort((a, b) => {
      if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
      return b.product.baselineScore - a.product.baselineScore;
    })
    .slice(0, limit);
}
