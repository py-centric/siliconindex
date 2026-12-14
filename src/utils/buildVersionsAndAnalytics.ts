import type {
  ComponentType,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware.ts';
import { analyzePcBuild, type OverclockPowerDeltas } from './compatibility.ts';
import { getBestOffer } from './pricing.ts';
import { convertUsdToRegion, localizeRetailerName } from './regions.ts';

// =============================================================================
// 1. Build Versions Management & Iteration Comparison Engine
// =============================================================================

export type BuildVersionTag =
  | 'Draft'
  | 'Final Build'
  | 'Budget Variant'
  | 'AI Workstation'
  | 'Custom Iteration';

export interface BuildVersionEntry {
  id: string;
  versionLabel: string; // e.g. "Draft 1", "Final Build", "Budget Variant"
  tag: BuildVersionTag;
  notes: string;
  build: PcBuildSelection;
  updatedAt: string;
}

export interface BuildVersionSlotChange {
  slot: ComponentType;
  slotLabel: string;
  fromName: string;
  toName: string;
  priceDeltaCents: bigint;
}

export interface BuildVersionComparison {
  baseVersionId: string;
  targetVersionId: string;
  basePriceCents: bigint;
  targetPriceCents: bigint;
  priceDeltaCents: bigint;
  baseWatts: number;
  targetWatts: number;
  wattageDelta: number;
  basePerfIndex: number;
  targetPerfIndex: number;
  perfIndexDelta: number;
  changedSlots: BuildVersionSlotChange[];
  summary: string;
}

const CORE_SLOTS: Array<{
  field: keyof Omit<PcBuildSelection, 'name' | 'storageId'>;
  type: ComponentType;
  label: string;
  shortLabel: string;
}> = [
  { field: 'cpuId', type: 'cpu', label: 'Processor (CPU)', shortLabel: 'CPU' },
  { field: 'motherboardId', type: 'motherboard', label: 'Motherboard', shortLabel: 'Board' },
  { field: 'gpuId', type: 'gpu', label: 'Graphics Card (GPU)', shortLabel: 'GPU' },
  { field: 'ramId', type: 'ram', label: 'Memory Kit (RAM)', shortLabel: 'RAM' },
  { field: 'psuId', type: 'psu', label: 'Power Supply (PSU)', shortLabel: 'PSU' },
  { field: 'caseId', type: 'case', label: 'PC Case / Chassis', shortLabel: 'Case' },
];

export function createDefaultBuildVersions(): BuildVersionEntry[] {
  return [
    {
      id: 'ver-draft-1',
      versionLabel: 'Draft 1',
      tag: 'Draft',
      notes: 'Initial 8-core X3D gaming draft with 5080 TUF & 1200W PSU headroom.',
      updatedAt: '2026-12-03T18:00:00Z',
      build: {
        name: 'AM5 Rig -- Draft 1',
        cpuId: 'cpu-ryzen-7-9800x3d',
        motherboardId: 'mb-msi-x870e-tomahawk',
        gpuId: 'gpu-rtx-5080-tuf',
        ramId: 'ram-gskill-trident-64gb-6000',
        psuId: 'psu-corsair-hx1200i-atx31',
        caseId: 'case-fractal-north-xl',
      },
    },
    {
      id: 'ver-final-build',
      versionLabel: 'Final Build',
      tag: 'Final Build',
      notes: 'Flagship 16-core 9950X3D + 32GB GDDR7 RTX 5090 FE for 4K & Local AI.',
      updatedAt: '2026-12-05T10:30:00Z',
      build: {
        name: 'AM5 4K Flagship',
        cpuId: 'cpu-ryzen-9-9950x3d',
        motherboardId: 'mb-msi-x870e-tomahawk',
        gpuId: 'gpu-rtx-5090-fe',
        ramId: 'ram-gskill-trident-64gb-6000',
        psuId: 'psu-corsair-hx1200i-atx31',
        caseId: 'case-fractal-north-xl',
      },
    },
    {
      id: 'ver-budget-variant',
      versionLabel: 'Budget Variant',
      tag: 'Budget Variant',
      notes: 'Value-optimized 1440p/4K variant cutting ~$1,600 via RX 9070 XT & 750W PSU.',
      updatedAt: '2026-12-04T15:10:00Z',
      build: {
        name: 'AM5 Value Variant',
        cpuId: 'cpu-ryzen-7-9800x3d',
        motherboardId: 'mb-msi-x870e-tomahawk',
        gpuId: 'gpu-rx-9070-xt',
        ramId: 'ram-gskill-trident-64gb-6000',
        psuId: 'psu-corsair-rm750e-atx31',
        caseId: 'case-fractal-north-xl',
      },
    },
  ];
}

export function inferVersionTagFromLabel(label: string): BuildVersionTag {
  const lower = label.toLowerCase();
  if (lower.includes('final') || lower.includes('main') || lower.includes('flagship')) {
    return 'Final Build';
  }
  if (lower.includes('budget') || lower.includes('value') || lower.includes('eco')) {
    return 'Budget Variant';
  }
  if (lower.includes('ai') || lower.includes('llm') || lower.includes('compute')) {
    return 'AI Workstation';
  }
  if (lower.includes('draft') || lower.includes('v1') || lower.includes('v2')) {
    return 'Draft';
  }
  return 'Custom Iteration';
}

export function computeBuildAggregatePerfIndex(
  build: PcBuildSelection,
  catalogue: HardwareProduct[]
): number {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const parts = CORE_SLOTS.map((s) => (build[s.field] ? byId.get(build[s.field]!) : undefined)).filter(
    (p): p is HardwareProduct => Boolean(p)
  );
  if (parts.length === 0) return 0;

  // Weighted composite favoring GPU (40%), CPU (30%), and platform (30%)
  const cpuScore = (build.cpuId ? byId.get(build.cpuId)?.baselineScore : 0) ?? 0;
  const gpuScore = (build.gpuId ? byId.get(build.gpuId)?.baselineScore : 0) ?? 0;
  const otherParts = parts.filter(
    (p) => p.componentType !== 'cpu' && p.componentType !== 'gpu'
  );
  const otherAvg =
    otherParts.length > 0
      ? otherParts.reduce((sum, p) => sum + p.baselineScore, 0) / otherParts.length
      : 0;

  return Math.round(gpuScore * 0.42 + cpuScore * 0.33 + otherAvg * 0.25);
}

export function compareBuildVersions(
  baseVersion: BuildVersionEntry,
  targetVersion: BuildVersionEntry,
  catalogue: HardwareProduct[]
): BuildVersionComparison {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const baseAnalysis = analyzePcBuild(baseVersion.build, catalogue);
  const targetAnalysis = analyzePcBuild(targetVersion.build, catalogue);

  const basePerfIndex = computeBuildAggregatePerfIndex(baseVersion.build, catalogue);
  const targetPerfIndex = computeBuildAggregatePerfIndex(targetVersion.build, catalogue);

  const changedSlots: BuildVersionSlotChange[] = [];

  for (const slot of CORE_SLOTS) {
    const basePartId = baseVersion.build[slot.field];
    const targetPartId = targetVersion.build[slot.field];
    if (basePartId === targetPartId) continue;

    const basePart = basePartId ? byId.get(basePartId) : undefined;
    const targetPart = targetPartId ? byId.get(targetPartId) : undefined;
    const basePriceCents = basePart ? getBestOffer(basePart).totalPriceCents : 0n;
    const targetPriceCents = targetPart ? getBestOffer(targetPart).totalPriceCents : 0n;

    changedSlots.push({
      slot: slot.type,
      slotLabel: slot.shortLabel,
      fromName: basePart?.name ?? 'Empty Slot',
      toName: targetPart?.name ?? 'Empty Slot',
      priceDeltaCents: targetPriceCents - basePriceCents,
    });
  }

  const priceDeltaCents = targetAnalysis.totalPriceCents - baseAnalysis.totalPriceCents;
  const wattageDelta = targetAnalysis.estimatedWatts - baseAnalysis.estimatedWatts;
  const perfIndexDelta = targetPerfIndex - basePerfIndex;
  const absDeltaWhole = ((priceDeltaCents < 0n ? -priceDeltaCents : priceDeltaCents) / 100n).toString();

  const summary =
    changedSlots.length === 0
      ? `${targetVersion.versionLabel} has identical hardware selections to ${baseVersion.versionLabel}.`
      : `${targetVersion.versionLabel} swaps ${changedSlots.length} slot${
          changedSlots.length === 1 ? '' : 's'
        } (${changedSlots.map((c) => c.slotLabel).join(', ')}) vs ${
          baseVersion.versionLabel
        }: ${priceDeltaCents >= 0n ? `+$${absDeltaWhole}` : `-$${absDeltaWhole}`} cost, ${
          perfIndexDelta >= 0 ? `+${perfIndexDelta}` : perfIndexDelta
        } perf index.`;

  return {
    baseVersionId: baseVersion.id,
    targetVersionId: targetVersion.id,
    basePriceCents: baseAnalysis.totalPriceCents,
    targetPriceCents: targetAnalysis.totalPriceCents,
    priceDeltaCents,
    baseWatts: baseAnalysis.estimatedWatts,
    targetWatts: targetAnalysis.estimatedWatts,
    wattageDelta,
    basePerfIndex,
    targetPerfIndex,
    perfIndexDelta,
    changedSlots,
    summary,
  };
}

// =============================================================================
// 2. Build Analytics: Component Performance-to-Price Ratios for Recharts BarChart
// =============================================================================

export interface ComponentPerfPriceBarDatum {
  slot: ComponentType;
  slotLabel: string;
  shortSlot: string;
  productId: string;
  componentName: string;
  shortName: string;
  brand: string;
  priceCents: bigint;
  priceLocalCents: bigint;
  msrpCents: bigint;
  baselineScore: number; // 0-1000
  perfPer100Usd: number; // baselineScore / (priceUsd / 100)
  valueEfficiencyScore: number; // Normalized 0-100 category-aware perf-to-price score
  budgetSharePct: number; // % of total build spend
  perfContributionPct: number; // % of total build index points
  retailer: string;
  valueRating: 'Exceptional Value' | 'Strong Ratio' | 'Balanced' | 'Halo Premium';
}

export interface BuildAnalyticsReport {
  bars: ComponentPerfPriceBarDatum[];
  overallValueScore: number; // 0-100
  averagePerfPer100Usd: number;
  bestValueComponent: ComponentPerfPriceBarDatum | null;
  highestSpendComponent: ComponentPerfPriceBarDatum | null;
  totalPriceCents: bigint;
  totalBaselinePoints: number;
  summary: string;
}

const CATEGORY_EXPECTED_PRICE_CENTS: Record<ComponentType, bigint> = {
  cpu: 52_000n,
  gpu: 120_000n,
  motherboard: 28_000n,
  ram: 21_000n,
  psu: 22_000n,
  case: 17_000n,
  storage: 16_000n,
};

function shortenComponentName(name: string): string {
  return name
    .replace(/Founders Edition/i, 'FE')
    .replace(/AMD Ryzen/i, 'Ryzen')
    .replace(/NVIDIA GeForce/i, '')
    .replace(/ASUS TUF Gaming/i, 'TUF')
    .replace(/MSI MAG/i, 'MSI')
    .replace(/G\.SKILL Flare X5/i, 'Flare X5')
    .replace(/Corsair/i, 'Corsair')
    .replace(/Fractal Design/i, 'Fractal')
    .trim();
}

export function calculateBuildAnalytics(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  region: RegionCode = 'US'
): BuildAnalyticsReport {
  const byId = new Map(catalogue.map((p) => [p.id, p]));

  const resolvedSlots = CORE_SLOTS.map((slot) => {
    const id = selection[slot.field];
    const product = id ? byId.get(id) : undefined;
    return product ? { slot, product } : null;
  }).filter(
    (entry): entry is { slot: (typeof CORE_SLOTS)[number]; product: HardwareProduct } =>
      Boolean(entry)
  );

  if (resolvedSlots.length === 0) {
    return {
      bars: [],
      overallValueScore: 0,
      averagePerfPer100Usd: 0,
      bestValueComponent: null,
      highestSpendComponent: null,
      totalPriceCents: 0n,
      totalBaselinePoints: 0,
      summary: 'Select components in your build to analyze performance-to-price ratios.',
    };
  }

  const totalPriceCents = resolvedSlots.reduce(
    (sum, item) => sum + getBestOffer(item.product).totalPriceCents,
    0n
  );
  const totalBaselinePoints = resolvedSlots.reduce(
    (sum, item) => sum + item.product.baselineScore,
    0
  );

  const bars: ComponentPerfPriceBarDatum[] = resolvedSlots.map(({ slot, product }) => {
    const best = getBestOffer(product);
    const priceCents = best.totalPriceCents > 100n ? best.totalPriceCents : 100n;
    const priceUsd = Number(priceCents) / 100;
    const priceLocalCents = convertUsdToRegion(priceCents, region);
    const perfPer100Usd = Number(((product.baselineScore / priceUsd) * 100).toFixed(1));

    const expectedCatPriceCents = CATEGORY_EXPECTED_PRICE_CENTS[slot.type] ?? 30_000n;
    const priceRatio = Number(expectedCatPriceCents) / Number(priceCents);
    const msrpDiscountBonus =
      product.msrpCents > priceCents
        ? (Number(product.msrpCents - priceCents) / Number(product.msrpCents)) * 35
        : 0;
    const rawValueEfficiency =
      (product.baselineScore / 10) * 0.58 +
      Math.min(1.6, Math.pow(priceRatio, 0.45)) * 28 +
      msrpDiscountBonus;

    const valueEfficiencyScore = Math.max(
      25,
      Math.min(99, Math.round(rawValueEfficiency))
    );

    const budgetSharePct =
      totalPriceCents > 0n
        ? Number(((Number(priceCents) / Number(totalPriceCents)) * 100).toFixed(1))
        : 0;
    const perfContributionPct =
      totalBaselinePoints > 0
        ? Number(((product.baselineScore / totalBaselinePoints) * 100).toFixed(1))
        : 0;

    let valueRating: ComponentPerfPriceBarDatum['valueRating'] = 'Balanced';
    if (valueEfficiencyScore >= 88) {
      valueRating = 'Exceptional Value';
    } else if (valueEfficiencyScore >= 78) {
      valueRating = 'Strong Ratio';
    } else if (priceCents >= 140_000n) {
      valueRating = 'Halo Premium';
    }

    return {
      slot: slot.type,
      slotLabel: slot.label,
      shortSlot: slot.shortLabel,
      productId: product.id,
      componentName: product.name,
      shortName: shortenComponentName(product.name),
      brand: product.brand,
      priceCents,
      priceLocalCents,
      msrpCents: product.msrpCents,
      baselineScore: product.baselineScore,
      perfPer100Usd,
      valueEfficiencyScore,
      budgetSharePct,
      perfContributionPct,
      retailer: localizeRetailerName(best.retailer, region),
      valueRating,
    };
  });

  const overallValueScore = Math.round(
    bars.reduce((sum, b) => sum + b.valueEfficiencyScore, 0) / bars.length
  );
  const averagePerfPer100Usd = Number(
    (bars.reduce((sum, b) => sum + b.perfPer100Usd, 0) / bars.length).toFixed(1)
  );

  const bestValueComponent = [...bars].sort(
    (a, b) => b.valueEfficiencyScore - a.valueEfficiencyScore
  )[0] ?? null;

  const highestSpendComponent = [...bars].sort((a, b) =>
    a.priceCents > b.priceCents ? -1 : a.priceCents < b.priceCents ? 1 : 0
  )[0] ?? null;

  const summary =
    bestValueComponent && highestSpendComponent
      ? `${bestValueComponent.componentName} leads perf-to-price efficiency (${bestValueComponent.valueEfficiencyScore}/100 value score, ${bestValueComponent.perfPer100Usd} index pts/$100), while ${highestSpendComponent.shortSlot} accounts for ${highestSpendComponent.budgetSharePct}% of total build spend.`
      : 'Performance-to-price telemetry computed across active slots.';

  return {
    bars,
    overallValueScore,
    averagePerfPer100Usd,
    bestValueComponent,
    highestSpendComponent,
    totalPriceCents,
    totalBaselinePoints,
    summary,
  };
}

// =============================================================================
// 3. AI Benchmarks for AI Builds (LLM Token/s, Diffusion img/min, Tensor TOPS)
// =============================================================================

export type AiBuildReadinessTier =
  | 'Frontier AI Workstation'
  | 'Enthusiast Local LLM Rig'
  | 'Entry AI / Inference Ready'
  | 'Incomplete AI Rig';

export interface AiWorkloadBenchmarkMetric {
  id: string;
  workloadName: string;
  shortName: string;
  category: 'LLM Inference' | 'Reasoning LLM' | 'Image Generation' | 'Quantized Edge';
  score: number;
  baselineTarget: number; // reference flagship target for bar chart comparison
  unit: 'tok/s' | 'img/min' | 'pts';
  vramRequiredGb: number;
  fitStatus: 'Full VRAM Fit' | 'Hybrid RAM Offload' | 'VRAM Constrained';
  detail: string;
}

export interface AiBuildBenchmarkReport {
  aiReadinessScore: number; // 0-100
  aiTier: AiBuildReadinessTier;
  vramGb: number;
  systemRamGb: number;
  gpuBandwidthGbs: number;
  combinedTensorTopsFp8: number;
  tokensPerSecLlama8b: number;
  tokensPerSecDeepSeek32b: number;
  tokensPerSecLlama70b: number;
  fluxImagesPerMin: number;
  aiPerfPerWatt: number; // Llama 8B tok/s per 100W system draw
  workloads: AiWorkloadBenchmarkMetric[];
  recommendation: string;
}

export function calculateAiBuildBenchmarks(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  overclockDeltas?: OverclockPowerDeltas
): AiBuildBenchmarkReport {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const cpu = selection.cpuId ? byId.get(selection.cpuId) : undefined;
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const ram = selection.ramId ? byId.get(selection.ramId) : undefined;
  const analysis = analyzePcBuild(selection, catalogue, overclockDeltas);

  const vramGb = gpu?.compatibility.vramGb ?? 0;
  const systemRamGb = ram ? (ram.name.includes('64GB') ? 64 : 32) : 0;

  // Estimate GPU memory bandwidth (GB/s) & Tensor TOPS from GPU model
  let gpuBandwidthGbs = 0;
  let gpuTensorTopsFp8 = 0;
  if (gpu) {
    if (gpu.id === 'gpu-rtx-5090-fe') {
      gpuBandwidthGbs = 1792;
      gpuTensorTopsFp8 = 3352;
    } else if (gpu.id === 'gpu-rtx-5080-tuf') {
      gpuBandwidthGbs = 960;
      gpuTensorTopsFp8 = 1801;
    } else if (gpu.id === 'gpu-rx-9070-xt') {
      gpuBandwidthGbs = 640;
      gpuTensorTopsFp8 = 1165;
    } else {
      gpuBandwidthGbs = vramGb >= 24 ? 1200 : 600;
      gpuTensorTopsFp8 = vramGb >= 24 ? 2200 : 1100;
    }
  }

  // CPU AVX-512 / NPU / multi-core contribution for hybrid LLM offload
  let cpuAiTops = 0;
  let cpuOffloadMultiplier = 1.0;
  if (cpu) {
    if (cpu.id === 'cpu-ryzen-9-9950x3d') {
      cpuAiTops = 95;
      cpuOffloadMultiplier = 1.18;
    } else if (cpu.id === 'cpu-intel-ultra-9-285k') {
      cpuAiTops = 110; // Integrated NPU + Arrow Lake threads
      cpuOffloadMultiplier = 1.15;
    } else if (cpu.id === 'cpu-ryzen-7-9800x3d') {
      cpuAiTops = 68;
      cpuOffloadMultiplier = 1.05;
    } else {
      cpuAiTops = 60;
    }
  }

  const ocBoostMultiplier =
    1 +
    Math.max(
      -0.06,
      Math.min(
        0.12,
        ((overclockDeltas?.gpuDeltaWatts ?? 0) + (overclockDeltas?.cpuDeltaWatts ?? 0)) / 900
      )
    );

  const combinedTensorTopsFp8 = Math.round(
    (gpuTensorTopsFp8 + cpuAiTops) * ocBoostMultiplier
  );

  if (!gpu && !cpu) {
    return {
      aiReadinessScore: 0,
      aiTier: 'Incomplete AI Rig',
      vramGb: 0,
      systemRamGb,
      gpuBandwidthGbs: 0,
      combinedTensorTopsFp8: 0,
      tokensPerSecLlama8b: 0,
      tokensPerSecDeepSeek32b: 0,
      tokensPerSecLlama70b: 0,
      fluxImagesPerMin: 0,
      aiPerfPerWatt: 0,
      workloads: [],
      recommendation: 'Select a GPU and CPU to run AI inference and image generation benchmarks.',
    };
  }

  // 1. Llama 3.1 8B Instruct (Q8 / FP16, ~9.5 GB VRAM required)
  const tokensPerSecLlama8b = gpu
    ? Math.round((gpuBandwidthGbs / 10.2) * ocBoostMultiplier)
    : Math.round(18 * cpuOffloadMultiplier);

  // 2. DeepSeek-R1 Distill 32B (Q4_K_M, ~19.5 GB VRAM required)
  const deepSeekFitsInVram = vramGb >= 20;
  const tokensPerSecDeepSeek32b = gpu
    ? deepSeekFitsInVram
      ? Math.round((gpuBandwidthGbs / 26.5) * ocBoostMultiplier)
      : Math.round((gpuBandwidthGbs / 58) * cpuOffloadMultiplier * ocBoostMultiplier)
    : Math.round(6 * cpuOffloadMultiplier);

  // 3. Llama 3.3 70B Instruct (Q4_K_M, ~41 GB total memory; 32GB VRAM holds ~78% of layers)
  const tokensPerSecLlama70b = gpu
    ? vramGb >= 32
      ? Math.round(28 * cpuOffloadMultiplier * ocBoostMultiplier)
      : Math.round(9.5 * cpuOffloadMultiplier * ocBoostMultiplier)
    : Math.round(2.5 * cpuOffloadMultiplier);

  // 4. Flux.1 Dev 12B / SDXL 1024x1024 (20 steps, ~16 GB VRAM)
  const fluxImagesPerMin = gpu
    ? Number(
        (
          (gpuTensorTopsFp8 / 115) *
          (vramGb >= 16 ? 1.0 : 0.55) *
          ocBoostMultiplier
        ).toFixed(1)
      )
    : 1.2;

  const totalWatts = Math.max(120, analysis.estimatedWatts);
  const aiPerfPerWatt = Number(((tokensPerSecLlama8b / totalWatts) * 100).toFixed(1));

  const workloads: AiWorkloadBenchmarkMetric[] = [
    {
      id: 'ai-llama-8b',
      workloadName: 'Llama 3.1 8B Instruct (FP16 / Q8_0)',
      shortName: 'Llama-3 8B (Q8)',
      category: 'LLM Inference',
      score: tokensPerSecLlama8b,
      baselineTarget: 175,
      unit: 'tok/s',
      vramRequiredGb: 10,
      fitStatus: vramGb >= 10 ? 'Full VRAM Fit' : 'Hybrid RAM Offload',
      detail: `${tokensPerSecLlama8b} tok/s low-latency local coding & chat inference inside ${vramGb}GB VRAM.`,
    },
    {
      id: 'ai-deepseek-32b',
      workloadName: 'DeepSeek-R1 Distill 32B (Q4_K_M Reasoning)',
      shortName: 'DeepSeek-R1 32B',
      category: 'Reasoning LLM',
      score: tokensPerSecDeepSeek32b,
      baselineTarget: 68,
      unit: 'tok/s',
      vramRequiredGb: 20,
      fitStatus:
        vramGb >= 20
          ? 'Full VRAM Fit'
          : vramGb >= 16
          ? 'Hybrid RAM Offload'
          : 'VRAM Constrained',
      detail: deepSeekFitsInVram
        ? `100% of 32B Q4 layers reside inside ${vramGb}GB GDDR7 VRAM (${tokensPerSecDeepSeek32b} tok/s).`
        : `Spills ~4GB over ${vramGb}GB VRAM to DDR5 system memory (${tokensPerSecDeepSeek32b} tok/s).`,
    },
    {
      id: 'ai-llama-70b',
      workloadName: 'Llama 3.3 70B Instruct (Q4_K_M Multi-Layer)',
      shortName: 'Llama-3.3 70B',
      category: 'LLM Inference',
      score: tokensPerSecLlama70b,
      baselineTarget: 34,
      unit: 'tok/s',
      vramRequiredGb: 41,
      fitStatus:
        vramGb >= 32 && systemRamGb >= 64
          ? 'Hybrid RAM Offload'
          : 'VRAM Constrained',
      detail:
        vramGb >= 32
          ? `32GB VRAM holds 62/80 transformer layers with DDR5-6000 handling remaining layers at ${tokensPerSecLlama70b} tok/s.`
          : `Requires heavy PCIe 5.0 system RAM offload (${tokensPerSecLlama70b} tok/s); 32GB+ VRAM GPU advised for 70B models.`,
    },
    {
      id: 'ai-flux-dev',
      workloadName: 'Flux.1 Dev 12B Diffusion (1024×1024 · FP8)',
      shortName: 'Flux.1 Dev (FP8)',
      category: 'Image Generation',
      score: fluxImagesPerMin,
      baselineTarget: 30,
      unit: 'img/min',
      vramRequiredGb: 16,
      fitStatus: vramGb >= 16 ? 'Full VRAM Fit' : 'Hybrid RAM Offload',
      detail: `Generates ${fluxImagesPerMin} 1024×1024 images/min using native FP8 Tensor cores (${combinedTensorTopsFp8.toLocaleString()} TOPS).`,
    },
  ];

  const rawAiScore =
    Math.min(45, (vramGb / 32) * 45) +
    Math.min(35, (combinedTensorTopsFp8 / 3400) * 35) +
    Math.min(12, (systemRamGb / 64) * 12) +
    Math.min(8, (cpuAiTops / 100) * 8);

  const aiReadinessScore = Math.max(10, Math.min(100, Math.round(rawAiScore)));

  let aiTier: AiBuildReadinessTier = 'Entry AI / Inference Ready';
  if (aiReadinessScore >= 88 && vramGb >= 24) {
    aiTier = 'Frontier AI Workstation';
  } else if (aiReadinessScore >= 65 && vramGb >= 16) {
    aiTier = 'Enthusiast Local LLM Rig';
  }

  const recommendation =
    vramGb >= 32
      ? `32GB GDDR7 (${gpuBandwidthGbs} GB/s) + ${systemRamGb}GB DDR5 unlocks full in-VRAM 32B reasoning models and fast 70B Q4 inference.`
      : vramGb >= 16
      ? `16GB VRAM handles 8B-14B LLMs and Flux.1 FP8 smoothly; upgrading to RTX 5090 (32GB GDDR7) doubles 32B/70B token throughput.`
      : `Select a 16GB-32GB VRAM GPU and 64GB DDR5 RAM for local LLM & diffusion workloads.`;

  return {
    aiReadinessScore,
    aiTier,
    vramGb,
    systemRamGb,
    gpuBandwidthGbs,
    combinedTensorTopsFp8,
    tokensPerSecLlama8b,
    tokensPerSecDeepSeek32b,
    tokensPerSecLlama70b,
    fluxImagesPerMin,
    aiPerfPerWatt,
    workloads,
    recommendation,
  };
}
