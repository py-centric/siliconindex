import type {
  HardwareProduct,
  HardwareWarrantyRecord,
  RegionCode,
  WarrantyStatus,
} from '../types/hardware.ts';
import { getRegionConfig } from './regions.ts';

export const EXPIRING_SOON_THRESHOLD_DAYS = 60;
export const URGENT_EXPIRY_ALERT_DAYS = 30;

export interface StoreWarrantyOption {
  id: string;
  name: string;
  extraMonths: number;
  coverageSummary: string;
}

export interface EvaluatedWarranty {
  record: HardwareWarrantyRecord;
  expirationDate: string; // YYYY-MM-DD
  totalDays: number;
  daysRemaining: number; // negative if expired
  percentElapsed: number; // 0..100
  percentRemaining: number; // 0..100
  status: WarrantyStatus;
  statusLabel: string;
  remainingLabel: string;
}

export interface WarrantySummary {
  total: number;
  active: number;
  expiringSoon: number;
  expired: number;
  nextExpiring: EvaluatedWarranty | null;
}

export interface WarrantyValidationInput {
  hardwareName: string;
  purchaseDate: string;
  warrantyMonths: number;
  retailer: string;
}

export const WARRANTY_TERM_OPTIONS = [
  { months: 6, label: '6 Months' },
  { months: 12, label: '1 Year (12 mos)' },
  { months: 24, label: '2 Years (24 mos)' },
  { months: 36, label: '3 Years (36 mos)' },
  { months: 60, label: '5 Years (60 mos)' },
  { months: 120, label: '10 Years (120 mos)' },
];

export const MANUFACTURER_STANDARD_PLAN: StoreWarrantyOption = {
  id: 'manufacturer-standard',
  name: 'Manufacturer Standard Warranty',
  extraMonths: 0,
  coverageSummary: 'Standard OEM limited hardware defect coverage with no store add-on.',
};

const CUSTOM_STORE_FALLBACK_PLANS: StoreWarrantyOption[] = [
  {
    id: 'store-custom-1yr',
    name: 'Store 1-Year Extended Warranty',
    extraMonths: 12,
    coverageSummary: 'Adds 12 months of retailer replacement or repair cover after OEM expiry.',
  },
  {
    id: 'store-custom-2yr',
    name: 'Store 2-Year Protection Plan',
    extraMonths: 24,
    coverageSummary: 'Adds 24 months of extended store hardware protection & swap support.',
  },
];

