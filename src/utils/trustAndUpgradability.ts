import type { HardwareProduct } from '../types/hardware.ts';
import { resolveStoreBrand, type StoreBrandKey } from './storeBranding.ts';

export type TrustTier = 'platinum' | 'gold' | 'verified';

export interface RetailerTrustProfile {
  retailerName: string;
  storeKey: StoreBrandKey;
  trustIndex: number; // 0 - 100
  ratingOutOf5: number; // 1.0 - 5.0
  tier: TrustTier;
  tierLabel: string;
  authorizedDistributor: boolean;
  returnWindowDays: number;
  rmaTurnaroundLabel: string;
  priceMatchAvailable: boolean;
  summary: string;
}

export interface BrandTrustProfile {
  brandName: string;
  trustIndex: number; // 0 - 100
  ratingOutOf5: number; // 1.0 - 5.0
  tier: TrustTier;
  tierLabel: string;
  warrantyHonorPct: number; // e.g., 97%
  firmwareLongevityScore: number; // 0 - 100 (BIOS / driver support window)
  buildQualityScore: number; // 0 - 100
  standardWarrantyYears: number;
  rmaSupportSummary: string;
}

export type LaptopUpgradabilityGrade =
  | 'Modular Enthusiast'
  | 'Partial Upgrade (Storage)'
  | 'Sealed Unified SoC';

export interface LaptopUpgradabilityPillar {
  id: 'ram' | 'storage' | 'serviceability';
  label: string;
  score: number;
  maxScore: number;
  upgradable: boolean;
  statusText: string;
  detail: string;
}

export interface LaptopUpgradabilityReport {
  score: number; // 0 - 100
  scoreOutOf10: number; // 0.0 - 10.0
  grade: LaptopUpgradabilityGrade;
  shortLabel: string;
  tone: 'emerald' | 'amber' | 'rose';
  ramUpgradable: boolean;
  storageUpgradable: boolean;
  openM2Slots: number;
  modularBatteryAndWifi: boolean;
  pillars: LaptopUpgradabilityPillar[];
  verdictSummary: string;
}

interface RawRetailerSeed {
  trustIndex: number;
  ratingOutOf5: number;
  tier: TrustTier;
  authorizedDistributor: boolean;
  returnWindowDays: number;
  rmaTurnaroundLabel: string;
  priceMatchAvailable: boolean;
  summary: string;
}

