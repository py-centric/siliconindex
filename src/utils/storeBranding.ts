export type StoreBrandKey =
  | 'micro-center'
  | 'best-buy'
  | 'amazon'
  | 'newegg'
  | 'bh-photo'
  | 'wootware'
  | 'evetech'
  | 'takealot'
  | 'dreamware'
  | 'progenix'
  | 'incredible'
  | 'scan-uk'
  | 'overclockers-uk'
  | 'currys'
  | 'mindfactory'
  | 'alternate'
  | 'pccasegear'
  | 'scorptec'
  | 'steam-direct'
  | 'custom';

export interface StoreBrandMeta {
  key: StoreBrandKey;
  displayName: string;
  shortCode: string;
  regionLabel: string;
  bgClass: string;
  fgClass: string;
  borderClass: string;
  accentHex: string;
}

const BRAND_CATALOG: Record<StoreBrandKey, StoreBrandMeta> = {
  'micro-center': {
    key: 'micro-center',
    displayName: 'Micro Center',
    shortCode: 'MC',
    regionLabel: 'US',
    bgClass: 'bg-sky-600/12 dark:bg-sky-400/18',
    fgClass: 'text-sky-700 dark:text-sky-300',
    borderClass: 'border-sky-300/80 dark:border-sky-700/70',
    accentHex: '#0284C7',
  },
  'best-buy': {
    key: 'best-buy',
    displayName: 'Best Buy',
    shortCode: 'BB',
    regionLabel: 'US',
    bgClass: 'bg-amber-400/20 dark:bg-amber-400/18',
    fgClass: 'text-blue-800 dark:text-amber-300',
    borderClass: 'border-amber-400/80 dark:border-amber-600/70',
    accentHex: '#1D4ED8',
  },
  amazon: {
    key: 'amazon',
    displayName: 'Amazon',
    shortCode: 'AZ',
    regionLabel: 'Global',
    bgClass: 'bg-orange-500/12 dark:bg-orange-400/18',
    fgClass: 'text-orange-700 dark:text-orange-300',
    borderClass: 'border-orange-300/80 dark:border-orange-700/70',
    accentHex: '#EA580C',
  },
  newegg: {
    key: 'newegg',
    displayName: 'Newegg',
    shortCode: 'NE',
    regionLabel: 'US',
    bgClass: 'bg-amber-500/15 dark:bg-amber-500/18',
    fgClass: 'text-amber-800 dark:text-amber-300',
    borderClass: 'border-amber-300/80 dark:border-amber-700/70',
    accentHex: '#D97706',
  },
  'bh-photo': {
    key: 'bh-photo',
    displayName: 'B&H Photo',
    shortCode: 'BH',
    regionLabel: 'US',
    bgClass: 'bg-slate-800/10 dark:bg-slate-300/15',
    fgClass: 'text-slate-800 dark:text-slate-100',
    borderClass: 'border-slate-300/90 dark:border-slate-600/80',
    accentHex: '#334155',
  },
  wootware: {
    key: 'wootware',
    displayName: 'Wootware',
    shortCode: 'WW',
    regionLabel: 'ZA',
    bgClass: 'bg-rose-600/12 dark:bg-rose-500/18',
    fgClass: 'text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-300/80 dark:border-rose-700/70',
    accentHex: '#E11D48',
  },
  evetech: {
    key: 'evetech',
    displayName: 'Evetech',
    shortCode: 'EV',
    regionLabel: 'ZA',
    bgClass: 'bg-red-600/12 dark:bg-red-500/18',
    fgClass: 'text-red-700 dark:text-red-300',
    borderClass: 'border-red-300/80 dark:border-red-700/70',
    accentHex: '#DC2626',
  },
  takealot: {
    key: 'takealot',
    displayName: 'Takealot',
    shortCode: 'TL',
    regionLabel: 'ZA',
    bgClass: 'bg-blue-600/12 dark:bg-blue-500/18',
    fgClass: 'text-blue-700 dark:text-blue-300',
    borderClass: 'border-blue-300/80 dark:border-blue-700/70',
    accentHex: '#2563EB',
  },
  dreamware: {
    key: 'dreamware',
    displayName: 'Dreamware Tech',
    shortCode: 'DW',
    regionLabel: 'ZA',
    bgClass: 'bg-indigo-600/12 dark:bg-indigo-500/18',
    fgClass: 'text-indigo-700 dark:text-indigo-300',
    borderClass: 'border-indigo-300/80 dark:border-indigo-700/70',
    accentHex: '#4F46E5',
  },
  progenix: {
    key: 'progenix',
    displayName: 'Progenix',
    shortCode: 'PX',
    regionLabel: 'ZA',
    bgClass: 'bg-emerald-600/12 dark:bg-emerald-500/18',
    fgClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-300/80 dark:border-emerald-700/70',
    accentHex: '#059669',
  },
  incredible: {
    key: 'incredible',
    displayName: 'Incredible Connection',
    shortCode: 'IC',
    regionLabel: 'ZA',
    bgClass: 'bg-cyan-600/12 dark:bg-cyan-500/18',
    fgClass: 'text-cyan-800 dark:text-cyan-300',
    borderClass: 'border-cyan-300/80 dark:border-cyan-700/70',
    accentHex: '#0891B2',
  },
  'scan-uk': {
    key: 'scan-uk',
    displayName: 'Scan UK',
    shortCode: 'SC',
    regionLabel: 'GB',
    bgClass: 'bg-blue-700/12 dark:bg-blue-400/18',
    fgClass: 'text-blue-800 dark:text-blue-300',
    borderClass: 'border-blue-300/80 dark:border-blue-700/70',
    accentHex: '#1E40AF',
  },
  'overclockers-uk': {
    key: 'overclockers-uk',
    displayName: 'Overclockers UK',
    shortCode: 'OC',
    regionLabel: 'GB',
    bgClass: 'bg-sky-700/12 dark:bg-sky-400/18',
    fgClass: 'text-sky-800 dark:text-sky-300',
    borderClass: 'border-sky-300/80 dark:border-sky-700/70',
    accentHex: '#0369A1',
  },
  currys: {
    key: 'currys',
    displayName: 'Currys',
    shortCode: 'CU',
    regionLabel: 'GB',
    bgClass: 'bg-violet-600/12 dark:bg-violet-400/18',
    fgClass: 'text-violet-700 dark:text-violet-300',
    borderClass: 'border-violet-300/80 dark:border-violet-700/70',
    accentHex: '#7C3AED',
  },
  mindfactory: {
    key: 'mindfactory',
    displayName: 'Mindfactory',
    shortCode: 'MF',
    regionLabel: 'EU',
    bgClass: 'bg-blue-800/12 dark:bg-blue-400/18',
    fgClass: 'text-blue-900 dark:text-blue-200',
    borderClass: 'border-blue-300/80 dark:border-blue-700/70',
    accentHex: '#1E3A8A',
  },
  alternate: {
    key: 'alternate',
    displayName: 'Alternate',
    shortCode: 'AL',
    regionLabel: 'EU',
    bgClass: 'bg-red-700/12 dark:bg-red-400/18',
    fgClass: 'text-red-800 dark:text-red-300',
    borderClass: 'border-red-300/80 dark:border-red-700/70',
    accentHex: '#B91C1C',
  },
  pccasegear: {
    key: 'pccasegear',
    displayName: 'PCCaseGear',
    shortCode: 'PG',
    regionLabel: 'AU',
    bgClass: 'bg-teal-600/12 dark:bg-teal-400/18',
    fgClass: 'text-teal-700 dark:text-teal-300',
    borderClass: 'border-teal-300/80 dark:border-teal-700/70',
    accentHex: '#0D9488',
  },
  scorptec: {
    key: 'scorptec',
    displayName: 'Scorptec',
    shortCode: 'SP',
    regionLabel: 'AU',
    bgClass: 'bg-amber-600/12 dark:bg-amber-400/18',
    fgClass: 'text-amber-800 dark:text-amber-300',
    borderClass: 'border-amber-300/80 dark:border-amber-700/70',
    accentHex: '#B45309',
  },
  'steam-direct': {
    key: 'steam-direct',
    displayName: 'Steam Direct',
    shortCode: 'ST',
    regionLabel: 'Direct',
    bgClass: 'bg-slate-900/12 dark:bg-slate-200/15',
    fgClass: 'text-slate-900 dark:text-slate-100',
    borderClass: 'border-slate-400/70 dark:border-slate-600/80',
    accentHex: '#0F172A',
  },
  custom: {
    key: 'custom',
    displayName: 'Retailer',
    shortCode: 'ST',
    regionLabel: 'Custom',
    bgClass: 'bg-slate-200/70 dark:bg-slate-800/80',
    fgClass: 'text-slate-700 dark:text-slate-300',
    borderClass: 'border-slate-300/80 dark:border-slate-700/80',
    accentHex: '#475569',
  },
};

