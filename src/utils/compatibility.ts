import type { HardwareProduct, PcBuildSelection } from '../types/hardware.ts';
import { getBestOffer } from './pricing.ts';

export type IssueSeverity = 'error' | 'warning' | 'pass';

export type BuildTierLabel = 'Incomplete' | 'Budget' | 'Mid-Range' | 'Enthusiast' | 'Extreme';

export type MarketCostTierLabel = 'Unconfigured' | 'Entry' | 'Mid-range' | 'High-end' | 'Extreme';

export type CompatibilityScoreGrade =
  | 'Unscored'
  | 'Optimal'
  | 'Good'
  | 'Caution'
  | 'Incompatible';

export interface BuildTierSummary {
  isFinished: boolean;
  selectedCoreSlots: number;
  totalCoreSlots: number;
  combinedMsrpCents: bigint;
  tier: BuildTierLabel;
  description: string;
}

export interface MarketCostTierSummary {
  tier: MarketCostTierLabel;
  marketTotalCents: bigint;
  selectedCoreSlots: number;
  totalCoreSlots: number;
  progressPct: number; // 0-100 aligned across 4 tier segments
  nextTier: MarketCostTierLabel | null;
  amountToNextTierCents: bigint | null;
}

export interface CompatibilityScoreSummary {
  score: number; // 0-100
  grade: CompatibilityScoreGrade;
  passedChecks: number;
  warningChecks: number;
  errorChecks: number;
  summary: string;
}

export type PsuSufficiencyStatus =
  | 'no_parts'
  | 'no_psu'
  | 'insufficient'
  | 'tight'
  | 'sufficient';

export interface PowerComponentBreakdown {
  slot: string;
  componentName: string;
  watts: number;
  basis: 'Rated TDP' | 'Platform Est.';
}

export interface PowerEstimateSummary {
  breakdown: PowerComponentBreakdown[];
  componentTdpSumWatts: number;
  systemOverheadWatts: number;
  totalEstimatedWatts: number;
  recommendedPsuWatts: number;
  selectedPsuWatts: number | null;
  psuMarginWatts: number | null;
  psuUtilizationPct: number | null;
  psuStatus: PsuSufficiencyStatus;
  alertMessage: string;
}

export interface CompatibilityFinding {
  id: string;
  category: 'Socket' | 'Memory' | 'Chassis Clearance' | 'Power Delivery' | 'Form Factor' | 'Platform';
  severity: IssueSeverity;
  title: string;
  detail: string;
}

export interface BuildAnalysis {
  status: 'compatible' | 'warning' | 'incompatible' | 'incomplete';
  estimatedWatts: number;
  recommendedPsuWatts: number;
  selectedPsuWatts: number | null;
  totalPriceCents: bigint;
  combinedMsrpCents: bigint;
  tierInfo: BuildTierSummary;
  marketCostTier: MarketCostTierSummary;
  compatibilityScore: CompatibilityScoreSummary;
  powerEstimate: PowerEstimateSummary;
  findings: CompatibilityFinding[];
  upgradeGuidance: string[];
}

export interface UpgradeDelta {
  wattageDelta: number;
  priceCostCents: bigint;
  requiresNewMotherboard: boolean;
  requiresNewPsu: boolean;
  requiresNewCase: boolean;
  currentScore: number;
  projectedScore: number;
  scoreDelta: number;
  projectedGrade: CompatibilityScoreGrade;
  summary: string;
}

const PLATFORM_BASE_OVERHEAD_WATTS = 115;
const CORE_BUILD_SLOTS_COUNT = 6;

const MARKET_TIER_ENTRY_MAX_CENTS = 140_000n;
const MARKET_TIER_MID_MAX_CENTS = 220_000n;
const MARKET_TIER_HIGH_MAX_CENTS = 320_000n;
const MARKET_TIER_EXTREME_CAP_CENTS = 400_000n;

export function classifyMarketCostTier(
  marketTotalCents: bigint,
  selectedCoreSlots: number
): MarketCostTierSummary {
  if (selectedCoreSlots <= 0 || marketTotalCents <= 0n) {
    return {
      tier: 'Unconfigured',
      marketTotalCents: 0n,
      selectedCoreSlots: 0,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      progressPct: 0,
      nextTier: 'Entry',
      amountToNextTierCents: null,
    };
  }

  if (marketTotalCents < MARKET_TIER_ENTRY_MAX_CENTS) {
    const progressPct = Math.max(
      4,
      Math.round((Number(marketTotalCents) / Number(MARKET_TIER_ENTRY_MAX_CENTS)) * 25)
    );
    const diff = MARKET_TIER_ENTRY_MAX_CENTS - marketTotalCents;
    return {
      tier: 'Entry',
      marketTotalCents,
      selectedCoreSlots,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      progressPct,
      nextTier: 'Mid-range',
      amountToNextTierCents: diff > 0n ? diff : 0n,
    };
  }

  if (marketTotalCents < MARKET_TIER_MID_MAX_CENTS) {
    const ratio =
      Number(marketTotalCents - MARKET_TIER_ENTRY_MAX_CENTS) /
      Number(MARKET_TIER_MID_MAX_CENTS - MARKET_TIER_ENTRY_MAX_CENTS);
    const diff = MARKET_TIER_MID_MAX_CENTS - marketTotalCents;
    return {
      tier: 'Mid-range',
      marketTotalCents,
      selectedCoreSlots,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      progressPct: Math.round(25 + ratio * 25),
      nextTier: 'High-end',
      amountToNextTierCents: diff > 0n ? diff : 0n,
    };
  }

  if (marketTotalCents < MARKET_TIER_HIGH_MAX_CENTS) {
    const ratio =
      Number(marketTotalCents - MARKET_TIER_MID_MAX_CENTS) /
      Number(MARKET_TIER_HIGH_MAX_CENTS - MARKET_TIER_MID_MAX_CENTS);
    const diff = MARKET_TIER_HIGH_MAX_CENTS - marketTotalCents;
    return {
      tier: 'High-end',
      marketTotalCents,
      selectedCoreSlots,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      progressPct: Math.round(50 + ratio * 25),
      nextTier: 'Extreme',
      amountToNextTierCents: diff > 0n ? diff : 0n,
    };
  }

  const ratio = Math.min(
    1,
    Number(marketTotalCents - MARKET_TIER_HIGH_MAX_CENTS) /
      Number(MARKET_TIER_EXTREME_CAP_CENTS - MARKET_TIER_HIGH_MAX_CENTS)
  );
  return {
    tier: 'Extreme',
    marketTotalCents,
    selectedCoreSlots,
    totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
    progressPct: Math.min(100, Math.round(75 + ratio * 25)),
    nextTier: null,
    amountToNextTierCents: null,
  };
}

