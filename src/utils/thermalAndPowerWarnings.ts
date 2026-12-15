import type { HardwareProduct, PcBuildSelection } from '../types/hardware';
import {
  calculatePowerEstimate,
  getSpecValue,
  parseCaseMaxCoolerHeightMm,
  parseCaseMaxSlotThickness,
  parseGpuSlotThickness,
  type OverclockPowerDeltas,
  type PowerEstimateSummary,
} from './compatibility';

export type CoolerProfileId =
  | 'stock-low-profile-95w'
  | 'single-tower-180w'
  | 'dual-tower-250w'
  | 'aio-240mm-280w'
  | 'aio-360mm-360w';

export interface CoolerProfile {
  id: CoolerProfileId;
  name: string;
  shortLabel: string;
  kind: 'air' | 'aio';
  maxTdpWatts: number;
  heightMm: number;
  radiatorSizeMm: number | null;
  fanConfig: string;
}

export const COOLER_PROFILES: CoolerProfile[] = [
  {
    id: 'stock-low-profile-95w',
    name: 'Low-Profile Top-Down 65mm Air Cooler',
    shortLabel: 'Low-Profile Air (95W)',
    kind: 'air',
    maxTdpWatts: 95,
    heightMm: 65,
    radiatorSizeMm: null,
    fanConfig: '1× 92mm slim PWM',
  },
  {
    id: 'single-tower-180w',
    name: 'Single-Tower 4-Heatpipe 120mm Air Cooler',
    shortLabel: 'Single-Tower Air (180W)',
    kind: 'air',
    maxTdpWatts: 180,
    heightMm: 155,
    radiatorSizeMm: null,
    fanConfig: '1× 120mm FDB PWM',
  },
  {
    id: 'dual-tower-250w',
    name: 'Dual-Tower 7-Heatpipe 140mm Air Cooler',
    shortLabel: 'Dual-Tower Air (250W)',
    kind: 'air',
    maxTdpWatts: 250,
    heightMm: 165,
    radiatorSizeMm: null,
    fanConfig: '2× 140mm Push-Pull',
  },
  {
    id: 'aio-240mm-280w',
    name: '240mm Closed-Loop Liquid AIO Cooler',
    shortLabel: '240mm Liquid AIO (280W)',
    kind: 'aio',
    maxTdpWatts: 280,
    heightMm: 55,
    radiatorSizeMm: 240,
    fanConfig: '2× 120mm High-Static',
  },
  {
    id: 'aio-360mm-360w',
    name: '360mm High-Static Liquid AIO Cooler',
    shortLabel: '360mm Liquid AIO (360W)',
    kind: 'aio',
    maxTdpWatts: 360,
    heightMm: 58,
    radiatorSizeMm: 360,
    fanConfig: '3× 120mm LCP Radiators',
  },
];

export function getCoolerProfile(id?: CoolerProfileId): CoolerProfile {
  return (
    COOLER_PROFILES.find((c) => c.id === id) ??
    COOLER_PROFILES.find((c) => c.id === 'dual-tower-250w')!
  );
}

export interface ThermalWarningAlert {
  id: string;
  severity: 'critical' | 'warning' | 'pass';
  component: 'CPU Cooler' | 'Chassis Airflow' | 'GPU Thermal Bay' | 'Cooler Fitment';
  title: string;
  detail: string;
  recommendation: string;
}

export interface ThermalWarningReport {
  status: 'optimal' | 'elevated' | 'throttling_risk' | 'incomplete';
  throttlingRisk: boolean;
  coolerProfile: CoolerProfile;
  cpuName: string | null;
  gpuName: string | null;
  caseName: string | null;
  cpuEffectiveTdpWatts: number;
  gpuEffectiveTdpWatts: number;
  combinedHeatLoadWatts: number;
  coolerRatedTdpWatts: number;
  caseExhaustCapacityWatts: number;
  cpuCoolerUtilizationPct: number;
  chassisThermalUtilizationPct: number;
  cpuThermalMarginWatts: number;
  chassisThermalMarginWatts: number;
  estimatedCpuPeakTempC: number;
  estimatedGpuPeakTempC: number;
  estimatedThrottleLossPct: number;
  coolerPhysicalConflict: string | null;
  headline: string;
  summary: string;
  alerts: ThermalWarningAlert[];
}

