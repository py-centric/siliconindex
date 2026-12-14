export type ProductCategory = 'laptop' | 'phone' | 'console' | 'component';

export type ComponentType =
  | 'cpu'
  | 'gpu'
  | 'motherboard'
  | 'ram'
  | 'psu'
  | 'case'
  | 'storage';

export type DiagramKind =
  | 'cpu'
  | 'gpu'
  | 'motherboard'
  | 'ram'
  | 'psu'
  | 'case'
  | 'storage'
  | 'laptop'
  | 'phone'
  | 'console';

export interface RetailerOffer {
  retailer: string;
  priceCents: bigint;
  shippingCents: bigint;
  inStock: boolean;
  url: string;
  updatedAt: string;
}

export interface PriceHistoryPoint {
  date: string; // YYYY-MM-DD
  priceCents: bigint;
  retailer: string;
}

export interface SpecEntry {
  label: string;
  value: string;
  group: 'Silicon & Compute' | 'Memory & Storage' | 'Display & I/O' | 'Power, Thermals & Chassis';
}

export interface CompatibilitySpecs {
  socket?: string;
  memoryType?: 'DDR5' | 'DDR4' | 'LPDDR5X' | 'GDDR7' | 'Unified';
  formFactor?: 'ATX' | 'Micro-ATX' | 'Mini-ITX';
  supportedFormFactors?: Array<'ATX' | 'Micro-ATX' | 'Mini-ITX'>;
  tdpWatts?: number;
  psuWattage?: number;
  psuEfficiency?: string;
  gpuLengthMm?: number;
  maxGpuLengthMm?: number;
  pcieVersion?: 'PCIe 5.0' | 'PCIe 4.0';
  maxMemorySpeedMt?: number;
  memorySpeedMt?: number;
  chipset?: string;
  vramGb?: number;
  refreshRateHz?: number;
}

export interface HardwareProduct {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  componentType?: ComponentType;
  releaseQuarter: string;
  msrpCents: bigint;
  tagline: string;
  architecture: string;
  processNode: string;
  imageUrl?: string;
  diagramKind: DiagramKind;
  keyHighlights: string[];
  specs: SpecEntry[];
  compatibility: CompatibilitySpecs;
  retailers: RetailerOffer[];
  priceHistory: PriceHistoryPoint[];
  baselineScore: number; // Normalized 0-1000 enthusiast index for sorting
}

export interface BenchmarkEntry {
  id: string;
  productId: string;
  suite:
    | 'Cinebench R24 Multi'
    | 'Cinebench R24 Single'
    | '3DMark Steel Nomad'
    | 'Geekbench 6 Multi'
    | '4K Ultra Avg FPS'
    | 'LLM Inference (Llama-3 8B tok/s)'
    | 'AI Image Gen (UL Procyon AI)';
  score: number;
  unit: 'pts' | 'fps' | 'tok/s';
  peakTempC: number;
  powerDrawW: number;
  noiseDba: number;
  configNote: string;
  driverOrBios: string;
  submittedBy: string;
  submittedAt: string;
  upvotes: number;
  verified: boolean;
}

export type CompatibilityVerdict = 'verified_fit' | 'tight_clearance' | 'incompatible';

export interface CommunityCompatibilityReport {
  id: string;
  partIds: string[];
  partSummary: string;
  verdict: CompatibilityVerdict;
  biosOrFirmwareNote: string;
  notes: string;
  submittedBy: string;
  submittedAt: string;
  helpfulVotes: number;
}

export interface PriceAlert {
  id: string;
  productId: string;
  targetPriceCents: bigint;
  active: boolean;
  createdAt: string;
  lastTriggeredAt?: string;
}

export interface PcBuildSelection {
  name: string;
  cpuId?: string;
  motherboardId?: string;
  gpuId?: string;
  ramId?: string;
  psuId?: string;
  caseId?: string;
  storageId?: string;
}

export type CommunityBuildUseCase =
  | '4K Gaming'
  | 'Creator Workstation'
  | '1440p Value'
  | 'Compact SFF'
  | 'AI / Compute';

export interface CommunityBuild {
  id: string;
  title: string;
  author: string;
  useCase: CommunityBuildUseCase;
  summary: string;
  build: PcBuildSelection;
  upvotes: number;
  createdAt: string;
  verified: boolean;
}

export type RegionCode = 'US' | 'ZA' | 'GB' | 'EU' | 'AU';

export type WarrantyStatus = 'active' | 'expiring_soon' | 'expired';

export interface HardwareWarrantyRecord {
  id: string;
  productId?: string;
  hardwareName: string;
  categoryLabel: string;
  retailer: string;
  storePlanId?: string;
  storePlanName?: string;
  storeExtensionMonths?: number;
  purchaseDate: string; // YYYY-MM-DD
  warrantyMonths: number;
  serialNumber?: string;
  receiptNote?: string;
  createdAt: string;
}

export interface CloudSyncPayload {
  syncKey: string;
  updatedAt: string;
  userHandle: string;
  theme: 'light' | 'dark';
  region?: RegionCode;
  alerts: PriceAlert[];
  savedBuilds: PcBuildSelection[];
  activeBuild: PcBuildSelection;
  compareIds: string[];
  warranties?: HardwareWarrantyRecord[];
  blogPosts?: BlogPost[];
}

export interface FilterState {
  search: string;
  category: 'all' | ProductCategory;
  componentType: 'all' | ComponentType;
  brand: string;
  socket: string;
  memoryType: string;
  architecture: string;
  maxPriceCents: bigint;
  inStockOnly: boolean;
  sortBy: 'lowest_price' | 'biggest_drop' | 'highest_benchmark' | 'newest';
}

export type BlogCategory =
  | 'Deep Dive'
  | 'Overclocking'
  | 'Buying Guide'
  | 'Market Analysis'
  | 'Regional Lab';

export interface BlogPost {
  id: string;
  title: string;
  subtitle: string;
  category: BlogCategory;
  author: string;
  authorRole: string;
  publishedAt: string; // YYYY-MM-DD
  updatedAt?: string;
  readTimeMinutes: number;
  coverImage?: string;
  coverCaption?: string;
  excerpt: string;
  pullQuote?: string;
  body: string[];
  markdownContent: string;
  relatedProductIds: string[];
  relatedProductId?: string;
  tags?: string[];
  buildSnapshot?: PcBuildSelection;
  isUserAuthored?: boolean;
  likes: number;
  featured?: boolean;
}