const RETAILER_TRUST_BY_STORE_KEY: Record<StoreBrandKey, RawRetailerSeed> = {
  'micro-center': {
    trustIndex: 97,
    ratingOutOf5: 4.9,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: 'Same-day in-store / 2-3d mail',
    priceMatchAvailable: true,
    summary: 'Authorized Tier-1 silicon partner with instant counter diagnostics and zero-hassle exchanges.',
  },
  'bh-photo': {
    trustIndex: 96,
    ratingOutOf5: 4.9,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '2-4 business days',
    priceMatchAvailable: true,
    summary: 'Authorized pro-workstation dealer with anti-static serialized fulfillment and rapid DOA swap.',
  },
  'wootware': {
    trustIndex: 96,
    ratingOutOf5: 4.9,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '2-4 business days',
    priceMatchAvailable: true,
    summary: 'Premier enthusiast distributor in ZA with transparent bench-tested RMA diagnostics.',
  },
  'scan-uk': {
    trustIndex: 95,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '2-4 business days',
    priceMatchAvailable: true,
    summary: 'UK authorized partner offering 48-hour replacement protection and serialized GPU stock.',
  },
  'pccasegear': {
    trustIndex: 95,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '3-5 business days',
    priceMatchAvailable: false,
    summary: 'Trusted Australian enthusiast specialist with ACL-backed local warranty fulfillment.',
  },
  'steam-direct': {
    trustIndex: 95,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 14,
    rmaTurnaroundLabel: '3-5 business days',
    priceMatchAvailable: false,
    summary: 'Direct first-party hardware fulfillment with official spare parts & repair guide backing.',
  },
  'scorptec': {
    trustIndex: 94,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '3-5 business days',
    priceMatchAvailable: true,
    summary: 'Authorized AU system integrator & parts retailer with in-house RMA test benches.',
  },
  'mindfactory': {
    trustIndex: 94,
    ratingOutOf5: 4.7,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 14,
    rmaTurnaroundLabel: '3-5 business days',
    priceMatchAvailable: false,
    summary: 'High-volume German silicon distributor publishing transparent public RMA failure rates.',
  },
  'overclockers-uk': {
    trustIndex: 93,
    ratingOutOf5: 4.7,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '3-5 business days',
    priceMatchAvailable: false,
    summary: 'Enthusiast UK hardware house with binned silicon testing and direct vendor RMA handling.',
  },
  'dreamware': {
    trustIndex: 93,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    authorizedDistributor: true,
    returnWindowDays: 14,
    rmaTurnaroundLabel: '3-5 business days',
    priceMatchAvailable: true,
    summary: 'Highly rated South African PC specialist known for proactive courier RMA updates.',
  },
  'best-buy': {
    trustIndex: 92,
    ratingOutOf5: 4.7,
    tier: 'gold',
    authorizedDistributor: true,
    returnWindowDays: 15,
    rmaTurnaroundLabel: 'Same-day local / 3-5d ship',
    priceMatchAvailable: true,
    summary: 'Authorized Founders Edition & OEM retail partner with nationwide curb/counter returns.',
  },
  'progenix': {
    trustIndex: 92,
    ratingOutOf5: 4.7,
    tier: 'gold',
    authorizedDistributor: true,
    returnWindowDays: 14,
    rmaTurnaroundLabel: '3-6 business days',
    priceMatchAvailable: true,
    summary: 'Authorized enthusiast component supplier with verified distributor warranty backing.',
  },
  'alternate': {
    trustIndex: 92,
    ratingOutOf5: 4.6,
    tier: 'gold',
    authorizedDistributor: true,
    returnWindowDays: 14,
    rmaTurnaroundLabel: '4-6 business days',
    priceMatchAvailable: false,
    summary: 'Established pan-European distributor with sturdy GPU packaging and EU statutory warranty.',
  },
  'amazon': {
    trustIndex: 89,
    ratingOutOf5: 4.5,
    tier: 'gold',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '2-5 business days',
    priceMatchAvailable: false,
    summary: 'Fast drop-off returns; verify "Ships from and sold by Amazon" on high-value GPUs/CPUs.',
  },
  'takealot': {
    trustIndex: 88,
    ratingOutOf5: 4.5,
    tier: 'gold',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '4-7 business days',
    priceMatchAvailable: false,
    summary: 'Convenient 30-day locker & courier returns; check first-party vs marketplace seller badge.',
  },
  'currys': {
    trustIndex: 87,
    ratingOutOf5: 4.4,
    tier: 'gold',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '5-8 business days',
    priceMatchAvailable: true,
    summary: 'Nationwide UK retail chain with price-promise match and in-store drop-off.',
  },
  'newegg': {
    trustIndex: 85,
    ratingOutOf5: 4.3,
    tier: 'verified',
    authorizedDistributor: true,
    returnWindowDays: 30,
    rmaTurnaroundLabel: '5-8 business days',
    priceMatchAvailable: true,
    summary: 'Deep DDR5/motherboard inventory with 30-day hassle-free returns on direct-sold SKUs.',
  },
  'evetech': {
    trustIndex: 84,
    ratingOutOf5: 4.2,
    tier: 'verified',
    authorizedDistributor: true,
    returnWindowDays: 7,
    rmaTurnaroundLabel: '5-10 business days',
    priceMatchAvailable: false,
    summary: 'Competitive component pricing; bench inspection required on opened-box RMA claims.',
  },
  'incredible': {
    trustIndex: 83,
    ratingOutOf5: 4.2,
    tier: 'verified',
    authorizedDistributor: true,
    returnWindowDays: 14,
    rmaTurnaroundLabel: '7-10 business days',
    priceMatchAvailable: false,
    summary: 'Authorized national electronics chain with physical mall service counters.',
  },
  'custom': {
    trustIndex: 91,
    ratingOutOf5: 4.6,
    tier: 'gold',
    authorizedDistributor: true,
    returnWindowDays: 14,
    rmaTurnaroundLabel: '3-6 business days',
    priceMatchAvailable: false,
    summary: 'Verified direct vendor / authorized partner channel with full factory serial coverage.',
  },
};