export function classifyBuildTier(
  combinedMsrpCents: bigint,
  selectedCoreSlots: number
): BuildTierSummary {
  const isFinished = selectedCoreSlots >= CORE_BUILD_SLOTS_COUNT;
  if (!isFinished) {
    return {
      isFinished: false,
      selectedCoreSlots,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      combinedMsrpCents,
      tier: 'Incomplete',
      description: `Select all ${CORE_BUILD_SLOTS_COUNT} core components to classify build tier (${selectedCoreSlots}/${CORE_BUILD_SLOTS_COUNT} filled).`,
    };
  }

  if (combinedMsrpCents < 160_000n) {
    return {
      isFinished: true,
      selectedCoreSlots,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      combinedMsrpCents,
      tier: 'Budget',
      description: 'Value-focused configuration prioritizing efficiency and price-to-performance.',
    };
  }
  if (combinedMsrpCents < 240_000n) {
    return {
      isFinished: true,
      selectedCoreSlots,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      combinedMsrpCents,
      tier: 'Mid-Range',
      description: 'Balanced 1440p high-refresh performance rig with clear upgrade headroom.',
    };
  }
  if (combinedMsrpCents < 350_000n) {
    return {
      isFinished: true,
      selectedCoreSlots,
      totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
      combinedMsrpCents,
      tier: 'Enthusiast',
      description: 'High-throughput 4K gaming and creator workstation silicon.',
    };
  }
  return {
    isFinished: true,
    selectedCoreSlots,
    totalCoreSlots: CORE_BUILD_SLOTS_COUNT,
    combinedMsrpCents,
    tier: 'Extreme',
    description: 'No-compromise flagship halo configuration at the top of the performance stack.',
  };
}

export function calculateCompatibilityScore(params: {
  selectedCoreSlots: number;
  findings: CompatibilityFinding[];
  selectedPsuWatts: number | null;
  estimatedWatts: number;
  recommendedPsuWatts: number;
}): CompatibilityScoreSummary {
  const {
    selectedCoreSlots,
    findings,
    selectedPsuWatts,
    estimatedWatts,
    recommendedPsuWatts,
  } = params;

  const passedChecks = findings.filter((f) => f.severity === 'pass').length;
  const warningChecks = findings.filter((f) => f.severity === 'warning').length;
  const errorChecks = findings.filter((f) => f.severity === 'error').length;

  if (selectedCoreSlots === 0) {
    return {
      score: 0,
      grade: 'Unscored',
      passedChecks: 0,
      warningChecks: 0,
      errorChecks: 0,
      summary: 'Select components to calculate compatibility score.',
    };
  }

  if (selectedCoreSlots < 2) {
    return {
      score: 20,
      grade: 'Unscored',
      passedChecks,
      warningChecks,
      errorChecks,
      summary: 'Add at least one more component to run cross-part compatibility scoring.',
    };
  }

  const fitmentPoints = Math.max(0, 70 - errorChecks * 32 - warningChecks * 12);
  const slotCompletenessPoints = Math.min(CORE_BUILD_SLOTS_COUNT, selectedCoreSlots) * 3; // up to 18

  let psuPoints = 0;
  if (selectedPsuWatts !== null && estimatedWatts > 0) {
    if (selectedPsuWatts >= recommendedPsuWatts) {
      psuPoints = 6;
    } else if (selectedPsuWatts >= estimatedWatts) {
      psuPoints = 3;
    }
  }

  let platformPoints = 0;
  if (findings.some((f) => f.id === 'socket-match')) platformPoints += 3;
  if (findings.some((f) => f.id === 'ram-pass')) platformPoints += 3;

  let rawScore = fitmentPoints + slotCompletenessPoints + psuPoints + platformPoints;
  if (errorChecks >= 2) {
    rawScore = Math.min(rawScore, 40);
  } else if (errorChecks === 1) {
    rawScore = Math.min(rawScore, 65);
  }

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  let grade: CompatibilityScoreGrade;
  let summary: string;

  if (errorChecks > 0) {
    grade = 'Incompatible';
    summary = `${errorChecks} critical fitment conflict${errorChecks > 1 ? 's' : ''} blocking assembly.`;
  } else if (warningChecks > 0) {
    grade = 'Caution';
    summary = `${warningChecks} clearance or headroom caveat${warningChecks > 1 ? 's' : ''} detected.`;
  } else if (score >= 92) {
    grade = 'Optimal';
    summary = `All ${passedChecks} verified checks pass with clean thermal and power headroom.`;
  } else {
    grade = 'Good';
    summary = `${passedChecks} active check${passedChecks === 1 ? '' : 's'} verified; fill remaining slots for full validation.`;
  }

  return {
    score,
    grade,
    passedChecks,
    warningChecks,
    errorChecks,
    summary,
  };
}

