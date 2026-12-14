import type { HardwareProduct } from '../types/hardware.ts';

export type OverclockPresetId = 'eco' | 'stock' | 'performance' | 'extreme';

export interface OverclockSettings {
  preset: OverclockPresetId;
  coreOffsetMhz: number;
  voltageOffsetMv: number; // CPU mV offset (-100 to +100) or GPU mV offset (-75 to +75)
  memoryOffsetMhz: number; // GPU VRAM MHz offset (0 to 1500), 0 for CPU
  powerLimitPct: number; // 70 to 125
}

export type ThermalRiskLevel = 'efficient' | 'balanced' | 'warm' | 'extreme';

export interface OverclockTelemetry {
  isSupported: boolean;
  componentKind: 'cpu' | 'gpu' | 'other';
  stockBoostGhz: number;
  effectiveBoostGhz: number;
  clockDeltaMhz: number;
  stockPowerWatts: number;
  estimatedPowerWatts: number;
  powerDeltaWatts: number;
  powerDeltaPct: number;
  estimatedPerfGainPct: number;
  projectedBenchmarkIndex: number;
  estimatedTempC: number;
  efficiencyDeltaPct: number;
  riskLevel: ThermalRiskLevel;
  riskLabel: string;
  coolingAdvice: string;
}

export interface OverclockBounds {
  minCoreMhz: number;
  maxCoreMhz: number;
  minVoltageMv: number;
  maxVoltageMv: number;
  minMemoryMhz: number;
  maxMemoryMhz: number;
  minPowerPct: number;
  maxPowerPct: number;
}

export function isOverclockableProduct(product: HardwareProduct): boolean {
  return (
    product.category === 'component' &&
    (product.componentType === 'cpu' || product.componentType === 'gpu')
  );
}

export function getOverclockBounds(kind: 'cpu' | 'gpu'): OverclockBounds {
  if (kind === 'cpu') {
    return {
      minCoreMhz: -300,
      maxCoreMhz: 450,
      minVoltageMv: -100,
      maxVoltageMv: 100,
      minMemoryMhz: 0,
      maxMemoryMhz: 0,
      minPowerPct: 65,
      maxPowerPct: 125,
    };
  }
  return {
    minCoreMhz: -200,
    maxCoreMhz: 320,
    minVoltageMv: -75,
    maxVoltageMv: 75,
    minMemoryMhz: 0,
    maxMemoryMhz: 1500,
    minPowerPct: 70,
    maxPowerPct: 120,
  };
}

export function getOverclockPreset(
  kind: 'cpu' | 'gpu',
  preset: OverclockPresetId
): OverclockSettings {
  if (kind === 'cpu') {
    switch (preset) {
      case 'eco':
        return {
          preset: 'eco',
          coreOffsetMhz: -150,
          voltageOffsetMv: -65,
          memoryOffsetMhz: 0,
          powerLimitPct: 75,
        };
      case 'performance':
        return {
          preset: 'performance',
          coreOffsetMhz: 200,
          voltageOffsetMv: -20,
          memoryOffsetMhz: 0,
          powerLimitPct: 110,
        };
      case 'extreme':
        return {
          preset: 'extreme',
          coreOffsetMhz: 375,
          voltageOffsetMv: 55,
          memoryOffsetMhz: 0,
          powerLimitPct: 125,
        };
      default:
        return {
          preset: 'stock',
          coreOffsetMhz: 0,
          voltageOffsetMv: 0,
          memoryOffsetMhz: 0,
          powerLimitPct: 100,
        };
    }
  }

  switch (preset) {
    case 'eco':
      return {
        preset: 'eco',
        coreOffsetMhz: -75,
        voltageOffsetMv: -55,
        memoryOffsetMhz: 250,
        powerLimitPct: 78,
      };
    case 'performance':
      return {
        preset: 'performance',
        coreOffsetMhz: 165,
        voltageOffsetMv: 15,
        memoryOffsetMhz: 750,
        powerLimitPct: 108,
      };
    case 'extreme':
      return {
        preset: 'extreme',
        coreOffsetMhz: 285,
        voltageOffsetMv: 55,
        memoryOffsetMhz: 1300,
        powerLimitPct: 120,
      };
    default:
      return {
        preset: 'stock',
        coreOffsetMhz: 0,
        voltageOffsetMv: 0,
        memoryOffsetMhz: 0,
        powerLimitPct: 100,
      };
  }
}

