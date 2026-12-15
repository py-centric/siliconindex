import type { HardwareProduct, PcBuildSelection } from '../types/hardware';
import {
  analyzePcBuild,
  validateComponentClearance,
  type OverclockPowerDeltas,
} from './compatibility';

export type HealthPillarId = 'compatibility' | 'thermalClearance' | 'powerEfficiency';

export type HealthPillarStatus = 'Optimal' | 'Good' | 'Caution' | 'Critical' | 'Incomplete';

export type OverallBuildHealthGrade =
  | 'Peak Health'
  | 'Healthy'
  | 'Needs Attention'
  | 'Critical Conflict'
  | 'Awaiting Parts';

export interface BuildHealthPillarMetric {
  id: HealthPillarId;
  label: string;
  shortLabel: string;
  score: number; // 0-100
  status: HealthPillarStatus;
  primaryMetric: string;
  secondaryMetric: string;
  summary: string;
  factors: Array<{
    label: string;
    value: string;
    tone: 'pass' | 'warning' | 'error' | 'neutral';
  }>;
}

export interface BuildHealthReport {
  overallScore: number; // 0-100
  grade: OverallBuildHealthGrade;
  selectedSlotCount: number;
  totalSlotCount: number;
  headline: string;
  subheadline: string;
  estimatedPsuEfficiencyPct: number | null;
  estimatedWallDrawWatts: number | null;
  psuThermalWasteWatts: number | null;
  pillars: {
    compatibility: BuildHealthPillarMetric;
    thermalClearance: BuildHealthPillarMetric;
    powerEfficiency: BuildHealthPillarMetric;
  };
  recommendations: string[];
}