export const STORE_WARRANTY_CATALOG: Record<string, StoreWarrantyOption[]> = {
  'Micro Center': [
    {
      id: 'mc-2yr-accidental',
      name: 'Micro Center 2-Year Accidental Replacement',
      extraMonths: 24,
      coverageSummary: 'In-store gift card replacement covering drops, spills, and electrical surges.',
    },
    {
      id: 'mc-3yr-protection',
      name: 'Micro Center 3-Year Hardware Protection',
      extraMonths: 36,
      coverageSummary: 'Extended in-store diagnostic and same-day component swap coverage.',
    },
  ],
  'Best Buy': [
    {
      id: 'bb-geek-squad-2yr',
      name: 'Geek Squad 2-Year Protection',
      extraMonths: 24,
      coverageSummary: 'Geek Squad hardware repair, battery replacement, and power surge coverage.',
    },
    {
      id: 'bb-total-care',
      name: 'My Best Buy Total Protection',
      extraMonths: 24,
      coverageSummary: 'Membership protection plan with priority in-store replacement and support.',
    },
  ],
  Amazon: [
    {
      id: 'amz-asurion-3yr',
      name: 'Asurion 3-Year Electronics Protection',
      extraMonths: 36,
      coverageSummary: 'No-deductible mechanical and electrical failure coverage with prepaid shipping.',
    },
    {
      id: 'amz-asurion-4yr',
      name: 'Asurion 4-Year PC Component Plan',
      extraMonths: 48,
      coverageSummary: 'Extended 4-year parts and labor replacement for high-TDP PC components.',
    },
  ],
  Newegg: [
    {
      id: 'ne-allstate-3yr',
      name: 'Allstate 3-Year Hardware Protection',
      extraMonths: 36,
      coverageSummary: 'Covers post-OEM mechanical and electrical failures with fast online claim payout.',
    },
  ],
  'B&H Photo': [
    {
      id: 'bh-allstate-2yr',
      name: 'Allstate 2-Year Drops & Spills Plan',
      extraMonths: 24,
      coverageSummary: 'Accidental damage protection plus extended malfunction coverage.',
    },
  ],
  Wootware: [
    {
      id: 'za-wootware-1yr-rma',
      name: 'Wootware Priority Local RMA (+1 Year)',
      extraMonths: 12,
      coverageSummary: 'Priority Cape Town bench diagnostics and 12-month extended local swap handling.',
    },
    {
      id: 'za-wootware-2yr-swap',
      name: 'Wootware 2-Year Extended Swap Care',
      extraMonths: 24,
      coverageSummary: 'Extended 2-year South African supplier warranty handling & express courier RMA.',
    },
  ],
  Evetech: [
    {
      id: 'za-evetech-2yr-collect',
      name: 'Evetech 2-Year Collect & Repair Plan',
      extraMonths: 24,
      coverageSummary: 'Door-to-door South Africa courier collection and extended hardware repair cover.',
    },
  ],
  Takealot: [
    {
      id: 'za-takealot-1yr-care',
      name: 'Takealot 1-Year Extended Electronics Care',
      extraMonths: 12,
      coverageSummary: 'Extended 12-month store replacement or account credit after OEM expiry.',
    },
  ],
  'Dreamware Tech': [
    {
      id: 'za-dreamware-2yr',
      name: 'Dreamware Tech 2-Year Enthusiast Care',
      extraMonths: 24,
      coverageSummary: 'Extended local component testing and direct distributor RMA escalation.',
    },
  ],
  Progenix: [
    {
      id: 'za-progenix-2yr',
      name: 'Progenix 2-Year Bench Replacement Plan',
      extraMonths: 24,
      coverageSummary: 'Extended local bench validation and hardware swap coverage in South Africa.',
    },
  ],
  'Incredible Connection': [
    {
      id: 'za-incredible-2yr',
      name: 'Incredible Care 2-Year Extended Warranty',
      extraMonths: 24,
      coverageSummary: 'Nationwide South Africa in-store repair or replacement coverage.',
    },
  ],
  'Scan UK': [
    {
      id: 'gb-scan-2yr-protect',
      name: 'ScanProtect 2-Year Care',
      extraMonths: 24,
      coverageSummary: 'Extended UK RMA handling with accidental installation cover.',
    },
  ],
  'Overclockers UK': [
    {
      id: 'gb-ocuk-2yr-care',
      name: 'Overclockers UK 2-Year Extended RMA',
      extraMonths: 24,
      coverageSummary: 'Priority UK enthusiast bench testing and fast hardware replacement.',
    },
  ],
  Currys: [
    {
      id: 'gb-currys-3yr-care',
      name: 'Currys Care & Repair 3-Year Plan',
      extraMonths: 36,
      coverageSummary: '7-day UK repair promise with accidental damage protection.',
    },
  ],
  'Amazon UK': [
    {
      id: 'gb-amz-protect-3yr',
      name: 'Amazon Protect 3-Year Breakdown Cover',
      extraMonths: 36,
      coverageSummary: 'Extended UK electrical and mechanical breakdown replacement.',
    },
  ],
  Mindfactory: [
    {
      id: 'eu-mf-service-gold',
      name: 'Mindfactory Service Level Gold (+2 Years)',
      extraMonths: 24,
      coverageSummary: 'Priority direct swap processing in Germany and extended defect cover.',
    },
  ],
  Alternate: [
    {
      id: 'eu-alt-2yr-garantie',
      name: 'Alternate 2-Year Extended Garantie',
      extraMonths: 24,
      coverageSummary: 'Adds 24 months of EU store repair or replacement coverage.',
    },
  ],
  PCCaseGear: [
    {
      id: 'au-pccg-2yr-care',
      name: 'PCCaseGear 2-Year Express RMA Care',
      extraMonths: 24,
      coverageSummary: 'Priority Melbourne RMA assessment and extended replacement coverage.',
    },
  ],
  Scorptec: [
    {
      id: 'au-scorptec-2yr-swap',
      name: 'Scorptec 2-Year Hardware Protection',
      extraMonths: 24,
      coverageSummary: 'Extended Australian store replacement and priority bench testing.',
    },
  ],
  'Steam Direct': [
    {
      id: 'direct-extended-2yr',
      name: 'Direct Extended Hardware Care (+2 Years)',
      extraMonths: 24,
      coverageSummary: 'Extended direct-from-manufacturer repair and express advance replacement.',
    },
  ],
};

export function getStoresForRegion(region: RegionCode = 'US'): string[] {
  const cfg = getRegionConfig(region);
  const regionalStores = Object.values(cfg.retailerMap).map((m) => m.name);
  const extras = region === 'ZA' ? ['Incredible Connection'] : [];
  const crossRegion = [
    'Micro Center',
    'Best Buy',
    'Amazon',
    'Newegg',
    'B&H Photo',
    'Wootware',
    'Evetech',
    'Takealot',
    'Incredible Connection',
    'Steam Direct',
  ];

  const ordered: string[] = [];
  for (const store of [...regionalStores, ...extras, ...crossRegion]) {
    if (!ordered.includes(store)) {
      ordered.push(store);
    }
  }
  return ordered;
}