export function parseCaseMaxRadiatorMm(pcCase: HardwareProduct | undefined): number {
  if (!pcCase) return 360;
  const radSpec = getSpecValue(pcCase, 'Radiator Support');
  if (/420\s*mm/i.test(radSpec)) return 420;
  if (/360\s*mm/i.test(radSpec)) return 360;
  if (/280\s*mm/i.test(radSpec)) return 280;
  if (/240\s*mm/i.test(radSpec)) return 240;
  if (pcCase.compatibility.maxGpuLengthMm && pcCase.compatibility.maxGpuLengthMm <= 330) {
    return 240;
  }
  return 360;
}

export function computeCaseExhaustCapacityWatts(
  pcCase: HardwareProduct | undefined,
  frontRadiatorInstalled = false
): number {
  if (!pcCase) return 750;
  const maxRad = parseCaseMaxRadiatorMm(pcCase);
  const maxGpuLen = pcCase.compatibility.maxGpuLengthMm ?? 360;
  const supportsAtx = pcCase.compatibility.supportedFormFactors?.includes('ATX') ?? false;

  // Base exhaust envelope determined by chassis internal volume, mesh intake, and max radiator support
  let baseCap = 650;
  if (supportsAtx && maxRad >= 360 && maxGpuLen >= 380) {
    baseCap = 920; // Full/Mid-tower high-airflow mesh (e.g. Fractal North XL)
  } else if (supportsAtx) {
    baseCap = 780;
  } else if (maxGpuLen <= 330) {
    baseCap = 580; // Compact SFF sandwich enclosure (e.g. FormD T1 / Compact Mesh SFF)
  }

  // Front-mounted radiator pre-heats intake air into the chassis by ~45W equivalent capacity
  if (frontRadiatorInstalled) {
    baseCap -= 45;
  }

  return Math.max(420, baseCap);
}