const TIER_LABELS: Record<TrustTier, string> = {
  platinum: 'Platinum Authorized',
  gold: 'Gold Verified',
  verified: 'Verified Partner',
};

export function getRetailerTrustProfile(retailerName: string): RetailerTrustProfile {
  const trimmed = retailerName.trim();
  const lower = trimmed.toLowerCase();
  const brandMeta = resolveStoreBrand(trimmed);

  // Direct OEM storefronts (Apple Direct, ASUS Direct, NVIDIA Store, Samsung Direct, PlayStation Direct)
  if (
    (brandMeta.key === 'custom' || (brandMeta.key as string) === 'generic') &&
    (lower.includes('direct') || lower.includes('nvidia') || lower.includes('apple'))
  ) {
    return {
      retailerName: trimmed,
      storeKey: brandMeta.key,
      trustIndex: 94,
      ratingOutOf5: 4.8,
      tier: 'platinum',
      tierLabel: TIER_LABELS.platinum,
      authorizedDistributor: true,
      returnWindowDays: 14,
      rmaTurnaroundLabel: '3-5 business days',
      priceMatchAvailable: false,
      summary: 'Official first-party manufacturer store with direct factory-sealed serial provenance.',
    };
  }

  const seed = RETAILER_TRUST_BY_STORE_KEY[brandMeta.key] ?? RETAILER_TRUST_BY_STORE_KEY.custom;

  return {
    retailerName: trimmed,
    storeKey: brandMeta.key,
    trustIndex: seed.trustIndex,
    ratingOutOf5: seed.ratingOutOf5,
    tier: seed.tier,
    tierLabel: TIER_LABELS[seed.tier],
    authorizedDistributor: seed.authorizedDistributor,
    returnWindowDays: seed.returnWindowDays,
    rmaTurnaroundLabel: seed.rmaTurnaroundLabel,
    priceMatchAvailable: seed.priceMatchAvailable,
    summary: seed.summary,
  };
}

interface RawBrandSeed {
  trustIndex: number;
  ratingOutOf5: number;
  tier: TrustTier;
  warrantyHonorPct: number;
  firmwareLongevityScore: number;
  buildQualityScore: number;
  standardWarrantyYears: number;
  rmaSupportSummary: string;
}