const MOTHERBOARD_EST_WATTS = 60;
const RAM_EST_WATTS = 15;
const CHASSIS_COOLING_EST_WATTS = 40;

export interface OverclockPowerDeltas {
  cpuDeltaWatts?: number;
  gpuDeltaWatts?: number;
}

export function calculatePowerEstimate(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  overclockDeltas?: OverclockPowerDeltas
): PowerEstimateSummary {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const cpu = selection.cpuId ? byId.get(selection.cpuId) : undefined;
  const mb = selection.motherboardId ? byId.get(selection.motherboardId) : undefined;
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const ram = selection.ramId ? byId.get(selection.ramId) : undefined;
  const psu = selection.psuId ? byId.get(selection.psuId) : undefined;
  const pcCase = selection.caseId ? byId.get(selection.caseId) : undefined;

  const selectedParts = [cpu, mb, gpu, ram, psu, pcCase].filter(
    (p): p is HardwareProduct => Boolean(p)
  );

  if (selectedParts.length === 0) {
    return {
      breakdown: [],
      componentTdpSumWatts: 0,
      systemOverheadWatts: 0,
      totalEstimatedWatts: 0,
      recommendedPsuWatts: 0,
      selectedPsuWatts: null,
      psuMarginWatts: null,
      psuUtilizationPct: null,
      psuStatus: 'no_parts',
      alertMessage: 'Select components to estimate total system power draw.',
    };
  }

  const breakdown: PowerComponentBreakdown[] = [];
  let explicitPlatformWatts = 0;

  if (cpu) {
    const baseCpuW = cpu.compatibility.tdpWatts ?? 65;
    const cpuOcDelta = Math.round(overclockDeltas?.cpuDeltaWatts ?? 0);
    const effectiveCpuW = Math.max(35, baseCpuW + cpuOcDelta);
    breakdown.push({
      slot: cpuOcDelta !== 0 ? `CPU (${cpuOcDelta > 0 ? `+${cpuOcDelta}W OC` : `${cpuOcDelta}W Eco`})` : 'CPU',
      componentName: cpu.name,
      watts: effectiveCpuW,
      basis: 'Rated TDP',
    });
  }
  if (gpu) {
    const baseGpuW = gpu.compatibility.tdpWatts ?? 150;
    const gpuOcDelta = Math.round(overclockDeltas?.gpuDeltaWatts ?? 0);
    const effectiveGpuW = Math.max(75, baseGpuW + gpuOcDelta);
    breakdown.push({
      slot: gpuOcDelta !== 0 ? `GPU (${gpuOcDelta > 0 ? `+${gpuOcDelta}W OC` : `${gpuOcDelta}W Eco`})` : 'GPU',
      componentName: gpu.name,
      watts: effectiveGpuW,
      basis: 'Rated TDP',
    });
  }
  if (mb) {
    const mbW = mb.compatibility.tdpWatts ?? MOTHERBOARD_EST_WATTS;
    explicitPlatformWatts += mbW;
    breakdown.push({
      slot: 'Motherboard',
      componentName: mb.name,
      watts: mbW,
      basis: 'Platform Est.',
    });
  }
  if (ram) {
    const ramW = ram.compatibility.tdpWatts ?? RAM_EST_WATTS;
    explicitPlatformWatts += ramW;
    breakdown.push({
      slot: 'Memory (RAM)',
      componentName: ram.name,
      watts: ramW,
      basis: 'Platform Est.',
    });
  }
  if (pcCase) {
    const caseW = pcCase.compatibility.tdpWatts ?? CHASSIS_COOLING_EST_WATTS;
    explicitPlatformWatts += caseW;
    breakdown.push({
      slot: 'Chassis & Cooling',
      componentName: pcCase.name,
      watts: caseW,
      basis: 'Platform Est.',
    });
  }

  const componentTdpSumWatts = breakdown.reduce((sum, item) => sum + item.watts, 0);
  const systemOverheadWatts = Math.max(0, PLATFORM_BASE_OVERHEAD_WATTS - explicitPlatformWatts);
  const totalEstimatedWatts = componentTdpSumWatts + systemOverheadWatts;
  const recommendedPsuWatts = Math.ceil((totalEstimatedWatts * 1.25) / 50) * 50;
  const selectedPsuWatts = psu?.compatibility.psuWattage ?? null;

  if (selectedPsuWatts === null) {
    return {
      breakdown,
      componentTdpSumWatts,
      systemOverheadWatts,
      totalEstimatedWatts,
      recommendedPsuWatts,
      selectedPsuWatts: null,
      psuMarginWatts: null,
      psuUtilizationPct: null,
      psuStatus: 'no_psu',
      alertMessage: `No PSU selected yet. Choose at least a ${recommendedPsuWatts}W ATX 3.1 unit for ${totalEstimatedWatts}W peak draw.`,
    };
  }

  const psuMarginWatts = selectedPsuWatts - totalEstimatedWatts;
  const psuUtilizationPct = Math.round((totalEstimatedWatts / selectedPsuWatts) * 100);

  if (selectedPsuWatts < totalEstimatedWatts) {
    const deficit = totalEstimatedWatts - selectedPsuWatts;
    return {
      breakdown,
      componentTdpSumWatts,
      systemOverheadWatts,
      totalEstimatedWatts,
      recommendedPsuWatts,
      selectedPsuWatts,
      psuMarginWatts,
      psuUtilizationPct,
      psuStatus: 'insufficient',
      alertMessage: `Insufficient PSU capacity: ${selectedPsuWatts}W is ${deficit}W short of your ${totalEstimatedWatts}W peak draw. Upgrade to at least ${recommendedPsuWatts}W.`,
    };
  }

  if (selectedPsuWatts < recommendedPsuWatts || psuUtilizationPct > 85) {
    const threshold85W = Math.round(selectedPsuWatts * 0.85);
    const over85Msg =
      psuUtilizationPct > 85
        ? `Exceeds 85% PSU capacity threshold (${psuUtilizationPct}% load · ${totalEstimatedWatts}W > ${threshold85W}W 85% ceiling): `
        : `Low PSU headroom (${psuUtilizationPct}% load): `;
    return {
      breakdown,
      componentTdpSumWatts,
      systemOverheadWatts,
      totalEstimatedWatts,
      recommendedPsuWatts,
      selectedPsuWatts,
      psuMarginWatts,
      psuUtilizationPct,
      psuStatus: 'tight',
      alertMessage: `${over85Msg}${selectedPsuWatts}W covers sustained draw, but ${recommendedPsuWatts}W+ is recommended for transient GPU spikes.`,
    };
  }

  return {
    breakdown,
    componentTdpSumWatts,
    systemOverheadWatts,
    totalEstimatedWatts,
    recommendedPsuWatts,
    selectedPsuWatts,
    psuMarginWatts,
    psuUtilizationPct,
    psuStatus: 'sufficient',
    alertMessage: `PSU capacity verified: +${psuMarginWatts}W headroom (${psuUtilizationPct}% peak load) with 25%+ ATX 3.1 transient margin.`,
  };
}

