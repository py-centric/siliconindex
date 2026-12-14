import type { BenchmarkEntry, HardwareProduct } from '../types/hardware.ts';
import { getSpecValue } from './compatibility.ts';
import { getBestOffer } from './pricing.ts';

export type GpuResolutionTier = '1080p' | '1440p' | '4K';

export interface ResolutionMetadata {
  tier: GpuResolutionTier;
  label: string;
  shortLabel: string;
  dimensions: string;
  megapixels: number;
  scalingFactorFrom4K: number;
}

export const GPU_RESOLUTION_TIERS: Record<GpuResolutionTier, ResolutionMetadata> = {
  '1080p': {
    tier: '1080p',
    label: '1080p FHD (1920×1080)',
    shortLabel: '1080p FHD',
    dimensions: '1920×1080',
    megapixels: 2.07,
    scalingFactorFrom4K: 2.15,
  },
  '1440p': {
    tier: '1440p',
    label: '1440p QHD (2560×1440)',
    shortLabel: '1440p QHD',
    dimensions: '2560×1440',
    megapixels: 3.69,
    scalingFactorFrom4K: 1.56,
  },
  '4K': {
    tier: '4K',
    label: '4K UHD (3840×2160)',
    shortLabel: '4K UHD',
    dimensions: '3840×2160',
    megapixels: 8.29,
    scalingFactorFrom4K: 1.0,
  },
};

export const ORDERED_RESOLUTIONS: GpuResolutionTier[] = ['1080p', '1440p', '4K'];

export interface GpuScatterPoint {
  id: string;
  benchmarkId: string;
  productId: string;
  productName: string;
  shortName: string;
  brand: string;
  architecture: string;
  formFactorLabel: string;
  resolution: GpuResolutionTier;
  resolutionLabel: string;
  resolutionPixelsMp: number;
  fps: number;
  onePercentLowFps: number;
  powerDrawW: number;
  peakTempC: number;
  fpsPerWatt: number;
  fpsPer100Usd: number;
  vramGb: number;
  priceUsdCents: bigint;
  suiteSource: string;
  isDirectMeasurement: boolean;
}

export interface GpuScatterFilter {
  resolution?: 'all' | GpuResolutionTier;
  brand?: 'all' | string;
}

export interface GpuEfficiencySummary {
  top4kFpsLeader: GpuScatterPoint | null;
  topEfficiencyLeader: GpuScatterPoint | null;
  topValueLeader: GpuScatterPoint | null;
  averageFpsByResolution: Record<GpuResolutionTier, number>;
}

function isGpuRelatedEntry(entry: BenchmarkEntry, product?: HardwareProduct): boolean {
  const isGraphicsSuite =
    entry.unit === 'fps' ||
    entry.suite === '3DMark Steel Nomad' ||
    entry.suite === '4K Ultra Avg FPS';

  if (!isGraphicsSuite) {
    return false;
  }
  if (product?.componentType === 'gpu') {
    return true;
  }
  return isGraphicsSuite;
}

function deriveBase4kFps(entry: BenchmarkEntry, product?: HardwareProduct): number {
  if (entry.unit === 'fps') {
    if (/1080p/i.test(entry.suite)) {
      return Math.round(entry.score / GPU_RESOLUTION_TIERS['1080p'].scalingFactorFrom4K);
    }
    if (/1440p/i.test(entry.suite)) {
      return Math.round(entry.score / GPU_RESOLUTION_TIERS['1440p'].scalingFactorFrom4K);
    }
    return entry.score;
  }

  // Convert 3DMark Steel Nomad DX12 (4K native render test) or GPU baselineScore into calibrated 4K Ultra FPS
  if (/Steel Nomad/i.test(entry.suite) && entry.score > 500) {
    // Steel Nomad score ~14,820 corresponds to ~148 FPS at 4K Ultra raster/DLSS Quality baseline
    return Math.round(entry.score / 100);
  }

  if (product?.baselineScore) {
    return Math.round(product.baselineScore * 0.142);
  }

  return Math.max(45, Math.round(entry.score / 100));
}

function formatShortGpuName(name: string): string {
  return name
    .replace(/NVIDIA\s+/i, '')
    .replace(/Founders Edition/i, 'FE')
    .replace(/ASUS TUF Gaming\s+/i, 'TUF ')
    .replace(/Sapphire Nitro\+\s+/i, 'Nitro+ ')
    .replace(/ASUS ROG\s+/i, 'ROG ')
    .replace(/\(2026\)/i, '')
    .trim();
}