export function resolveStoreBrand(storeName: string): StoreBrandMeta {
  const normalized = storeName.trim().toLowerCase();
  if (!normalized) return BRAND_CATALOG.custom;

  if (normalized.includes('micro center')) return BRAND_CATALOG['micro-center'];
  if (normalized.includes('best buy')) return BRAND_CATALOG['best-buy'];
  if (normalized.includes('amazon')) return { ...BRAND_CATALOG.amazon, displayName: storeName.trim() };
  if (normalized.includes('newegg')) return BRAND_CATALOG.newegg;
  if (normalized.includes('b&h')) return BRAND_CATALOG['bh-photo'];
  if (normalized.includes('wootware')) return BRAND_CATALOG.wootware;
  if (normalized.includes('evetech')) return BRAND_CATALOG.evetech;
  if (normalized.includes('takealot')) return BRAND_CATALOG.takealot;
  if (normalized.includes('dreamware')) return BRAND_CATALOG.dreamware;
  if (normalized.includes('progenix')) return BRAND_CATALOG.progenix;
  if (normalized.includes('incredible')) return BRAND_CATALOG.incredible;
  if (normalized.includes('scan')) return BRAND_CATALOG['scan-uk'];
  if (normalized.includes('overclockers')) return BRAND_CATALOG['overclockers-uk'];
  if (normalized.includes('currys')) return BRAND_CATALOG.currys;
  if (normalized.includes('mindfactory')) return BRAND_CATALOG.mindfactory;
  if (normalized.includes('alternate')) return BRAND_CATALOG.alternate;
  if (normalized.includes('pccasegear')) return BRAND_CATALOG.pccasegear;
  if (normalized.includes('scorptec')) return BRAND_CATALOG.scorptec;
  if (normalized.includes('steam')) return BRAND_CATALOG['steam-direct'];

  const initials = storeName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return {
    ...BRAND_CATALOG.custom,
    displayName: storeName.trim(),
    shortCode: initials || 'ST',
  };
}