export function analyzePcBuild(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  overclockDeltas?: OverclockPowerDeltas
): BuildAnalysis {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const cpu = selection.cpuId ? byId.get(selection.cpuId) : undefined;
  const mb = selection.motherboardId ? byId.get(selection.motherboardId) : undefined;
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const ram = selection.ramId ? byId.get(selection.ramId) : undefined;
  const psu = selection.psuId ? byId.get(selection.psuId) : undefined;
  const pcCase = selection.caseId ? byId.get(selection.caseId) : undefined;

  const selectedParts = [cpu, mb, gpu, ram, psu, pcCase].filter(
    (p): p is HardwareProduct => Boolean(p)
  );

  const totalPriceCents = selectedParts.reduce(
    (sum, part) => sum + getBestOffer(part).totalPriceCents,
    0n
  );
  const combinedMsrpCents = selectedParts.reduce((sum, part) => sum + part.msrpCents, 0n);
  const tierInfo = classifyBuildTier(combinedMsrpCents, selectedParts.length);
  const marketCostTier = classifyMarketCostTier(totalPriceCents, selectedParts.length);
  const powerEstimate = calculatePowerEstimate(selection, catalogue, overclockDeltas);

  const estimatedWatts = powerEstimate.totalEstimatedWatts;
  const recommendedPsuWatts = powerEstimate.recommendedPsuWatts;
  const selectedPsuWatts = powerEstimate.selectedPsuWatts;

  const findings: CompatibilityFinding[] = [];
  const upgradeGuidance: string[] = [];

  // 1. CPU <-> Motherboard socket check
  if (cpu && mb) {
    if (cpu.compatibility.socket === mb.compatibility.socket) {
      findings.push({
        id: 'socket-match',
        category: 'Socket',
        severity: 'pass',
        title: `Socket ${cpu.compatibility.socket} verified`,
        detail: `${cpu.name} seats directly into ${mb.name} (${mb.compatibility.chipset ?? 'compatible chipset'}).`,
      });
    } else {
      findings.push({
        id: 'socket-mismatch',
        category: 'Socket',
        severity: 'error',
        title: `Socket mismatch (${cpu.compatibility.socket} vs ${mb.compatibility.socket})`,
        detail: `${cpu.name} requires Socket ${cpu.compatibility.socket}, but ${mb.name} uses Socket ${mb.compatibility.socket}.`,
      });
    }
  }

  // 2. RAM <-> Motherboard memory standard & speed
  if (ram && mb) {
    if (ram.compatibility.memoryType !== mb.compatibility.memoryType) {
      findings.push({
        id: 'ram-type-mismatch',
        category: 'Memory',
        severity: 'error',
        title: `Memory standard mismatch (${ram.compatibility.memoryType} vs ${mb.compatibility.memoryType})`,
        detail: `${mb.name} supports ${mb.compatibility.memoryType} DIMMs only.`,
      });
    } else if (
      ram.compatibility.memorySpeedMt &&
      mb.compatibility.maxMemorySpeedMt &&
      ram.compatibility.memorySpeedMt > mb.compatibility.maxMemorySpeedMt
    ) {
      findings.push({
        id: 'ram-speed-warning',
        category: 'Memory',
        severity: 'warning',
        title: `RAM rated above motherboard QVL ceiling`,
        detail: `${ram.compatibility.memorySpeedMt} MT/s kit exceeds board rating of ${mb.compatibility.maxMemorySpeedMt} MT/s; manual downclock may be required.`,
      });
    } else {
      findings.push({
        id: 'ram-pass',
        category: 'Memory',
        severity: 'pass',
        title: `${ram.compatibility.memoryType}-${ram.compatibility.memorySpeedMt ?? ''} supported`,
        detail: `Memory specification aligns with ${mb.name} (rated up to ${mb.compatibility.maxMemorySpeedMt ?? 'spec'} MT/s).`,
      });
    }
  }

  // 3. GPU Length & Slot Thickness <-> Case max GPU clearance
  if (gpu && pcCase && gpu.compatibility.gpuLengthMm && pcCase.compatibility.maxGpuLengthMm) {
    const deltaMm = pcCase.compatibility.maxGpuLengthMm - gpu.compatibility.gpuLengthMm;
    if (deltaMm < 0) {
      findings.push({
        id: 'gpu-length-error',
        category: 'Chassis Clearance',
        severity: 'error',
        title: `GPU exceeds chassis clearance by ${Math.abs(deltaMm)} mm`,
        detail: `${gpu.name} is ${gpu.compatibility.gpuLengthMm} mm long, exceeding ${pcCase.name}'s ${pcCase.compatibility.maxGpuLengthMm} mm maximum.`,
      });
    } else if (deltaMm < 25) {
      findings.push({
        id: 'gpu-length-tight',
        category: 'Chassis Clearance',
        severity: 'warning',
        title: `Tight GPU clearance (${deltaMm} mm remaining)`,
        detail: `Fits without a front radiator, but front-mounted AIO cooling will likely collide with the shroud.`,
      });
    } else {
      findings.push({
        id: 'gpu-length-pass',
        category: 'Chassis Clearance',
        severity: 'pass',
        title: `GPU clearance confirmed (${deltaMm} mm margin)`,
        detail: `${gpu.compatibility.gpuLengthMm} mm GPU fits comfortably inside ${pcCase.name} (${pcCase.compatibility.maxGpuLengthMm} mm max).`,
      });
    }

    const gpuSlots = parseGpuSlotThickness(gpu);
    const caseMaxSlots = parseCaseMaxSlotThickness(pcCase);
    if (gpuSlots !== null && caseMaxSlots !== null) {
      if (gpuSlots > caseMaxSlots) {
        findings.push({
          id: 'gpu-slot-error',
          category: 'Chassis Clearance',
          severity: 'error',
          title: `GPU cooler thickness (${gpuSlots}-Slot) exceeds chassis spine (${caseMaxSlots}-Slot max)`,
          detail: `${gpu.name} requires ${gpuSlots} expansion slots, exceeding ${pcCase.name}'s ${caseMaxSlots}-slot thickness envelope.`,
        });
      }
    }
  }

  // 4. Motherboard Form Factor <-> Case Supported Form Factors
  if (mb && pcCase && mb.compatibility.formFactor && pcCase.compatibility.supportedFormFactors) {
    if (pcCase.compatibility.supportedFormFactors.includes(mb.compatibility.formFactor)) {
      findings.push({
        id: 'form-factor-pass',
        category: 'Form Factor',
        severity: 'pass',
        title: `${mb.compatibility.formFactor} mounting supported`,
        detail: `${pcCase.name} includes standoffs for ${pcCase.compatibility.supportedFormFactors.join(', ')}.`,
      });
    } else {
      findings.push({
        id: 'form-factor-error',
        category: 'Form Factor',
        severity: 'error',
        title: `Motherboard form factor incompatible (${mb.compatibility.formFactor})`,
        detail: `${pcCase.name} only supports ${pcCase.compatibility.supportedFormFactors.join(' and ')} boards.`,
      });
    }
  }

  // 5. Power Delivery <-> PSU Wattage
  if (psu && selectedPsuWatts !== null && (cpu || gpu)) {
    if (selectedPsuWatts < estimatedWatts) {
      findings.push({
        id: 'psu-deficit',
        category: 'Power Delivery',
        severity: 'error',
        title: `Insufficient PSU capacity (${selectedPsuWatts}W < ${estimatedWatts}W draw)`,
        detail: `Peak transient load exceeds ${psu.name}. Upgrade to at least ${recommendedPsuWatts}W ATX 3.1.`,
      });
    } else if (selectedPsuWatts < recommendedPsuWatts) {
      findings.push({
        id: 'psu-headroom-warning',
        category: 'Power Delivery',
        severity: 'warning',
        title: `Low PSU headroom (${selectedPsuWatts}W vs ${recommendedPsuWatts}W recommended)`,
        detail: `System boots, but transient GPU spikes will push fan acoustics high. ${recommendedPsuWatts}W+ advised.`,
      });
    } else {
      findings.push({
        id: 'psu-pass',
        category: 'Power Delivery',
        severity: 'pass',
        title: `Power headroom healthy (${selectedPsuWatts}W / ${estimatedWatts}W est.)`,
        detail: `${psu.name} covers sustained load plus 25%+ ATX 3.1 transient margin.`,
      });
    }
  }

  // Upgrade guidance notes
  if (cpu?.compatibility.socket === 'AM5') {
    upgradeGuidance.push('Socket AM5 retains forward drop-in CPU upgrade path through 2027+ Zen revisions.');
  }
  if (gpu && (gpu.compatibility.tdpWatts ?? 0) >= 450 && (!psu || (psu.compatibility.psuWattage ?? 0) < 1000)) {
    upgradeGuidance.push('High-TGP Blackwell GPUs benefit from a native 12V-2x6 1000W+ ATX 3.1 PSU to avoid adapter bend stress.');
  }
  if (mb?.compatibility.pcieVersion === 'PCIe 5.0' && gpu?.compatibility.pcieVersion === 'PCIe 5.0') {
    upgradeGuidance.push('Full PCIe 5.0 x16 lane link negotiated between CPU, board, and GPU.');
  }

  const hasError = findings.some((f) => f.severity === 'error');
  const hasWarning = findings.some((f) => f.severity === 'warning');
  const status =
    selectedParts.length < 2
      ? 'incomplete'
      : hasError
      ? 'incompatible'
      : hasWarning
      ? 'warning'
      : 'compatible';

  const compatibilityScore = calculateCompatibilityScore({
    selectedCoreSlots: selectedParts.length,
    findings,
    selectedPsuWatts,
    estimatedWatts,
    recommendedPsuWatts,
  });

  return {
    status,
    estimatedWatts,
    recommendedPsuWatts,
    selectedPsuWatts,
    totalPriceCents,
    combinedMsrpCents,
    tierInfo,
    marketCostTier,
    compatibilityScore,
    powerEstimate,
    findings,
    upgradeGuidance,
  };
}