export interface BuildHealthOptions {
  frontRadiatorInstalled?: boolean;
  overclockDeltas?: OverclockPowerDeltas;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function classifyPillarStatus(
  score: number,
  hasCriticalError: boolean,
  hasWarning: boolean,
  isIncomplete: boolean
): HealthPillarStatus {
  if (isIncomplete) return 'Incomplete';
  if (hasCriticalError || score < 55) return 'Critical';
  if (hasWarning || score < 78) return 'Caution';
  if (score >= 90) return 'Optimal';
  return 'Good';
}

/**
 * Estimates PSU AC-to-DC conversion efficiency (%) based on load utilization
 * and ATX 3.1 80 PLUS Gold/Platinum efficiency curve characteristics.
 * Peak efficiency (~93.5%) occurs between 45% and 70% load.
 */
export function estimatePsuConversionEfficiencyPct(
  utilizationPct: number | null,
  psuName?: string
): number | null {
  if (utilizationPct === null || utilizationPct <= 0) return null;

  const isPlatinumOrHigher =
    psuName ? /platinum|titanium|hx1200i|1200w/i.test(psuName) : false;
  const peakEff = isPlatinumOrHigher ? 93.8 : 91.5;

  if (utilizationPct < 20) {
    return Number((peakEff - (20 - utilizationPct) * 0.22).toFixed(1));
  }
  if (utilizationPct <= 70) {
    // Distance from 55% sweet spot
    const dist = Math.abs(utilizationPct - 55);
    return Number((peakEff - dist * 0.03).toFixed(1));
  }
  if (utilizationPct <= 100) {
    // High load drops efficiency due to I^2R thermal losses
    const over = utilizationPct - 70;
    return Number((peakEff - 0.45 - over * 0.11).toFixed(1));
  }
  // Overloaded (>100%)
  const overload = Math.min(50, utilizationPct - 100);
  return Number((peakEff - 3.75 - overload * 0.2).toFixed(1));
}

export function calculateBuildHealth(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  options?: BuildHealthOptions
): BuildHealthReport {
  const frontRadiatorInstalled = Boolean(options?.frontRadiatorInstalled);
  const overclockDeltas = options?.overclockDeltas;

  const analysis = analyzePcBuild(selection, catalogue, overclockDeltas);
  const clearance = validateComponentClearance(selection, catalogue, {
    frontRadiatorInstalled,
  });

  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const cpu = selection.cpuId ? byId.get(selection.cpuId) : undefined;
  const mb = selection.motherboardId ? byId.get(selection.motherboardId) : undefined;
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const ram = selection.ramId ? byId.get(selection.ramId) : undefined;
  const psu = selection.psuId ? byId.get(selection.psuId) : undefined;
  const pcCase = selection.caseId ? byId.get(selection.caseId) : undefined;

  const selectedSlotCount = [cpu, mb, gpu, ram, psu, pcCase].filter(Boolean).length;
  const totalSlotCount = 6;

  // ---------------------------------------------------------------------------
  // 1. Compatibility Pillar
  // ---------------------------------------------------------------------------
  const compatErrorCount = analysis.compatibilityScore.errorChecks;
  const compatWarningCount = analysis.compatibilityScore.warningChecks;
  const compatPassCount = analysis.compatibilityScore.passedChecks;
  const compatIncomplete = selectedSlotCount < 2;

  const compatScore = clampScore(analysis.compatibilityScore.score);
  const compatStatus = classifyPillarStatus(
    compatScore,
    compatErrorCount > 0,
    compatWarningCount > 0,
    compatIncomplete
  );

  const compatFactors: BuildHealthPillarMetric['factors'] = [
    {
      label: 'CPU & Socket Alignment',
      value:
        cpu && mb
          ? cpu.compatibility.socket === mb.compatibility.socket
            ? `${cpu.compatibility.socket} Verified`
            : `${cpu.compatibility.socket} vs ${mb.compatibility.socket} Mismatch`
          : 'Awaiting CPU + Board',
      tone:
        cpu && mb
          ? cpu.compatibility.socket === mb.compatibility.socket
            ? 'pass'
            : 'error'
          : 'neutral',
    },
    {
      label: 'Memory Standard & QVL',
      value:
        ram && mb
          ? ram.compatibility.memoryType === mb.compatibility.memoryType
            ? `${ram.compatibility.memoryType}-${ram.compatibility.memorySpeedMt ?? ''}`
            : `${ram.compatibility.memoryType} Incompatible`
          : 'Awaiting RAM + Board',
      tone:
        ram && mb
          ? ram.compatibility.memoryType !== mb.compatibility.memoryType
            ? 'error'
            : (ram.compatibility.memorySpeedMt ?? 0) >
              (mb.compatibility.maxMemorySpeedMt ?? 99999)
            ? 'warning'
            : 'pass'
          : 'neutral',
    },
    {
      label: 'PCIe Interconnect',
      value:
        gpu && mb
          ? `${gpu.compatibility.pcieVersion ?? 'PCIe 4.0'} × ${mb.compatibility.pcieVersion ?? 'PCIe 4.0'}`
          : 'Awaiting GPU + Board',
      tone: gpu && mb ? 'pass' : 'neutral',
    },
  ];

  const compatibilityPillar: BuildHealthPillarMetric = {
    id: 'compatibility',
    label: 'Platform Compatibility',
    shortLabel: 'Compatibility',
    score: compatScore,
    status: compatStatus,
    primaryMetric:
      compatIncomplete
        ? `${selectedSlotCount}/${totalSlotCount} Slots`
        : compatErrorCount > 0
        ? `${compatErrorCount} Conflict${compatErrorCount > 1 ? 's' : ''}`
        : `${compatPassCount} Checks Verified`,
    secondaryMetric: `${selectedSlotCount}/${totalSlotCount} core slots configured`,
    summary: analysis.compatibilityScore.summary,
    factors: compatFactors,
  };

  // ---------------------------------------------------------------------------
  // 2. Thermal & Physical Clearance Pillar
  // ---------------------------------------------------------------------------
  const clearanceChecks = clearance.checks;
  const clearanceErrors = clearanceChecks.filter((c) => c.status === 'error').length;
  const clearanceWarnings = clearanceChecks.filter((c) => c.status === 'warning').length;
  const clearanceIncomplete = clearanceChecks.length === 0;

  const gpuLenCheck = clearanceChecks.find((c) => c.id === 'clearance-gpu-length');
  const gpuSlotCheck = clearanceChecks.find((c) => c.id === 'clearance-gpu-slots');
  const ramHeightCheck = clearanceChecks.find((c) => c.id === 'clearance-ram-height');

  const ocTotalDeltaW =
    Math.round(overclockDeltas?.cpuDeltaWatts ?? 0) +
    Math.round(overclockDeltas?.gpuDeltaWatts ?? 0);

  let thermalScore = 0;
  if (!clearanceIncomplete) {
    let baseClearanceScore = 94;

    // GPU length margin bonus/penalty
    if (gpuLenCheck) {
      if (gpuLenCheck.margin < 0) {
        baseClearanceScore -= 48;
      } else if (gpuLenCheck.margin < 25) {
        baseClearanceScore -= 18;
      } else if (gpuLenCheck.margin >= 60) {
        baseClearanceScore += 4;
      }
    }

    // GPU slot thickness breathing room
    if (gpuSlotCheck) {
      if (gpuSlotCheck.margin < 0) {
        baseClearanceScore -= 38;
      } else if (gpuSlotCheck.margin < 0.5) {
        baseClearanceScore -= 14;
      } else if (gpuSlotCheck.margin >= 1.0) {
        baseClearanceScore += 2;
      }
    }

    // Other clearance errors/warnings (Motherboard tray, RAM overhang)
    const otherErrors = clearanceChecks
      .filter((c) => c.id !== 'clearance-gpu-length' && c.id !== 'clearance-gpu-slots')
      .filter((c) => c.status === 'error').length;
    const otherWarnings = clearanceChecks
      .filter((c) => c.id !== 'clearance-gpu-length' && c.id !== 'clearance-gpu-slots')
      .filter((c) => c.status === 'warning').length;

    baseClearanceScore -= otherErrors * 35 + otherWarnings * 10;

    // Overclocking thermal pressure adjustment
    if (ocTotalDeltaW > 80) {
      baseClearanceScore -= 8;
    } else if (ocTotalDeltaW > 25) {
      baseClearanceScore -= 4;
    } else if (ocTotalDeltaW < -20) {
      baseClearanceScore += 3; // Eco mode improves thermal headroom
    }

    if (clearanceErrors > 0) {
      baseClearanceScore = Math.min(baseClearanceScore, 45);
    }

    thermalScore = clampScore(baseClearanceScore);
  }

  const thermalHasWarning =
    clearanceWarnings > 0 || ocTotalDeltaW > 80;
  const thermalStatus = classifyPillarStatus(
    thermalScore,
    clearanceErrors > 0,
    thermalHasWarning,
    clearanceIncomplete
  );

  const thermalPrimaryMetric = gpuLenCheck
    ? gpuLenCheck.margin >= 0
      ? `+${gpuLenCheck.margin} mm GPU Bay`
      : `${gpuLenCheck.margin} mm Collision`
    : clearanceChecks.length > 0
    ? `${clearanceChecks.length} Envelope Checks`
    : 'No Case / GPU';

  const thermalSecondaryMetric = gpuSlotCheck
    ? `${gpuSlotCheck.measuredValue}/${gpuSlotCheck.maxAllowedValue} slots · ${
        ocTotalDeltaW > 0
          ? `+${ocTotalDeltaW}W OC heat`
          : ocTotalDeltaW < 0
          ? `${ocTotalDeltaW}W Eco cool`
          : 'Stock TDP envelope'
      }`
    : frontRadiatorInstalled
    ? '360mm front radiator active'
    : 'Standard airflow intake';

  const thermalFactors: BuildHealthPillarMetric['factors'] = [
    {
      label: frontRadiatorInstalled ? 'GPU Bay (w/ 360mm Rad)' : 'GPU Length Margin',
      value: gpuLenCheck
        ? `${gpuLenCheck.measuredValue}/${gpuLenCheck.maxAllowedValue} mm (${
            gpuLenCheck.margin >= 0 ? `+${gpuLenCheck.margin}` : gpuLenCheck.margin
          } mm)`
        : 'Awaiting GPU + Case',
      tone: gpuLenCheck ? gpuLenCheck.status : 'neutral',
    },
    {
      label: 'Expansion Slot Breathing',
      value: gpuSlotCheck
        ? `${gpuSlotCheck.measuredValue}-Slot in ${gpuSlotCheck.maxAllowedValue}-Slot (+${gpuSlotCheck.margin})`
        : 'Awaiting GPU + Case',
      tone: gpuSlotCheck ? gpuSlotCheck.status : 'neutral',
    },
    {
      label: 'DIMM & Thermal Load',
      value: ramHeightCheck
        ? `${ramHeightCheck.measuredValue} mm DIMM · ${
            ocTotalDeltaW >= 0 ? `+${ocTotalDeltaW}W` : `${ocTotalDeltaW}W`
          } OC`
        : `${ocTotalDeltaW >= 0 ? `+${ocTotalDeltaW}W` : `${ocTotalDeltaW}W`} Thermal Delta`,
      tone:
        ramHeightCheck?.status === 'warning' || ocTotalDeltaW > 80
          ? 'warning'
          : ramHeightCheck?.status === 'pass'
          ? 'pass'
          : 'neutral',
    },
  ];

  const thermalClearancePillar: BuildHealthPillarMetric = {
    id: 'thermalClearance',
    label: 'Thermal & Physical Clearance',
    shortLabel: 'Thermal Clearance',
    score: thermalScore,
    status: thermalStatus,
    primaryMetric: thermalPrimaryMetric,
    secondaryMetric: thermalSecondaryMetric,
    summary: clearance.summary,
    factors: thermalFactors,
  };

  // ---------------------------------------------------------------------------
  // 3. Power Efficiency Pillar
  // ---------------------------------------------------------------------------
  const powerEst = analysis.powerEstimate;
  const utilizationPct = powerEst.psuUtilizationPct;
  const psuStatus = powerEst.psuStatus;
  const estimatedEfficiencyPct = estimatePsuConversionEfficiencyPct(
    utilizationPct,
    psu?.name
  );

  const estimatedWallDrawWatts =
    estimatedEfficiencyPct !== null && powerEst.totalEstimatedWatts > 0
      ? Math.round(powerEst.totalEstimatedWatts / (estimatedEfficiencyPct / 100))
      : null;

  const psuThermalWasteWatts =
    estimatedWallDrawWatts !== null
      ? Math.max(0, estimatedWallDrawWatts - powerEst.totalEstimatedWatts)
      : null;

  let powerScore = 0;
  if (psuStatus === 'no_parts') {
    powerScore = 0;
  } else if (psuStatus === 'no_psu') {
    powerScore = 38;
  } else if (psuStatus === 'insufficient' && utilizationPct !== null) {
    const deficitRatio = Math.min(40, utilizationPct - 100);
    powerScore = clampScore(35 - deficitRatio * 0.6);
  } else if (psuStatus === 'tight' && utilizationPct !== null) {
    // Covered sustained watts, but below 25% transient headroom recommendation (utilization > 80%)
    powerScore = clampScore(74 - Math.max(0, utilizationPct - 80) * 0.9);
  } else if (psuStatus === 'sufficient' && utilizationPct !== null) {
    // Optimal PSU load sweet spot is 45% - 75%
    const sweetSpotDistance =
      utilizationPct < 45
        ? (45 - utilizationPct) * 0.25
        : utilizationPct > 75
        ? (utilizationPct - 75) * 0.6
        : Math.abs(utilizationPct - 62) * 0.12;

    let basePowerScore = 98 - sweetSpotDistance;
    if (ocTotalDeltaW > 80) {
      basePowerScore -= 4; // Extreme OC reduces perf-per-watt efficiency
    } else if (ocTotalDeltaW < -15) {
      basePowerScore += 2; // Eco profile improves perf-per-watt
    }
    powerScore = clampScore(basePowerScore);
  }

  const powerIncomplete = psuStatus === 'no_parts';
  const powerHasError = psuStatus === 'insufficient';
  const powerHasWarning = psuStatus === 'no_psu' || psuStatus === 'tight';

  const powerStatus = classifyPillarStatus(
    powerScore,
    powerHasError,
    powerHasWarning,
    powerIncomplete
  );

  const powerPrimaryMetric =
    utilizationPct !== null && estimatedEfficiencyPct !== null
      ? `${utilizationPct}% Load · ${estimatedEfficiencyPct}% Eff.`
      : powerEst.totalEstimatedWatts > 0
      ? `${powerEst.totalEstimatedWatts}W Draw (No PSU)`
      : '0W Draw';

  const powerSecondaryMetric =
    powerEst.selectedPsuWatts !== null && powerEst.psuMarginWatts !== null
      ? `${powerEst.totalEstimatedWatts}W / ${powerEst.selectedPsuWatts}W (${
          powerEst.psuMarginWatts >= 0
            ? `+${powerEst.psuMarginWatts}W headroom`
            : `${powerEst.psuMarginWatts}W deficit`
        })`
      : `Recommended: ${powerEst.recommendedPsuWatts}W ATX 3.1`;

  const powerFactors: BuildHealthPillarMetric['factors'] = [
    {
      label: 'PSU Load Utilization',
      value:
        utilizationPct !== null
          ? `${utilizationPct}% (${powerEst.totalEstimatedWatts}W / ${powerEst.selectedPsuWatts}W)`
          : 'No PSU Selected',
      tone:
        psuStatus === 'sufficient'
          ? 'pass'
          : psuStatus === 'tight' || psuStatus === 'no_psu'
          ? 'warning'
          : psuStatus === 'insufficient'
          ? 'error'
          : 'neutral',
    },
    {
      label: 'ATX 3.1 Transient Margin',
      value:
        powerEst.psuMarginWatts !== null
          ? `${powerEst.psuMarginWatts >= 0 ? `+${powerEst.psuMarginWatts}W` : `${powerEst.psuMarginWatts}W`} vs ${powerEst.recommendedPsuWatts}W Rec.`
          : `Target ≥ ${powerEst.recommendedPsuWatts}W`,
      tone:
        psuStatus === 'sufficient'
          ? 'pass'
          : psuStatus === 'tight'
          ? 'warning'
          : psuStatus === 'insufficient'
          ? 'error'
          : 'neutral',
    },
    {
      label: 'AC Conversion Efficiency',
      value:
        estimatedEfficiencyPct !== null && estimatedWallDrawWatts !== null
          ? `${estimatedEfficiencyPct}% (~${estimatedWallDrawWatts}W AC Wall)`
          : 'Select PSU to model curve',
      tone:
        estimatedEfficiencyPct !== null
          ? estimatedEfficiencyPct >= 91.5
            ? 'pass'
            : 'warning'
          : 'neutral',
    },
  ];

  const powerEfficiencyPillar: BuildHealthPillarMetric = {
    id: 'powerEfficiency',
    label: 'Power Headroom & Efficiency',
    shortLabel: 'Power Efficiency',
    score: powerScore,
    status: powerStatus,
    primaryMetric: powerPrimaryMetric,
    secondaryMetric: powerSecondaryMetric,
    summary: powerEst.alertMessage,
    factors: powerFactors,
  };

  // ---------------------------------------------------------------------------
  // 4. Composite Overall Build Health Score & Actionable Guidance
  // ---------------------------------------------------------------------------
  let overallScore = 0;
  let grade: OverallBuildHealthGrade = 'Awaiting Parts';

  if (selectedSlotCount >= 2) {
    let weighted =
      compatibilityPillar.score * 0.4 +
      thermalClearancePillar.score * 0.3 +
      powerEfficiencyPillar.score * 0.3;

    const anyCritical =
      compatibilityPillar.status === 'Critical' ||
      thermalClearancePillar.status === 'Critical' ||
      powerEfficiencyPillar.status === 'Critical';

    const anyCaution =
      compatibilityPillar.status === 'Caution' ||
      thermalClearancePillar.status === 'Caution' ||
      powerEfficiencyPillar.status === 'Caution';

    if (anyCritical) {
      weighted = Math.min(weighted, 52);
    } else if (anyCaution) {
      weighted = Math.min(weighted, 82);
    }

    overallScore = clampScore(weighted);

    if (anyCritical || overallScore < 55) {
      grade = 'Critical Conflict';
    } else if (anyCaution || overallScore < 75) {
      grade = 'Needs Attention';
    } else if (overallScore >= 90) {
      grade = 'Peak Health';
    } else {
      grade = 'Healthy';
    }
  } else if (selectedSlotCount === 1) {
    overallScore = 20;
    grade = 'Awaiting Parts';
  }

  const recommendations: string[] = [];
  if (selectedSlotCount < totalSlotCount) {
    recommendations.push(
      `Populate all ${totalSlotCount} core component slots (${selectedSlotCount}/${totalSlotCount} active) for complete system validation.`
    );
  }
  if (compatErrorCount > 0) {
    const firstErr = analysis.findings.find((f) => f.severity === 'error');
    if (firstErr) recommendations.push(firstErr.detail);
  }
  if (clearanceErrors > 0) {
    const firstClearErr = clearanceChecks.find((c) => c.status === 'error');
    if (firstClearErr) recommendations.push(firstClearErr.detail);
  } else if (clearanceWarnings > 0) {
    const firstClearWarn = clearanceChecks.find((c) => c.status === 'warning');
    if (firstClearWarn) recommendations.push(firstClearWarn.detail);
  }
  if (psuStatus === 'insufficient' || psuStatus === 'tight' || psuStatus === 'no_psu') {
    recommendations.push(powerEst.alertMessage);
  }
  if (ocTotalDeltaW > 80) {
    recommendations.push(
      `Extreme overclocking adds +${ocTotalDeltaW}W thermal dissipation; switching to Perf OC or Stock recovers efficiency headroom.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      `All electrical sockets, millimeter clearances, and ATX 3.1 power efficiency curves operate inside their optimal envelope.`
    );
  }

  const headline =
    grade === 'Peak Health'
      ? 'Optimal Fitment, Thermal Airflow & ATX 3.1 Power Sweet Spot'
      : grade === 'Healthy'
      ? 'Balanced Rig Configuration with Verified Headroom'
      : grade === 'Needs Attention'
      ? 'Tight Clearance or Power Headroom Caveat Detected'
      : grade === 'Critical Conflict'
      ? 'Action Required: Fitment or Power Delivery Conflict'
      : 'Select Components to Compute Real-Time Build Health';

  const subheadline =
    estimatedEfficiencyPct !== null && estimatedWallDrawWatts !== null
      ? `${powerEst.totalEstimatedWatts}W DC system draw (~${estimatedWallDrawWatts}W AC wall at ${estimatedEfficiencyPct}% PSU efficiency)`
      : `${selectedSlotCount}/${totalSlotCount} core modules analyzed across socket, chassis, and power rails`;

  return {
    overallScore,
    grade,
    selectedSlotCount,
    totalSlotCount,
    headline,
    subheadline,
    estimatedPsuEfficiencyPct: estimatedEfficiencyPct,
    estimatedWallDrawWatts,
    psuThermalWasteWatts,
    pillars: {
      compatibility: compatibilityPillar,
      thermalClearance: thermalClearancePillar,
      powerEfficiency: powerEfficiencyPillar,
    },
    recommendations,
  };
}