export function getStoreWarrantyOptions(storeName: string): StoreWarrantyOption[] {
  const trimmed = storeName.trim();
  const specific = STORE_WARRANTY_CATALOG[trimmed];
  if (specific && specific.length > 0) {
    return [MANUFACTURER_STANDARD_PLAN, ...specific];
  }
  return [MANUFACTURER_STANDARD_PLAN, ...CUSTOM_STORE_FALLBACK_PLANS];
}

export function calculateTotalWarrantyMonths(
  baseMonths: number,
  storeExtensionMonths = 0
): number {
  return Math.max(1, Math.round(baseMonths) + Math.max(0, Math.round(storeExtensionMonths)));
}

export const DEFAULT_WARRANTIES: HardwareWarrantyRecord[] = [
  {
    id: 'war-seed-rtx5090',
    productId: 'gpu-rtx-5090-fe',
    hardwareName: 'NVIDIA GeForce RTX 5090 Founders Edition',
    categoryLabel: 'GPU',
    retailer: 'Best Buy',
    purchaseDate: '2025-03-14',
    warrantyMonths: 36,
    storePlanId: 'manufacturer-standard',
    storePlanName: 'Manufacturer Standard Warranty',
    storeExtensionMonths: 0,
    serialNumber: 'NV-5090FE-44912A',
    receiptNote: 'Founder Edition 3-year limited hardware warranty; invoice saved in email.',
    createdAt: '2025-03-14T16:20:00Z',
  },
  {
    id: 'war-seed-zephyrus',
    productId: 'laptop-rog-zephyrus-g16-2026',
    hardwareName: 'ASUS ROG Zephyrus G16 (RTX 5080)',
    categoryLabel: 'Laptop',
    retailer: 'Micro Center',
    purchaseDate: '2025-12-22',
    warrantyMonths: 12,
    storePlanId: 'manufacturer-standard',
    storePlanName: 'Manufacturer Standard Warranty',
    storeExtensionMonths: 0,
    serialNumber: 'AS-ZG16-90821B',
    receiptNote: 'Standard 1-year ASUS international warranty; renew before RMA window closes.',
    createdAt: '2025-12-22T11:05:00Z',
  },
  {
    id: 'war-seed-steamdeck',
    productId: 'console-steam-deck-oled-1tb',
    hardwareName: 'Valve Steam Deck OLED (1TB Limited)',
    categoryLabel: 'Console',
    retailer: 'Steam Direct',
    purchaseDate: '2024-11-18',
    warrantyMonths: 12,
    storePlanId: 'manufacturer-standard',
    storePlanName: 'Manufacturer Standard Warranty',
    storeExtensionMonths: 0,
    serialNumber: 'VL-SDOLED-77201C',
    receiptNote: 'Original 1-year Valve hardware warranty period.',
    createdAt: '2024-11-18T19:40:00Z',
  },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateUtc(isoDate: string): Date | null {
  if (!ISO_DATE_RE.test(isoDate)) return null;
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

function formatUtcDateIso(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRecommendedWarrantyMonths(product?: HardwareProduct): number {
  if (!product) return 24;
  if (product.category === 'component') {
    switch (product.componentType) {
      case 'psu':
        return 120;
      case 'ram':
        return 60;
      case 'cpu':
      case 'gpu':
      case 'motherboard':
      case 'storage':
        return 36;
      case 'case':
        return 24;
      default:
        return 24;
    }
  }
  return 12;
}

export function getProductCategoryBadgeLabel(product: HardwareProduct): string {
  if (product.category === 'component' && product.componentType) {
    return product.componentType.toUpperCase();
  }
  return product.category.charAt(0).toUpperCase() + product.category.slice(1);
}

/**
 * Adds a whole number of calendar months in UTC, clamping the day of month
 * cleanly (e.g., Jan 31 + 1 month -> Feb 28/29 instead of overflowing to March).
 */
export function computeWarrantyExpirationDate(
  purchaseDateIso: string,
  warrantyMonths: number
): string {
  const start = parseIsoDateUtc(purchaseDateIso);
  if (!start) return purchaseDateIso;

  const safeMonths = Math.max(1, Math.round(warrantyMonths));
  const startYear = start.getUTCFullYear();
  const startMonth = start.getUTCMonth();
  const startDay = start.getUTCDate();

  const totalMonths = startMonth + safeMonths;
  const targetYear = startYear + Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;

  // Last day of targetMonth in targetYear
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, lastDayOfTargetMonth);

  return formatUtcDateIso(new Date(Date.UTC(targetYear, targetMonth, clampedDay)));
}

export function formatDurationDays(days: number): string {
  const absDays = Math.abs(Math.round(days));
  if (absDays === 0) return 'Today';
  if (absDays < 60) {
    return `${absDays} ${absDays === 1 ? 'day' : 'days'}`;
  }
  const years = Math.floor(absDays / 365);
  const remAfterYears = absDays % 365;
  const months = Math.floor(remAfterYears / 30);

  if (years > 0 && months > 0) {
    return `${years} ${years === 1 ? 'yr' : 'yrs'}, ${months} ${months === 1 ? 'mo' : 'mos'}`;
  }
  if (years > 0) {
    return `${years} ${years === 1 ? 'yr' : 'yrs'}`;
  }
  return `${months} ${months === 1 ? 'mo' : 'mos'}`;
}

export function evaluateWarrantyRecord(
  record: HardwareWarrantyRecord,
  referenceDateIso: string = getTodayIsoDate()
): EvaluatedWarranty {
  const start = parseIsoDateUtc(record.purchaseDate) ?? new Date();
  const expirationDate = computeWarrantyExpirationDate(record.purchaseDate, record.warrantyMonths);
  const end = parseIsoDateUtc(expirationDate) ?? start;
  const ref = parseIsoDateUtc(referenceDateIso) ?? new Date();

  const msPerDay = 86_400_000;
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / msPerDay));
  const daysRemaining = Math.round((end.getTime() - ref.getTime()) / msPerDay);
  const elapsedDays = Math.max(0, Math.min(totalDays, totalDays - daysRemaining));

  const percentElapsed = Math.max(0, Math.min(100, Math.round((elapsedDays / totalDays) * 100)));
  const percentRemaining = Math.max(0, 100 - percentElapsed);

  let status: WarrantyStatus;
  let statusLabel: string;
  let remainingLabel: string;

  if (daysRemaining < 0) {
    status = 'expired';
    statusLabel = 'Expired';
    remainingLabel = `Expired ${formatDurationDays(daysRemaining)} ago`;
  } else if (daysRemaining === 0) {
    status = 'expiring_soon';
    statusLabel = 'Expiring Today';
    remainingLabel = 'Expires today';
  } else if (daysRemaining <= EXPIRING_SOON_THRESHOLD_DAYS) {
    status = 'expiring_soon';
    statusLabel = 'Expiring Soon';
    remainingLabel = `${formatDurationDays(daysRemaining)} left`;
  } else {
    status = 'active';
    statusLabel = 'Active Coverage';
    remainingLabel = `${formatDurationDays(daysRemaining)} left`;
  }

  return {
    record,
    expirationDate,
    totalDays,
    daysRemaining,
    percentElapsed,
    percentRemaining,
    status,
    statusLabel,
    remainingLabel,
  };
}