export function evaluateThermalWarningSystem(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  options?: {
    coolerProfileId?: CoolerProfileId;
    overclockDeltas?: OverclockPowerDeltas;
    frontRadiatorInstalled?: boolean;
  }
): ThermalWarningReport {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const cpu = selection.cpuId ? byId.get(selection.cpuId) : undefined;
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const pcCase = selection.caseId ? byId.get(selection.caseId) : undefined;

  const coolerProfile = getCoolerProfile(options?.coolerProfileId);
  const frontRad = Boolean(options?.frontRadiatorInstalled);

  const cpuBaseWatts = cpu ? cpu.compatibility.tdpWatts ?? 105 : 0;
  const cpuOcDelta = cpu ? Math.round(options?.overclockDeltas?.cpuDeltaWatts ?? 0) : 0;
  const cpuEffectiveTdpWatts = cpu ? Math.max(35, cpuBaseWatts + cpuOcDelta) : 0;

  const gpuBaseWatts = gpu ? gpu.compatibility.tdpWatts ?? 200 : 0;
  const gpuOcDelta = gpu ? Math.round(options?.overclockDeltas?.gpuDeltaWatts ?? 0) : 0;
  const gpuEffectiveTdpWatts = gpu ? Math.max(75, gpuBaseWatts + gpuOcDelta) : 0;

  const combinedHeatLoadWatts = cpuEffectiveTdpWatts + gpuEffectiveTdpWatts;
  const coolerRatedTdpWatts = coolerProfile.maxTdpWatts;
  const caseExhaustCapacityWatts = computeCaseExhaustCapacityWatts(pcCase, frontRad);

  if (!cpu && !gpu) {
    return {
      status: 'incomplete',
      throttlingRisk: false,
      coolerProfile,
      cpuName: null,
      gpuName: null,
      caseName: pcCase?.name ?? null,
      cpuEffectiveTdpWatts: 0,
      gpuEffectiveTdpWatts: 0,
      combinedHeatLoadWatts: 0,
      coolerRatedTdpWatts,
      caseExhaustCapacityWatts,
      cpuCoolerUtilizationPct: 0,
      chassisThermalUtilizationPct: 0,
      cpuThermalMarginWatts: coolerRatedTdpWatts,
      chassisThermalMarginWatts: caseExhaustCapacityWatts,
      estimatedCpuPeakTempC: 40,
      estimatedGpuPeakTempC: 40,
      estimatedThrottleLossPct: 0,
      coolerPhysicalConflict: null,
      headline: 'Select a CPU or GPU to run thermal throttling analysis',
      summary: 'Thermal warning engine compares CPU & GPU TDP against cooler dissipation and case airflow capacity.',
      alerts: [],
    };
  }

  const cpuCoolerUtilizationPct =
    cpuEffectiveTdpWatts > 0
      ? Math.round((cpuEffectiveTdpWatts / coolerRatedTdpWatts) * 100)
      : 0;
  const chassisThermalUtilizationPct =
    combinedHeatLoadWatts > 0
      ? Math.round((combinedHeatLoadWatts / caseExhaustCapacityWatts) * 100)
      : 0;

  const cpuThermalMarginWatts = coolerRatedTdpWatts - cpuEffectiveTdpWatts;
  const chassisThermalMarginWatts = caseExhaustCapacityWatts - combinedHeatLoadWatts;

  const alerts: ThermalWarningAlert[] = [];
  let coolerPhysicalConflict: string | null = null;

  // 1. Check physical compatibility between selected cooler and selected case
  if (pcCase) {
    const maxAirHeightMm = parseCaseMaxCoolerHeightMm(pcCase) ?? 170;
    const maxRadMm = parseCaseMaxRadiatorMm(pcCase);

    if (coolerProfile.kind === 'air' && coolerProfile.heightMm > maxAirHeightMm) {
      coolerPhysicalConflict = `${coolerProfile.name} (${coolerProfile.heightMm}mm tall) exceeds ${pcCase.name}'s ${maxAirHeightMm}mm CPU cooler height ceiling.`;
      alerts.push({
        id: 'cooler-height-conflict',
        severity: 'critical',
        component: 'Cooler Fitment',
        title: `Air cooler height conflict (${coolerProfile.heightMm}mm > ${maxAirHeightMm}mm case limit)`,
        detail: coolerPhysicalConflict,
        recommendation: `Switch to a 240mm Liquid AIO or a low-profile cooler (≤${maxAirHeightMm}mm), or select a mid/full-tower case like Fractal North XL.`,
      });
    } else if (
      coolerProfile.kind === 'aio' &&
      coolerProfile.radiatorSizeMm &&
      coolerProfile.radiatorSizeMm > maxRadMm
    ) {
      coolerPhysicalConflict = `${coolerProfile.name} (${coolerProfile.radiatorSizeMm}mm radiator) exceeds ${pcCase.name}'s ${maxRadMm}mm maximum radiator mount.`;
      alerts.push({
        id: 'cooler-radiator-conflict',
        severity: 'critical',
        component: 'Cooler Fitment',
        title: `Radiator mount conflict (${coolerProfile.radiatorSizeMm}mm AIO > ${maxRadMm}mm bay)`,
        detail: coolerPhysicalConflict,
        recommendation: `Select a ${maxRadMm}mm AIO cooler or upgrade the chassis to a 360mm/420mm-capable enclosure.`,
      });
    }
  }

  // 2. Check CPU TDP vs Cooler TDP dissipation capacity
  if (cpu) {
    if (cpuEffectiveTdpWatts > coolerRatedTdpWatts) {
      const deficitW = cpuEffectiveTdpWatts - coolerRatedTdpWatts;
      alerts.push({
        id: 'cpu-cooler-throttling',
        severity: 'critical',
        component: 'CPU Cooler',
        title: `CPU Thermal Throttling Risk: ${cpuEffectiveTdpWatts}W TDP exceeds ${coolerRatedTdpWatts}W cooler limit (+${deficitW}W deficit)`,
        detail: `${cpu.name} (${cpuEffectiveTdpWatts}W peak package heat load) overwhelms ${coolerProfile.name} (${coolerRatedTdpWatts}W max dissipation), forcing TJMax (95-100°C) frequency downclocking under sustained multi-core load.`,
        recommendation:
          cpuEffectiveTdpWatts > 250
            ? 'Upgrade to the 360mm High-Static Liquid AIO (360W TDP) or reduce CPU overclock profile.'
            : 'Upgrade to at least a Dual-Tower 250W Air Cooler or 240mm/360mm Liquid AIO.',
      });
    } else if (cpuCoolerUtilizationPct >= 85) {
      alerts.push({
        id: 'cpu-cooler-elevated',
        severity: 'warning',
        component: 'CPU Cooler',
        title: `Tight CPU Cooling Margin (${cpuCoolerUtilizationPct}% of cooler rating · +${cpuThermalMarginWatts}W left)`,
        detail: `${cpu.name} (${cpuEffectiveTdpWatts}W) runs close to ${coolerProfile.shortLabel}'s ${coolerRatedTdpWatts}W ceiling; sustained AVX/rendering workloads will push fans to 100% RPM.`,
        recommendation: 'Step up one cooler tier for quieter acoustic headroom and higher sustained boost clocks.',
      });
    } else {
      alerts.push({
        id: 'cpu-cooler-optimal',
        severity: 'pass',
        component: 'CPU Cooler',
        title: `CPU Cooler Capacity Verified (${cpuEffectiveTdpWatts}W / ${coolerRatedTdpWatts}W rated · +${cpuThermalMarginWatts}W margin)`,
        detail: `${coolerProfile.name} comfortably dissipates ${cpu.name}'s ${cpuEffectiveTdpWatts}W thermal envelope well below TJMax.`,
        recommendation: 'CPU thermal envelope is well balanced.',
      });
    }
  }

  // 3. Check Combined CPU + GPU Heat Load vs Case Exhaust Capacity & GPU Slot Airflow
  if (gpu && pcCase) {
    const gpuSlots = parseGpuSlotThickness(gpu) ?? 2.5;
    const caseMaxSlots = parseCaseMaxSlotThickness(pcCase) ?? 4.0;
    const slotMargin = Number((caseMaxSlots - gpuSlots).toFixed(2));
    const isSlotChoked = slotMargin >= 0 && slotMargin < 0.5 && gpuEffectiveTdpWatts >= 350;

    if (combinedHeatLoadWatts > caseExhaustCapacityWatts) {
      const excessW = combinedHeatLoadWatts - caseExhaustCapacityWatts;
      alerts.push({
        id: 'chassis-thermal-saturation',
        severity: 'critical',
        component: 'Chassis Airflow',
        title: `Chassis Thermal Saturation: ${combinedHeatLoadWatts}W CPU+GPU heat exceeds ${pcCase.name} (${caseExhaustCapacityWatts}W exhaust cap)`,
        detail: `Combined ${cpuEffectiveTdpWatts}W CPU + ${gpuEffectiveTdpWatts}W GPU thermal output exceeds ${pcCase.name}'s continuous exhaust capacity by ${excessW}W, causing internal hot-air recirculation and GPU/VRM thermal throttling.`,
        recommendation:
          'Switch to a high-airflow full/mid-tower mesh chassis (e.g., Fractal Design North XL Mesh) or apply Eco undervolt profiles.',
      });
    } else if (isSlotChoked || chassisThermalUtilizationPct >= 85) {
      alerts.push({
        id: 'chassis-airflow-warning',
        severity: 'warning',
        component: 'GPU Thermal Bay',
        title: isSlotChoked
          ? `Restricted GPU Intake Breathing Room (${gpuSlots}-Slot GPU in ${caseMaxSlots}-Slot bay at ${gpuEffectiveTdpWatts}W)`
          : `Elevated Chassis Heat Density (${chassisThermalUtilizationPct}% of ${caseExhaustCapacityWatts}W case exhaust)`,
        detail: isSlotChoked
          ? `${gpu.name} (${gpuEffectiveTdpWatts}W) sits within ${slotMargin} slots of ${pcCase.name}'s side panel, elevating GPU hotspot temperatures by ~7°C under 4K load.`
          : `Combined ${combinedHeatLoadWatts}W heat load utilizes ${chassisThermalUtilizationPct}% of ${pcCase.name}'s airflow capacity (+${chassisThermalMarginWatts}W margin).`,
        recommendation:
          'Use custom aggressive intake fan curves or switch to an ATX mesh enclosure with 4-slot expansion clearance.',
      });
    } else {
      alerts.push({
        id: 'chassis-airflow-optimal',
        severity: 'pass',
        component: 'Chassis Airflow',
        title: `Chassis Exhaust Headroom Verified (${combinedHeatLoadWatts}W / ${caseExhaustCapacityWatts}W cap · +${chassisThermalMarginWatts}W margin)`,
        detail: `${pcCase.name} provides ample positive-pressure airflow for ${combinedHeatLoadWatts}W combined CPU+GPU thermal dissipation.`,
        recommendation: 'Airflow path and slot breathing margins are optimal.',
      });
    }
  } else if (gpu && !pcCase && gpuEffectiveTdpWatts >= 450) {
    alerts.push({
      id: 'gpu-high-tdp-no-case',
      severity: 'warning',
      component: 'GPU Thermal Bay',
      title: `High-TGP GPU (${gpuEffectiveTdpWatts}W) requires high-airflow mesh enclosure`,
      detail: `${gpu.name} dissipates ${gpuEffectiveTdpWatts}W into the chassis. Select an enclosure to validate exhaust capacity.`,
      recommendation: 'Select a mesh ATX chassis with ≥750W thermal exhaust rating.',
    });
  }

  // Compute realistic peak junction temperatures & throttling loss percentage
  const estimatedCpuPeakTempC = cpu
    ? Math.min(
        105,
        Math.max(
          54,
          Math.round(52 + (cpuEffectiveTdpWatts / Math.max(1, coolerRatedTdpWatts)) * 41)
        )
      )
    : 42;

  const estimatedGpuPeakTempC = gpu
    ? Math.min(
        96,
        Math.max(
          55,
          Math.round(50 + (combinedHeatLoadWatts / Math.max(1, caseExhaustCapacityWatts)) * 36)
        )
      )
    : 42;

  const hasCritical = alerts.some((a) => a.severity === 'critical');
  const hasWarning = alerts.some((a) => a.severity === 'warning');
  const throttlingRisk = hasCritical;

  let estimatedThrottleLossPct = 0;
  if (throttlingRisk) {
    const cpuOverPct = Math.max(0, cpuCoolerUtilizationPct - 100);
    const caseOverPct = Math.max(0, chassisThermalUtilizationPct - 100);
    const conflictPenalty = coolerPhysicalConflict ? 12 : 0;
    estimatedThrottleLossPct = Math.min(
      32,
      Math.max(6, Math.round(cpuOverPct * 0.45 + caseOverPct * 0.4 + conflictPenalty))
    );
  }

  const status: ThermalWarningReport['status'] = hasCritical
    ? 'throttling_risk'
    : hasWarning
    ? 'elevated'
    : 'optimal';

  const headline =
    status === 'throttling_risk'
      ? `Thermal Throttling Alert: Up to -${estimatedThrottleLossPct}% sustained clock loss projected`
      : status === 'elevated'
      ? 'Elevated Thermal Load: Within TJMax limits, but acoustic/fan headroom is tight'
      : 'Optimal Thermal Headroom: Cooler & chassis capacity exceed CPU + GPU TDP';

  const summary =
    status === 'throttling_risk'
      ? `Combined ${combinedHeatLoadWatts}W CPU+GPU heat load or cooler fitment exceeds the ${coolerRatedTdpWatts}W cooler / ${caseExhaustCapacityWatts}W chassis thermal envelope.`
      : status === 'elevated'
      ? `CPU (${cpuEffectiveTdpWatts}W vs ${coolerRatedTdpWatts}W cooler) and GPU (${gpuEffectiveTdpWatts}W in ${caseExhaustCapacityWatts}W case) run near 85%+ thermal utilization.`
      : `CPU cooler (+${cpuThermalMarginWatts}W margin) and chassis exhaust (+${chassisThermalMarginWatts}W margin) prevent thermal throttling under continuous load.`;

  return {
    status,
    throttlingRisk,
    coolerProfile,
    cpuName: cpu?.name ?? null,
    gpuName: gpu?.name ?? null,
    caseName: pcCase?.name ?? null,
    cpuEffectiveTdpWatts,
    gpuEffectiveTdpWatts,
    combinedHeatLoadWatts,
    coolerRatedTdpWatts,
    caseExhaustCapacityWatts,
    cpuCoolerUtilizationPct,
    chassisThermalUtilizationPct,
    cpuThermalMarginWatts,
    chassisThermalMarginWatts,
    estimatedCpuPeakTempC,
    estimatedGpuPeakTempC,
    estimatedThrottleLossPct,
    coolerPhysicalConflict,
    headline,
    summary,
    alerts,
  };
}