export function evaluateUpgradePath(
  currentBuild: PcBuildSelection,
  targetPart: HardwareProduct,
  catalogue: HardwareProduct[]
): UpgradeDelta {
  const currentAnalysis = analyzePcBuild(currentBuild, catalogue);
  const nextBuild: PcBuildSelection = { ...currentBuild };

  switch (targetPart.componentType) {
    case 'cpu':
      nextBuild.cpuId = targetPart.id;
      break;
    case 'gpu':
      nextBuild.gpuId = targetPart.id;
      break;
    case 'motherboard':
      nextBuild.motherboardId = targetPart.id;
      break;
    case 'ram':
      nextBuild.ramId = targetPart.id;
      break;
    case 'psu':
      nextBuild.psuId = targetPart.id;
      break;
    case 'case':
      nextBuild.caseId = targetPart.id;
      break;
    default:
      break;
  }

  const nextAnalysis = analyzePcBuild(nextBuild, catalogue);
  const wattageDelta = nextAnalysis.estimatedWatts - currentAnalysis.estimatedWatts;
  const requiresNewMotherboard = nextAnalysis.findings.some(
    (f) => f.id === 'socket-mismatch' || f.id === 'ram-type-mismatch'
  );
  const requiresNewPsu = nextAnalysis.findings.some(
    (f) => f.id === 'psu-deficit' || f.id === 'psu-headroom-warning'
  );
  const requiresNewCase = nextAnalysis.findings.some(
    (f) => f.id === 'gpu-length-error' || f.id === 'gpu-slot-error' || f.id === 'form-factor-error'
  );

  const blockers: string[] = [];
  if (requiresNewMotherboard) blockers.push('motherboard swap');
  if (requiresNewPsu) blockers.push(`PSU upgrade (>=${nextAnalysis.recommendedPsuWatts}W)`);
  if (requiresNewCase) blockers.push('larger chassis clearance');

  const summary =
    blockers.length === 0
      ? `Drop-in upgrade ready: ${targetPart.name} fits your current rig with ${wattageDelta >= 0 ? `+${wattageDelta}W` : `${wattageDelta}W`} power change.`
      : `Upgrade requires ${blockers.join(', ')} alongside ${targetPart.name}.`;

  const currentScore = currentAnalysis.compatibilityScore.score;
  const projectedScore = nextAnalysis.compatibilityScore.score;
  const scoreDelta = projectedScore - currentScore;

  return {
    wattageDelta,
    priceCostCents: getBestOffer(targetPart).totalPriceCents,
    requiresNewMotherboard,
    requiresNewPsu,
    requiresNewCase,
    currentScore,
    projectedScore,
    scoreDelta,
    projectedGrade: nextAnalysis.compatibilityScore.grade,
    summary,
  };
}