export function summarizeWarranties(evaluated: EvaluatedWarranty[]): WarrantySummary {
  let active = 0;
  let expiringSoon = 0;
  let expired = 0;
  let nextExpiring: EvaluatedWarranty | null = null;

  for (const item of evaluated) {
    if (item.status === 'active') active += 1;
    else if (item.status === 'expiring_soon') expiringSoon += 1;
    else expired += 1;

    if (item.daysRemaining >= 0) {
      if (!nextExpiring || item.daysRemaining < nextExpiring.daysRemaining) {
        nextExpiring = item;
      }
    }
  }

  return {
    total: evaluated.length,
    active,
    expiringSoon,
    expired,
    nextExpiring,
  };
}

export function getUrgentExpiringWarranties(
  evaluated: EvaluatedWarranty[],
  withinDays: number = URGENT_EXPIRY_ALERT_DAYS
): EvaluatedWarranty[] {
  return evaluated
    .filter((item) => item.daysRemaining >= 0 && item.daysRemaining <= withinDays)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function validateWarrantyInput(input: WarrantyValidationInput): string | null {
  if (!input.hardwareName.trim()) {
    return 'Enter or select a hardware device name.';
  }
  const parsedDate = parseIsoDateUtc(input.purchaseDate);
  if (!parsedDate) {
    return 'Enter a valid purchase date (YYYY-MM-DD).';
  }
  const year = parsedDate.getUTCFullYear();
  if (year < 2005 || year > 2040) {
    return 'Purchase year must be between 2005 and 2040.';
  }
  if (!Number.isFinite(input.warrantyMonths) || input.warrantyMonths < 1 || input.warrantyMonths > 240) {
    return 'Warranty duration must be between 1 and 240 months.';
  }
  if (!input.retailer.trim()) {
    return 'Enter the retailer or manufacturer where the item was purchased.';
  }
  return null;
}

export function formatReadableDate(isoDate: string): string {
  const dt = parseIsoDateUtc(isoDate);
  if (!dt) return isoDate;
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