export interface Psu85ThresholdEvaluation {
  totalConsumptionWatts: number;
  psuCapacityWatts: number | null;
  utilizationPct: number | null;
  threshold85Watts: number | null;
  exceeds85Pct: boolean;
  exceeds100Pct: boolean;
  marginTo85ThresholdWatts: number | null;
  remainingTo100Watts: number | null;
  recommendedPsuWatts: number;
  severity: 'unconfigured' | 'safe' | 'exceeds_85_warning' | 'overload_critical';
  headline: string;
  warningMessage: string;
}

export const PSU_SAFE_UTILIZATION_THRESHOLD_PCT = 85;

export function evaluatePsu85Threshold(
  powerEstimate: PowerEstimateSummary
): Psu85ThresholdEvaluation {
  const totalConsumptionWatts = powerEstimate.totalEstimatedWatts;
  const psuCapacityWatts = powerEstimate.selectedPsuWatts;
  const recommendedPsuWatts = powerEstimate.recommendedPsuWatts;

  if (psuCapacityWatts === null || psuCapacityWatts <= 0 || totalConsumptionWatts <= 0) {
    return {
      totalConsumptionWatts,
      psuCapacityWatts: null,
      utilizationPct: null,
      threshold85Watts: null,
      exceeds85Pct: false,
      exceeds100Pct: false,
      marginTo85ThresholdWatts: null,
      remainingTo100Watts: null,
      recommendedPsuWatts,
      severity: 'unconfigured',
      headline: 'Select a Power Supply (PSU) to evaluate the 85% load ceiling',
      warningMessage: `Active build consumes ${totalConsumptionWatts}W. Select an ATX 3.1 PSU rated at ${recommendedPsuWatts}W or higher to stay below the 85% load threshold.`,
    };
  }

  const utilizationPct = Math.round((totalConsumptionWatts / psuCapacityWatts) * 100);
  const threshold85Watts = Math.round(psuCapacityWatts * (PSU_SAFE_UTILIZATION_THRESHOLD_PCT / 100));
  const exceeds85Pct =
    totalConsumptionWatts > threshold85Watts ||
    utilizationPct > PSU_SAFE_UTILIZATION_THRESHOLD_PCT;
  const exceeds100Pct = totalConsumptionWatts > psuCapacityWatts || utilizationPct > 100;
  const marginTo85ThresholdWatts = threshold85Watts - totalConsumptionWatts;
  const remainingTo100Watts = psuCapacityWatts - totalConsumptionWatts;

  if (exceeds100Pct) {
    const deficitW = totalConsumptionWatts - psuCapacityWatts;
    return {
      totalConsumptionWatts,
      psuCapacityWatts,
      utilizationPct,
      threshold85Watts,
      exceeds85Pct: true,
      exceeds100Pct: true,
      marginTo85ThresholdWatts,
      remainingTo100Watts,
      recommendedPsuWatts,
      severity: 'overload_critical',
      headline: `CRITICAL PSU OVERLOAD: ${utilizationPct}% Load (${totalConsumptionWatts}W / ${psuCapacityWatts}W - Exceeds 85% & 100% Limits)`,
      warningMessage: `Active build consumption (${totalConsumptionWatts}W) exceeds 85% of your ${psuCapacityWatts}W PSU (${threshold85Watts}W safe ceiling) AND exceeds 100% rated capacity by ${deficitW}W. System will trigger Over-Current Protection (OCP) shutdowns. Upgrade to a ${recommendedPsuWatts}W+ PSU.`,
    };
  }

  if (exceeds85Pct) {
    const over85ByW = Math.max(1, totalConsumptionWatts - threshold85Watts);
    return {
      totalConsumptionWatts,
      psuCapacityWatts,
      utilizationPct,
      threshold85Watts,
      exceeds85Pct: true,
      exceeds100Pct: false,
      marginTo85ThresholdWatts,
      remainingTo100Watts,
      recommendedPsuWatts,
      severity: 'exceeds_85_warning',
      headline: `PSU 85% Capacity Warning: ${utilizationPct}% Load (${totalConsumptionWatts}W exceeds ${threshold85Watts}W 85% ceiling by +${over85ByW}W)`,
      warningMessage: `Active build draws ${totalConsumptionWatts}W (${utilizationPct}% of ${psuCapacityWatts}W PSU), exceeding the 85% continuous load threshold (${threshold85Watts}W). Operating above 85% degrades 80+ conversion efficiency, maximizes PSU fan noise, and leaves insufficient headroom for ATX 3.1 GPU transient excursions. Upgrade to ${recommendedPsuWatts}W+ advised.`,
    };
  }

  return {
    totalConsumptionWatts,
    psuCapacityWatts,
    utilizationPct,
    threshold85Watts,
    exceeds85Pct: false,
    exceeds100Pct: false,
    marginTo85ThresholdWatts,
    remainingTo100Watts,
    recommendedPsuWatts,
    severity: 'safe',
    headline: `Within 85% Safe PSU Envelope: ${utilizationPct}% Load (${totalConsumptionWatts}W / ${psuCapacityWatts}W · ${marginTo85ThresholdWatts}W below 85% threshold)`,
    warningMessage: `Total consumption (${totalConsumptionWatts}W) sits comfortably below the 85% PSU ceiling (${threshold85Watts}W) with +${remainingTo100Watts}W total headroom.`,
  };
}

export function evaluateBuildPowerAgainstPsu(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  overclockDeltas?: OverclockPowerDeltas
): Psu85ThresholdEvaluation {
  const powerEstimate = calculatePowerEstimate(selection, catalogue, overclockDeltas);
  return evaluatePsu85Threshold(powerEstimate);
}