export interface ClearanceDimensionCheck {
  id: string;
  label: string;
  category: 'GPU Length' | 'GPU Slot Thickness' | 'Motherboard Footprint' | 'RAM & Cooler Height';
  componentName: string;
  enclosureName: string;
  measuredValue: number;
  maxAllowedValue: number;
  unit: 'mm' | 'slots';
  margin: number;
  utilizationPct: number;
  status: 'pass' | 'warning' | 'error';
  specSource: string;
  detail: string;
}

export interface ComponentClearanceReport {
  overallStatus: 'verified' | 'tight' | 'conflict' | 'incomplete';
  frontRadiatorMode: boolean;
  checks: ClearanceDimensionCheck[];
  summary: string;
}

export function getSpecValue(product: HardwareProduct | undefined, label: string): string {
  if (!product || !Array.isArray(product.specs)) return '';
  const found = product.specs.find((s) => s.label.toLowerCase() === label.toLowerCase());
  return found ? found.value : '';
}

export function parseGpuSlotThickness(gpu: HardwareProduct): number | null {
  const powerDim = getSpecValue(gpu, 'Power & Dimensions');
  const match = powerDim.match(/(\d+(?:\.\d+)?)\s*-\s*Slot/i);
  if (match) return Number(match[1]);

  for (const highlight of gpu.keyHighlights || []) {
    const hlMatch = highlight.match(/(\d+(?:\.\d+)?)\s*-\s*Slot/i);
    if (hlMatch) return Number(hlMatch[1]);
  }
  return null;
}

export function parseCaseMaxSlotThickness(pcCase: HardwareProduct): number | null {
  const gpuSupport = getSpecValue(pcCase, 'GPU Support');
  const match = gpuSupport.match(/(\d+(?:\.\d+)?)\s*-\s*Slot/i);
  if (match) return Number(match[1]);

  // Mid-tower/full-tower ATX cases with 7-8 PCIe slots support up to 4.0-slot GPUs
  if (pcCase.compatibility?.supportedFormFactors?.includes('ATX')) {
    return 4.0;
  }
  return null;
}

export function parseCaseRadiatorGpuLimitMm(pcCase: HardwareProduct): number | null {
  const gpuSupport = getSpecValue(pcCase, 'GPU Support');
  const radMatch = gpuSupport.match(/\((\d+)\s*mm\s+w\/[^)]*Radiator\)/i);
  if (radMatch) return Number(radMatch[1]);

  if (pcCase.compatibility?.maxGpuLengthMm) {
    // Standard 30mm radiator + 25mm fan reduces front clearance if front-mounted, or 33mm nominal
    return pcCase.compatibility.maxGpuLengthMm - 33;
  }
  return null;
}