export function getDefaultStockBoostGhz(product: HardwareProduct): number {
  const combinedSpecText = [
    ...product.specs.map((s) => `${s.label} ${s.value}`),
    ...product.keyHighlights,
  ].join(' ');
  const matches = Array.from(combinedSpecText.matchAll(/(\d\.\d{1,2})\s*GHz/gi)).map((m) =>
    Number(m[1])
  );
  if (matches.length > 0) {
    return Math.max(...matches);
  }
  return product.componentType === 'cpu' ? 5.2 : 2.6;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes realistic overclocking telemetry (effective clock, dynamic power draw,
 * thermal headroom, and performance delta) for a CPU or GPU using voltage-frequency
 * scaling (P ~ V^2 * f) capped by the configured power limit.
 */
export function calculateOverclockTelemetry(
  product: HardwareProduct,
  settings: OverclockSettings
): OverclockTelemetry {
  if (!isOverclockableProduct(product)) {
    const baseW = product.compatibility.tdpWatts ?? 0;
    return {
      isSupported: false,
      componentKind: 'other',
      stockBoostGhz: 0,
      effectiveBoostGhz: 0,
      clockDeltaMhz: 0,
      stockPowerWatts: baseW,
      estimatedPowerWatts: baseW,
      powerDeltaWatts: 0,
      powerDeltaPct: 0,
      estimatedPerfGainPct: 0,
      projectedBenchmarkIndex: product.baselineScore,
      estimatedTempC: 60,
      efficiencyDeltaPct: 0,
      riskLevel: 'balanced',
      riskLabel: 'Stock Profile',
      coolingAdvice: 'Manual frequency tuning is available for desktop CPUs and GPUs.',
    };
  }

  const kind: 'cpu' | 'gpu' = product.componentType === 'cpu' ? 'cpu' : 'gpu';
  const bounds = getOverclockBounds(kind);
  const coreOffsetMhz = clamp(settings.coreOffsetMhz, bounds.minCoreMhz, bounds.maxCoreMhz);
  const voltageOffsetMv = clamp(settings.voltageOffsetMv, bounds.minVoltageMv, bounds.maxVoltageMv);
  const memoryOffsetMhz = clamp(settings.memoryOffsetMhz, bounds.minMemoryMhz, bounds.maxMemoryMhz);
  const powerLimitPct = clamp(settings.powerLimitPct, bounds.minPowerPct, bounds.maxPowerPct);

  const stockBoostGhz = getDefaultStockBoostGhz(product);
  const stockPowerWatts = product.compatibility.tdpWatts ?? (kind === 'cpu' ? 125 : 320);
  const nominalVoltageMv = kind === 'cpu' ? 1220 : 1025;

  const isStock =
    coreOffsetMhz === 0 &&
    voltageOffsetMv === 0 &&
    memoryOffsetMhz === 0 &&
    powerLimitPct === 100;

  if (isStock) {
    const baseTemp = kind === 'cpu' ? 74 : 67;
    return {
      isSupported: true,
      componentKind: kind,
      stockBoostGhz,
      effectiveBoostGhz: stockBoostGhz,
      clockDeltaMhz: 0,
      stockPowerWatts,
      estimatedPowerWatts: stockPowerWatts,
      powerDeltaWatts: 0,
      powerDeltaPct: 0,
      estimatedPerfGainPct: 0,
      projectedBenchmarkIndex: product.baselineScore,
      estimatedTempC: baseTemp,
      efficiencyDeltaPct: 0,
      riskLevel: 'balanced',
      riskLabel: 'Factory Spec',
      coolingAdvice:
        kind === 'cpu'
          ? 'Stock thermal curve validated for standard dual-tower air or 240mm AIO.'
          : 'Factory fan curve maintains low acoustics within reference thermal envelope.',
    };
  }

  // Frequency scaling & power limit throttling behavior
  const rawBoostGhz = Math.max(1.2, stockBoostGhz + coreOffsetMhz / 1000);
  const powerRatioLimit = powerLimitPct / 100;
  // If user drops power limit strongly while pushing clocks, effective boost pulls back slightly
  const powerThrottleFactor = powerRatioLimit < 0.9 ? 0.94 + (powerRatioLimit - 0.7) * 0.3 : 1;
  const effectiveBoostGhz = Math.round(rawBoostGhz * powerThrottleFactor * 100) / 100;
  const clockDeltaMhz = Math.round((effectiveBoostGhz - stockBoostGhz) * 1000);

  // Physics-inspired dynamic power: P ~ (V/V0)^2 * (f/f0) + memory overhead, constrained by power limit
  const freqRatio = effectiveBoostGhz / stockBoostGhz;
  const voltageRatio = (nominalVoltageMv + voltageOffsetMv) / nominalVoltageMv;
  const vramWattFactor = kind === 'gpu' ? (memoryOffsetMhz / 1500) * 0.06 : 0;

  const unconstrainedRatio = freqRatio * voltageRatio * voltageRatio + vramWattFactor;
  // Power limit smoothly caps peak draw while allowing modest transient overshoot if overvolted
  const maxAllowedRatio = powerRatioLimit + (voltageOffsetMv > 30 ? 0.04 : 0);
  const finalPowerRatio = clamp(
    unconstrainedRatio * 0.65 + powerRatioLimit * 0.35,
    bounds.minPowerPct / 100,
    Math.max(powerRatioLimit, maxAllowedRatio)
  );
  const estimatedPowerWatts = Math.round(stockPowerWatts * finalPowerRatio);
  const powerDeltaWatts = estimatedPowerWatts - stockPowerWatts;
  const powerDeltaPct = Math.round((powerDeltaWatts / stockPowerWatts) * 1000) / 10;

  // Performance gain combines core clock scaling + memory bandwidth scaling (for GPU) + power headroom
  const coreGainPct = ((effectiveBoostGhz - stockBoostGhz) / stockBoostGhz) * (kind === 'cpu' ? 92 : 85);
  const memGainPct = kind === 'gpu' ? (memoryOffsetMhz / 1500) * 4.5 : 0;
  const undervoltBonusPct = voltageOffsetMv < 0 && coreOffsetMhz >= 0 ? Math.min(2.2, Math.abs(voltageOffsetMv) * 0.025) : 0;
  const estimatedPerfGainPct = Math.round((coreGainPct + memGainPct + undervoltBonusPct) * 10) / 10;
  const projectedBenchmarkIndex = Math.max(
    100,
    Math.round(product.baselineScore * (1 + estimatedPerfGainPct / 100))
  );

  // Thermal model
  const baseTemp = kind === 'cpu' ? 74 : 67;
  const thermalDelta =
    (powerDeltaWatts / Math.max(80, stockPowerWatts)) * (kind === 'cpu' ? 28 : 22) +
    (voltageOffsetMv > 0 ? voltageOffsetMv * 0.09 : voltageOffsetMv * 0.06);
  const estimatedTempC = Math.round(clamp(baseTemp + thermalDelta, 44, 98));

  // Performance per watt delta
  const stockPerfPerWatt = 1;
  const newPerfPerWatt = (1 + estimatedPerfGainPct / 100) / Math.max(0.5, estimatedPowerWatts / stockPowerWatts);
  const efficiencyDeltaPct = Math.round(((newPerfPerWatt - stockPerfPerWatt) / stockPerfPerWatt) * 1000) / 10;

  let riskLevel: ThermalRiskLevel;
  let riskLabel: string;
  let coolingAdvice: string;

  if (estimatedTempC >= 89 || powerDeltaPct >= 20 || voltageOffsetMv >= 55) {
    riskLevel = 'extreme';
    riskLabel = 'Extreme Thermal Load';
    coolingAdvice =
      kind === 'cpu'
        ? 'Requires 360mm AIO or custom liquid loop with high static-pressure fans; validate AVX stability.'
        : 'Requires aggressive 75%+ fan curve and high-airflow mesh chassis; verify PSU transient headroom.';
  } else if (estimatedTempC >= 80 || powerDeltaPct >= 10) {
    riskLevel = 'warm';
    riskLabel = 'Performance OC';
    coolingAdvice =
      kind === 'cpu'
        ? 'Recommended 280mm/360mm AIO or flagship dual-tower air cooler for sustained all-core boosts.'
        : 'Pair with strong front-intake case airflow; expect +3 to +5 dBA fan acoustics under load.';
  } else if (powerDeltaWatts <= -10) {
    riskLevel = 'efficient';
    riskLabel = 'Cool & Efficient';
    coolingAdvice =
      'Lower Vcore / power limit drops fan RPM and thermal output while preserving near-stock responsiveness.';
  } else {
    riskLevel = 'balanced';
    riskLabel = 'Daily Stable';
    coolingAdvice =
      'Clean daily-driver tuning envelope with safe voltage margins and quiet acoustic profile.';
  }

  return {
    isSupported: true,
    componentKind: kind,
    stockBoostGhz,
    effectiveBoostGhz,
    clockDeltaMhz,
    stockPowerWatts,
    estimatedPowerWatts,
    powerDeltaWatts,
    powerDeltaPct,
    estimatedPerfGainPct,
    projectedBenchmarkIndex,
    estimatedTempC,
    efficiencyDeltaPct,
    riskLevel,
    riskLabel,
    coolingAdvice,
  };
}