export function buildGpuScatterDataset(
  benchmarks: BenchmarkEntry[],
  products: HardwareProduct[],
  filter?: GpuScatterFilter
): GpuScatterPoint[] {
  const productMap = new Map<string, HardwareProduct>(products.map((p) => [p.id, p]));

  // Find GPU benchmark entries and keep one canonical graphics entry per productId
  const seenProducts = new Set<string>();
  const gpuEntries = benchmarks.filter((entry) => {
    const prod = productMap.get(entry.productId);
    if (!isGpuRelatedEntry(entry, prod)) return false;
    if (seenProducts.has(entry.productId)) return false;
    seenProducts.add(entry.productId);
    return true;
  });

  const points: GpuScatterPoint[] = [];

  for (const entry of gpuEntries) {
    const product = productMap.get(entry.productId);
    const productName = product?.name || entry.productId;
    const brand = product?.brand || (productName.includes('Radeon') ? 'AMD' : 'NVIDIA');
    const architecture =
      product?.architecture ||
      getSpecValue(product, 'GPU') ||
      'Modern GPU Architecture';
    const vramGb = product?.compatibility?.vramGb || (productName.includes('5090') ? 32 : 16);
    const priceUsdCents = product ? getBestOffer(product).totalPriceCents : 99_900n;
    const priceUsd = Number(priceUsdCents) / 100;
    const formFactorLabel =
      product?.category === 'laptop' ? 'Mobile dGPU (125W-165W)' : 'Desktop PCIe 5.0 x16';
    const base4kFps = deriveBase4kFps(entry, product);
    const shortName = formatShortGpuName(productName);

    // Memory bandwidth / VRAM scaling modifier: 32GB 512-bit cards lose less at 4K than 16GB 256-bit cards
    const highBandwidthModifier = vramGb >= 24 ? 0.94 : product?.category === 'laptop' ? 1.08 : 1.0;

    for (const tier of ORDERED_RESOLUTIONS) {
      const meta = GPU_RESOLUTION_TIERS[tier];
      let fps: number;
      let powerMultiplier = 1.0;

      if (tier === '4K') {
        fps = base4kFps;
        powerMultiplier = 1.0;
      } else if (tier === '1440p') {
        fps = Math.round(base4kFps * meta.scalingFactorFrom4K * highBandwidthModifier);
        powerMultiplier = 0.93;
      } else {
        fps = Math.round(base4kFps * meta.scalingFactorFrom4K * highBandwidthModifier);
        powerMultiplier = 0.85;
      }

      const powerDrawW = Math.max(45, Math.round(entry.powerDrawW * powerMultiplier));
      const tempOffset = tier === '4K' ? 0 : tier === '1440p' ? -2 : -4;
      const peakTempC = Math.max(45, entry.peakTempC + tempOffset);
      const onePercentLowFps = Math.round(fps * (vramGb >= 24 ? 0.84 : 0.79));
      const fpsPerWatt = Number((fps / powerDrawW).toFixed(2));
      const fpsPer100Usd = Number(((fps / priceUsd) * 100).toFixed(2));

      points.push({
        id: `${entry.id}-${tier}`,
        benchmarkId: entry.id,
        productId: entry.productId,
        productName,
        shortName,
        brand,
        architecture,
        formFactorLabel,
        resolution: tier,
        resolutionLabel: meta.shortLabel,
        resolutionPixelsMp: meta.megapixels,
        fps,
        onePercentLowFps,
        powerDrawW,
        peakTempC,
        fpsPerWatt,
        fpsPer100Usd,
        vramGb,
        priceUsdCents,
        suiteSource: entry.suite,
        isDirectMeasurement: entry.unit === 'fps' && tier === '4K',
      });
    }
  }

  return points.filter((pt) => {
    if (filter?.resolution && filter.resolution !== 'all' && pt.resolution !== filter.resolution) {
      return false;
    }
    if (filter?.brand && filter.brand !== 'all' && pt.brand.toLowerCase() !== filter.brand.toLowerCase()) {
      return false;
    }
    return true;
  });
}

export function summarizeGpuEfficiencyLeader(points: GpuScatterPoint[]): GpuEfficiencySummary {
  const avgByRes: Record<GpuResolutionTier, number> = {
    '1080p': 0,
    '1440p': 0,
    '4K': 0,
  };

  for (const tier of ORDERED_RESOLUTIONS) {
    const tierPoints = points.filter((p) => p.resolution === tier);
    if (tierPoints.length > 0) {
      const sum = tierPoints.reduce((acc, p) => acc + p.fps, 0);
      avgByRes[tier] = Math.round(sum / tierPoints.length);
    }
  }

  const points4k = points.filter((p) => p.resolution === '4K');
  const poolFor4k = points4k.length > 0 ? points4k : points;

  const top4kFpsLeader =
    poolFor4k.length > 0
      ? [...poolFor4k].sort((a, b) => b.fps - a.fps)[0]
      : null;

  const topEfficiencyLeader =
    points.length > 0
      ? [...points].sort((a, b) => b.fpsPerWatt - a.fpsPerWatt)[0]
      : null;

  const topValueLeader =
    points.length > 0
      ? [...points].sort((a, b) => b.fpsPer100Usd - a.fpsPer100Usd)[0]
      : null;

  return {
    top4kFpsLeader,
    topEfficiencyLeader,
    topValueLeader,
    averageFpsByResolution: avgByRes,
  };
}