const BRAND_TRUST_MAP: Record<string, RawBrandSeed> = {
  fractal: {
    trustIndex: 96,
    ratingOutOf5: 4.9,
    tier: 'platinum',
    warrantyHonorPct: 98,
    firmwareLongevityScore: 94,
    buildQualityScore: 97,
    standardWarrantyYears: 2,
    rmaSupportSummary: 'Industry-leading spare panel & I/O replacement dispatch with minimal paperwork.',
  },
  corsair: {
    trustIndex: 95,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    warrantyHonorPct: 97,
    firmwareLongevityScore: 93,
    buildQualityScore: 95,
    standardWarrantyYears: 10,
    rmaSupportSummary: '10-year ATX 3.1 PSU coverage with advance cross-ship RMA availability.',
  },
  'g.skill': {
    trustIndex: 95,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    warrantyHonorPct: 98,
    firmwareLongevityScore: 95,
    buildQualityScore: 96,
    standardWarrantyYears: 10,
    rmaSupportSummary: 'Limited lifetime DRAM warranty with strict Hynix A-die XMP/EXPO QVL binning.',
  },
  framework: {
    trustIndex: 95,
    ratingOutOf5: 4.9,
    tier: 'platinum',
    warrantyHonorPct: 97,
    firmwareLongevityScore: 96,
    buildQualityScore: 94,
    standardWarrantyYears: 2,
    rmaSupportSummary: 'Open schematics, QR-linked part replacements, and multi-generation mainboard upgrades.',
  },
  amd: {
    trustIndex: 94,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    warrantyHonorPct: 96,
    firmwareLongevityScore: 97,
    buildQualityScore: 95,
    standardWarrantyYears: 3,
    rmaSupportSummary: 'Multi-generation AM5 socket longevity, frequent AGESA updates, and reliable boxed CPU RMA.',
  },
  valve: {
    trustIndex: 94,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    warrantyHonorPct: 96,
    firmwareLongevityScore: 98,
    buildQualityScore: 93,
    standardWarrantyYears: 1,
    rmaSupportSummary: 'Official iFixit spare-part pipeline and continuous SteamOS kernel/driver updates.',
  },
  apple: {
    trustIndex: 93,
    ratingOutOf5: 4.8,
    tier: 'platinum',
    warrantyHonorPct: 97,
    firmwareLongevityScore: 98,
    buildQualityScore: 99,
    standardWarrantyYears: 1,
    rmaSupportSummary: 'Top-tier CNC build consistency, 7+ years of OS support, and walk-in Apple Store service.',
  },
  nvidia: {
    trustIndex: 92,
    ratingOutOf5: 4.7,
    tier: 'platinum',
    warrantyHonorPct: 95,
    firmwareLongevityScore: 97,
    buildQualityScore: 96,
    standardWarrantyYears: 3,
    rmaSupportSummary: 'Day-0 Game Ready & CUDA driver cadence with sturdy Founders Edition 3-year coverage.',
  },
  sony: {
    trustIndex: 91,
    ratingOutOf5: 4.6,
    tier: 'gold',
    warrantyHonorPct: 94,
    firmwareLongevityScore: 95,
    buildQualityScore: 93,
    standardWarrantyYears: 1,
    rmaSupportSummary: 'Consistent console reliability, tool-free M.2 bay support, and long lifecycle firmware.',
  },
  samsung: {
    trustIndex: 90,
    ratingOutOf5: 4.6,
    tier: 'gold',
    warrantyHonorPct: 92,
    firmwareLongevityScore: 95,
    buildQualityScore: 95,
    standardWarrantyYears: 1,
    rmaSupportSummary: '7-year Android OS commitment and flagship OLED/titanium assembly tolerances.',
  },
  msi: {
    trustIndex: 89,
    ratingOutOf5: 4.5,
    tier: 'gold',
    warrantyHonorPct: 91,
    firmwareLongevityScore: 92,
    buildQualityScore: 91,
    standardWarrantyYears: 3,
    rmaSupportSummary: 'Rapid AGESA/microcode BIOS rollouts and serial-based 3-year motherboard/GPU service.',
  },
  asus: {
    trustIndex: 88,
    ratingOutOf5: 4.4,
    tier: 'gold',
    warrantyHonorPct: 89,
    firmwareLongevityScore: 93,
    buildQualityScore: 94,
    standardWarrantyYears: 3,
    rmaSupportSummary: 'Elite ROG/TUF VRM & thermal engineering; revamped executive RMA audit guarantees.',
  },
  intel: {
    trustIndex: 86,
    ratingOutOf5: 4.3,
    tier: 'gold',
    warrantyHonorPct: 92,
    firmwareLongevityScore: 88,
    buildQualityScore: 90,
    standardWarrantyYears: 3,
    rmaSupportSummary: 'Strong enterprise Linux/Windows driver stability and 3-year boxed processor replacement.',
  },
};

const BRAND_TIER_LABELS: Record<TrustTier, string> = {
  platinum: 'Tier-1 Trusted OEM',
  gold: 'Verified Global OEM',
  verified: 'Indexed Hardware Brand',
};

export function getBrandTrustProfile(brandName: string): BrandTrustProfile {
  const trimmed = brandName.trim();
  const key = trimmed.toLowerCase();
  const seed = BRAND_TRUST_MAP[key] ?? {
    trustIndex: 87,
    ratingOutOf5: 4.4,
    tier: 'verified' as TrustTier,
    warrantyHonorPct: 90,
    firmwareLongevityScore: 88,
    buildQualityScore: 89,
    standardWarrantyYears: 2,
    rmaSupportSummary: 'Standard manufacturer limited hardware warranty and firmware support.',
  };

  return {
    brandName: trimmed,
    trustIndex: seed.trustIndex,
    ratingOutOf5: seed.ratingOutOf5,
    tier: seed.tier,
    tierLabel: BRAND_TIER_LABELS[seed.tier],
    warrantyHonorPct: seed.warrantyHonorPct,
    firmwareLongevityScore: seed.firmwareLongevityScore,
    buildQualityScore: seed.buildQualityScore,
    standardWarrantyYears: seed.standardWarrantyYears,
    rmaSupportSummary: seed.rmaSupportSummary,
  };
}