export function parseRamModuleHeightMm(ram: HardwareProduct): number | null {
  const heightSpec = getSpecValue(ram, 'Module Height');
  const match = heightSpec.match(/(\d+(?:\.\d+)?)\s*mm/i);
  if (match) return Number(match[1]);

  for (const highlight of ram.keyHighlights || []) {
    const hlMatch = highlight.match(/(\d+(?:\.\d+)?)\s*mm/i);
    if (hlMatch) return Number(hlMatch[1]);
  }
  return null;
}

export function parseCaseMaxCoolerHeightMm(pcCase: HardwareProduct): number | null {
  const radSupport = getSpecValue(pcCase, 'Radiator Support');
  const match = radSupport.match(/(\d+)\s*mm\s+Air\s+Cooler/i);
  if (match) return Number(match[1]);

  // SFF sandwich enclosures default to ~70mm low-profile air cooler envelope
  if (pcCase.compatibility?.maxGpuLengthMm && pcCase.compatibility.maxGpuLengthMm <= 330) {
    return 70;
  }
  return 170;
}

export function parseBoardDimensionsMm(mb: HardwareProduct): { lengthMm: number; widthMm: number } {
  const ffSpec = getSpecValue(mb, 'Form Factor');
  const match = ffSpec.match(/(\d+)\s*mm\s*x\s*(\d+)\s*mm/i);
  if (match) {
    return { lengthMm: Number(match[1]), widthMm: Number(match[2]) };
  }
  const ff = mb.compatibility?.formFactor;
  if (ff === 'Mini-ITX') return { lengthMm: 170, widthMm: 170 };
  if (ff === 'Micro-ATX') return { lengthMm: 244, widthMm: 244 };
  return { lengthMm: 305, widthMm: 244 };
}