function getSpecText(product: HardwareProduct, labels: string[]): string {
  for (const label of labels) {
    const found = product.specs.find(
      (s) => s.label.toLowerCase() === label.toLowerCase()
    );
    if (found) return found.value;
  }
  return '';
}

export function evaluateLaptopUpgradability(
  product: HardwareProduct
): LaptopUpgradabilityReport | null {
  if (product.category !== 'laptop') {
    return null;
  }

  const memText = getSpecText(product, ['Memory', 'Unified Memory', 'RAM']);
  const memLower = `${memText} ${product.compatibility.memoryType ?? ''} ${product.keyHighlights.join(' ')}`.toLowerCase();

  const storageText = getSpecText(product, ['Storage', 'SSD']);
  const storageLower = `${storageText} ${product.keyHighlights.join(' ')}`.toLowerCase();

  const chassisText = getSpecText(product, ['Chassis', 'Battery & Power', 'Ports']);
  const chassisLower = `${chassisText} ${product.brand} ${product.keyHighlights.join(' ')}`.toLowerCase();

  // 1. RAM Pillar (Max 38 pts)
  let ramScore = 12;
  let ramUpgradable = false;
  let ramStatusText = 'Soldered Memory';
  let ramDetail = memText || 'Factory-configured memory modules.';

  if (
    memLower.includes('so-dimm') ||
    memLower.includes('sodimm') ||
    memLower.includes('camm2') ||
    memLower.includes('lpcamm') ||
    memLower.includes('socketed') ||
    memLower.includes('user-upgradable')
  ) {
    ramScore = 36;
    ramUpgradable = true;
    ramStatusText = 'Socketed SO-DIMM / CAMM2';
    ramDetail = memText || 'User-replaceable memory slots supporting post-purchase capacity upgrades.';
  } else if (memLower.includes('unified')) {
    ramScore = 6;
    ramUpgradable = false;
    ramStatusText = 'Sealed Unified SoC';
    ramDetail = 'On-package unified memory delivers ultra-high bandwidth but cannot be upgraded post-purchase.';
  } else if (memLower.includes('soldered') || memLower.includes('lpddr')) {
    ramScore = 10;
    ramUpgradable = false;
    ramStatusText = 'Soldered LPDDR5X';
    ramDetail = 'Low-profile soldered LPDDR5X modules; select your target 32GB/64GB tier at purchase.';
  }

  // 2. Storage Pillar (Max 36 pts)
  let storageScore = 24;
  let storageUpgradable = true;
  let openM2Slots = 0;
  let storageStatusText = 'Single M.2 NVMe';
  let storageDetail = storageText || 'Standard M.2 NVMe storage slot.';

  if (
    storageLower.includes('dual m.2') ||
    storageLower.includes('open m.2') ||
    storageLower.includes('2x m.2') ||
    storageLower.includes('expansion slots')
  ) {
    storageScore = 34;
    storageUpgradable = true;
    openM2Slots = storageLower.includes('dual m.2') ? 2 : 1;
    storageStatusText = 'Dual M.2 NVMe Expandable';
    storageDetail =
      storageText || 'Includes spare M.2 2280 NVMe slot for tool-simple multi-terabyte expansion.';
  } else if (
    memLower.includes('unified') &&
    !storageLower.includes('m.2') &&
    !storageLower.includes('replaceable')
  ) {
    storageScore = 8;
    storageUpgradable = false;
    openM2Slots = 0;
    storageStatusText = 'Soldered Raw NAND';
    storageDetail =
      'Controller-paired soldered NAND flash; rely on Thunderbolt 5 NVMe enclosures for expansion.';
  } else {
    storageScore = 26;
    storageUpgradable = true;
    openM2Slots = 0;
    storageStatusText = 'Socketed M.2 NVMe';
    storageDetail = storageText || 'Primary M.2 2280 NVMe SSD can be swapped after cloning.';
  }

  // 3. Serviceability, Battery & Modularity Pillar (Max 26 pts)
  let serviceScore = 20;
  let modularBatteryAndWifi = true;
  let serviceStatusText = 'Standard Screw-In Access';
  let serviceDetail = 'Bottom panel unscrews for fan maintenance, battery replacement, and Wi-Fi inspection.';

  if (
    chassisLower.includes('modular') ||
    chassisLower.includes('captive torx') ||
    chassisLower.includes('swappable')
  ) {
    serviceScore = 25;
    modularBatteryAndWifi = true;
    serviceStatusText = 'Modular Bay & Captive Torx';
    serviceDetail =
      'Captive Torx T5 fasteners, QR-coded spare parts, screw-in battery, and swappable I/O + GPU bay.';
  } else if (chassisLower.includes('apple') || memLower.includes('unified')) {
    serviceScore = 14;
    modularBatteryAndWifi = false;
    serviceStatusText = 'Pentalobe & Adhesive Cells';
    serviceDetail =
      'Precision unibody uses Pentalobe fasteners, soldered wireless, and pull-tab adhesive battery cells.';
  } else {
    serviceScore = 24;
    modularBatteryAndWifi = true;
    serviceStatusText = 'Torx Panel & Screw-In Battery';
    serviceDetail =
      'Standard Torx bottom plate grants direct access to dual M.2 bays, tri-fan heatpipes, and 90Wh screw-in battery.';
  }

  const totalScore = Math.max(0, Math.min(100, ramScore + storageScore + serviceScore));
  const scoreOutOf10 = Number((totalScore / 10).toFixed(1));

  let grade: LaptopUpgradabilityGrade = 'Partial Upgrade (Storage)';
  let shortLabel = 'Dual M.2 Expandable';
  let tone: 'emerald' | 'amber' | 'rose' = 'amber';
  let verdictSummary =
    'Storage and battery are user-serviceable with an open M.2 slot, while system RAM is soldered at the factory.';

  if (totalScore >= 80) {
    grade = 'Modular Enthusiast';
    shortLabel = 'RAM + Dual M.2 + Modular';
    tone = 'emerald';
    verdictSummary =
      'Class-leading laptop upgradability: socketed DDR5 RAM, dual M.2 NVMe bays, and modular chassis/GPU access.';
  } else if (totalScore < 45) {
    grade = 'Sealed Unified SoC';
    shortLabel = 'Non-Upgradable RAM/SSD';
    tone = 'rose';
    verdictSummary =
      'Unified memory and soldered NAND maximize efficiency and bandwidth, but capacity cannot be upgraded later.';
  }

  return {
    score: totalScore,
    scoreOutOf10,
    grade,
    shortLabel,
    tone,
    ramUpgradable,
    storageUpgradable,
    openM2Slots,
    modularBatteryAndWifi,
    pillars: [
      {
        id: 'ram',
        label: 'Memory (RAM) Upgradability',
        score: ramScore,
        maxScore: 38,
        upgradable: ramUpgradable,
        statusText: ramStatusText,
        detail: ramDetail,
      },
      {
        id: 'storage',
        label: 'NVMe SSD Expansion',
        score: storageScore,
        maxScore: 36,
        upgradable: storageUpgradable,
        statusText: storageStatusText,
        detail: storageDetail,
      },
      {
        id: 'serviceability',
        label: 'Chassis, Battery & Fan Access',
        score: serviceScore,
        maxScore: 26,
        upgradable: modularBatteryAndWifi,
        statusText: serviceStatusText,
        detail: serviceDetail,
      },
    ],
    verdictSummary,
  };
}

export function getTrustBadgeToneClass(trustIndex: number): string {
  if (trustIndex >= 93) {
    return 'text-emerald-700 dark:text-emerald-400';
  }
  if (trustIndex >= 87) {
    return 'text-blue-700 dark:text-blue-400';
  }
  return 'text-amber-700 dark:text-amber-400';
}