export function validateComponentClearance(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  options?: { frontRadiatorInstalled?: boolean }
): ComponentClearanceReport {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const pcCase = selection.caseId ? byId.get(selection.caseId) : undefined;
  const mb = selection.motherboardId ? byId.get(selection.motherboardId) : undefined;
  const ram = selection.ramId ? byId.get(selection.ramId) : undefined;

  const frontRadiatorMode = Boolean(options?.frontRadiatorInstalled);
  const checks: ClearanceDimensionCheck[] = [];

  // 1. GPU Length vs. Case Internal Max Length
  if (gpu && pcCase && gpu.compatibility.gpuLengthMm && pcCase.compatibility.maxGpuLengthMm) {
    const rawCaseMax = pcCase.compatibility.maxGpuLengthMm;
    const radCaseMax = parseCaseRadiatorGpuLimitMm(pcCase) ?? rawCaseMax;
    const effectiveMaxMm = frontRadiatorMode ? radCaseMax : rawCaseMax;
    const gpuLenMm = gpu.compatibility.gpuLengthMm;
    const margin = effectiveMaxMm - gpuLenMm;
    const utilizationPct = Math.min(140, Math.round((gpuLenMm / effectiveMaxMm) * 100));

    const status: 'pass' | 'warning' | 'error' =
      margin < 0 ? 'error' : margin < 25 ? 'warning' : 'pass';

    const gpuDimSpec = getSpecValue(gpu, 'Power & Dimensions') || `${gpuLenMm} mm Length`;
    const caseGpuSpec = getSpecValue(pcCase, 'GPU Support') || `Up to ${rawCaseMax} mm Length`;

    checks.push({
      id: 'clearance-gpu-length',
      label: frontRadiatorMode
        ? 'GPU Length vs. Chassis Bay (w/ Front 360mm Radiator)'
        : 'GPU Length vs. Case Internal Bay',
      category: 'GPU Length',
      componentName: gpu.name,
      enclosureName: pcCase.name,
      measuredValue: gpuLenMm,
      maxAllowedValue: effectiveMaxMm,
      unit: 'mm',
      margin,
      utilizationPct,
      status,
      specSource: `GPU: "${gpuDimSpec}" • Case: "${caseGpuSpec}"`,
      detail:
        margin < 0
          ? `Physical collision: ${gpu.name} (${gpuLenMm} mm) exceeds ${pcCase.name} internal clearance (${effectiveMaxMm} mm) by ${Math.abs(margin)} mm.`
          : margin < 25
          ? `Tight fit: ${margin} mm front shroud margin remaining inside ${pcCase.name} (${gpuLenMm} mm / ${effectiveMaxMm} mm).`
          : `Verified clearance: ${margin} mm physical air gap between ${gpu.name} shroud (${gpuLenMm} mm) and ${pcCase.name} front intake (${effectiveMaxMm} mm limit).`,
    });
  }

  // 2. GPU Slot Thickness vs. Chassis Expansion Slot Capacity
  if (gpu && pcCase) {
    const gpuSlots = parseGpuSlotThickness(gpu);
    const caseMaxSlots = parseCaseMaxSlotThickness(pcCase);
    if (gpuSlots !== null && caseMaxSlots !== null) {
      const margin = Number((caseMaxSlots - gpuSlots).toFixed(2));
      const utilizationPct = Math.min(140, Math.round((gpuSlots / caseMaxSlots) * 100));
      const status: 'pass' | 'warning' | 'error' =
        margin < 0 ? 'error' : margin < 0.5 ? 'warning' : 'pass';

      checks.push({
        id: 'clearance-gpu-slots',
        label: 'GPU Cooler Thickness vs. Chassis Slot Envelope',
        category: 'GPU Slot Thickness',
        componentName: gpu.name,
        enclosureName: pcCase.name,
        measuredValue: gpuSlots,
        maxAllowedValue: caseMaxSlots,
        unit: 'slots',
        margin,
        utilizationPct,
        status,
        specSource: `GPU: "${getSpecValue(gpu, 'Power & Dimensions') || `${gpuSlots}-Slot`}" • Case: "${getSpecValue(pcCase, 'GPU Support') || `${caseMaxSlots}-Slot max`}"`,
        detail:
          margin < 0
            ? `Heatsink interference: ${gpu.name} uses a ${gpuSlots}-Slot cooler, exceeding ${pcCase.name}'s ${caseMaxSlots}-Slot spine limit by ${Math.abs(margin)} slots.`
            : margin < 0.5
            ? `Close side-panel proximity: ${gpuSlots}-Slot cooler leaves ${margin} slots of breathing room before the mesh panel.`
            : `Ample intake breathing room: ${gpuSlots}-Slot cooler sits well inside ${pcCase.name}'s ${caseMaxSlots}-Slot envelope (+${margin} slots free).`,
      });
    }
  }

  // 3. Motherboard Footprint vs. Case Standoff Bay
  if (mb && pcCase) {
    const boardDims = parseBoardDimensionsMm(mb);
    const supported = pcCase.compatibility.supportedFormFactors || [];
    const maxBoardLengthMm = supported.includes('ATX')
      ? 305
      : supported.includes('Micro-ATX')
      ? 244
      : 170;
    const isSupported = mb.compatibility.formFactor
      ? supported.includes(mb.compatibility.formFactor)
      : boardDims.lengthMm <= maxBoardLengthMm;

    const margin = maxBoardLengthMm - boardDims.lengthMm;
    const utilizationPct = Math.min(140, Math.round((boardDims.lengthMm / maxBoardLengthMm) * 100));
    const status: 'pass' | 'warning' | 'error' = isSupported ? 'pass' : 'error';

    checks.push({
      id: 'clearance-motherboard-footprint',
      label: 'Motherboard PCB Footprint vs. Standoff Tray',
      category: 'Motherboard Footprint',
      componentName: mb.name,
      enclosureName: pcCase.name,
      measuredValue: boardDims.lengthMm,
      maxAllowedValue: maxBoardLengthMm,
      unit: 'mm',
      margin,
      utilizationPct,
      status,
      specSource: `Board: "${getSpecValue(mb, 'Form Factor') || mb.compatibility.formFactor}" • Case: "${getSpecValue(pcCase, 'Motherboard Support') || supported.join(', ')}"`,
      detail: isSupported
        ? `${mb.name} (${boardDims.lengthMm} × ${boardDims.widthMm} mm ${mb.compatibility.formFactor}) aligns with ${pcCase.name} standoff tray (${maxBoardLengthMm} mm vertical capacity).`
        : `Tray overflow: ${mb.name} (${boardDims.lengthMm} × ${boardDims.widthMm} mm ${mb.compatibility.formFactor}) exceeds ${pcCase.name}'s ${maxBoardLengthMm} mm standoff tray (${supported.join(', ')} only).`,
    });
  }

  // 4. RAM Module Height vs. Dual-Tower Air Cooler Overhang (38mm standard clearance ceiling)
  if (ram) {
    const ramHeightMm = parseRamModuleHeightMm(ram);
    if (ramHeightMm !== null) {
      const coolerFanClearanceMm = 38;
      const margin = coolerFanClearanceMm - ramHeightMm;
      const utilizationPct = Math.min(140, Math.round((ramHeightMm / coolerFanClearanceMm) * 100));
      const status: 'pass' | 'warning' | 'error' =
        margin < 0 ? 'warning' : 'pass';
      const caseCoolerHeight = pcCase ? parseCaseMaxCoolerHeightMm(pcCase) : 185;
      const caseRadSupport = getSpecValue(pcCase, 'Radiator Support');

      checks.push({
        id: 'clearance-ram-height',
        label: 'DIMM Heatspreader Height vs. Air Cooler Overhang',
        category: 'RAM & Cooler Height',
        componentName: ram.name,
        enclosureName: pcCase ? `${pcCase.name} (${caseCoolerHeight}mm Tower Envelope)` : 'Standard Dual-Tower Cooler',
        measuredValue: ramHeightMm,
        maxAllowedValue: coolerFanClearanceMm,
        unit: 'mm',
        margin,
        utilizationPct,
        status,
        specSource: `RAM: "${getSpecValue(ram, 'Module Height') || `${ramHeightMm} mm`}"${caseRadSupport ? ` • Case: "${caseRadSupport}"` : ''}`,
        detail:
          margin >= 0
            ? `Low-profile ${ramHeightMm} mm DIMM heatspreader clears dual-tower front fan overhangs (${coolerFanClearanceMm} mm envelope, +${margin} mm margin).`
            : `${ramHeightMm} mm DIMM exceeds ${coolerFanClearanceMm} mm dual-tower front fan clearance; front fan must be shifted upward by ${Math.abs(margin)} mm.`,
      });
    }
  }

  const hasError = checks.some((c) => c.status === 'error');
  const hasWarning = checks.some((c) => c.status === 'warning');
  const overallStatus: ComponentClearanceReport['overallStatus'] =
    checks.length === 0
      ? 'incomplete'
      : hasError
      ? 'conflict'
      : hasWarning
      ? 'tight'
      : 'verified';

  const summary =
    overallStatus === 'incomplete'
      ? 'Select a GPU, Motherboard, or RAM alongside an Enclosure to validate physical millimeter clearances.'
      : overallStatus === 'conflict'
      ? `Physical interference detected across ${checks.filter((c) => c.status === 'error').length} dimension check(s). Inspect highlighted millimeter/slot rulers below.`
      : overallStatus === 'tight'
      ? 'Components fit within physical chassis boundaries, but at least one clearance envelope has tight margin (<25 mm).'
      : `All ${checks.length} physical dimensions (GPU length, slot thickness, PCB footprint, and DIMM profile) verified against catalogue specifications.`;

  return {
    overallStatus,
    frontRadiatorMode,
    checks,
    summary,
  };
}

