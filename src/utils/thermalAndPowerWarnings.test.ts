import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue';
import { calculatePowerEstimate } from './compatibility';
import {
  evaluateBuildPowerAgainstPsu,
  evaluatePsu85Threshold,
  evaluateThermalWarningSystem,
  PSU_SAFE_UTILIZATION_THRESHOLD_PCT,
} from './thermalAndPowerWarnings';

test('evaluateThermalWarningSystem reports optimal thermal headroom for flagship build with 360mm AIO and North XL mesh case', () => {
  const flagshipBuild = {
    name: 'AM5 4K Flagship',
    cpuId: 'cpu-ryzen-9-9950x3d', // 170W TDP
    motherboardId: 'mb-msi-x870e-tomahawk',
    gpuId: 'gpu-rtx-5090-fe', // 575W TDP
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-fractal-north-xl', // 920W exhaust capacity
  };

  const report = evaluateThermalWarningSystem(flagshipBuild, INITIAL_CATALOGUE, {
    coolerProfileId: 'aio-360mm-360w',
  });

  assert.equal(report.status, 'optimal');
  assert.equal(report.throttlingRisk, false);
  assert.equal(report.cpuEffectiveTdpWatts, 170);
  assert.equal(report.gpuEffectiveTdpWatts, 575);
  assert.equal(report.combinedHeatLoadWatts, 745);
  assert.equal(report.coolerRatedTdpWatts, 360);
  assert.ok(report.caseExhaustCapacityWatts >= 900);
  assert.equal(report.estimatedThrottleLossPct, 0);
  assert.equal(report.coolerPhysicalConflict, null);
});

test('evaluateThermalWarningSystem detects thermal throttling risk when CPU TDP exceeds low-profile cooler or combined TDP saturates SFF case', () => {
  const hotSffBuild = {
    name: 'Thermal Throttling Test Rig',
    cpuId: 'cpu-intel-ultra-9-285k', // 250W TDP
    motherboardId: 'mb-asus-z890-proart',
    gpuId: 'gpu-rtx-5090-fe', // 575W TDP
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-formd-t1-compact', // 580W SFF exhaust cap
  };

  const report = evaluateThermalWarningSystem(hotSffBuild, INITIAL_CATALOGUE, {
    coolerProfileId: 'stock-low-profile-95w', // 95W TDP max
  });

  assert.equal(report.status, 'throttling_risk');
  assert.equal(report.throttlingRisk, true);
  assert.ok(report.cpuEffectiveTdpWatts > report.coolerRatedTdpWatts);
  assert.ok(report.combinedHeatLoadWatts > report.caseExhaustCapacityWatts);
  assert.ok(report.estimatedThrottleLossPct > 0);
  assert.ok(report.alerts.some((a) => a.id === 'cpu-cooler-throttling' && a.severity === 'critical'));
  assert.ok(report.alerts.some((a) => a.id === 'chassis-thermal-saturation' && a.severity === 'critical'));
});

test('evaluateThermalWarningSystem flags physical cooler height or 360mm radiator conflicts in compact SFF cases', () => {
  const sffWith360Aio = {
    name: 'SFF Radiator Conflict Rig',
    cpuId: 'cpu-ryzen-7-9800x3d',
    gpuId: 'gpu-rx-9070-xt',
    caseId: 'case-formd-t1-compact', // max 240mm radiator
  };

  const report = evaluateThermalWarningSystem(sffWith360Aio, INITIAL_CATALOGUE, {
    coolerProfileId: 'aio-360mm-360w',
  });

  assert.equal(report.throttlingRisk, true);
  assert.ok(report.coolerPhysicalConflict !== null);
  assert.ok(report.alerts.some((a) => a.id === 'cooler-radiator-conflict'));
});

test('evaluatePsu85Threshold verifies safe (<85%), warning (>85%), and critical (>100%) PSU load thresholds', () => {
  // 1. Safe build (~860W on 1200W PSU -> 72% load <= 85%)
  const safeBuild = {
    name: 'Safe 1200W Build',
    cpuId: 'cpu-ryzen-9-9950x3d',
    motherboardId: 'mb-msi-x870e-tomahawk',
    gpuId: 'gpu-rtx-5090-fe',
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31', // 1200W (85% threshold = 1020W)
    caseId: 'case-fractal-north-xl',
  };
  const safeEval = evaluateBuildPowerAgainstPsu(safeBuild, INITIAL_CATALOGUE);
  assert.equal(safeEval.psuCapacityWatts, 1200);
  assert.equal(safeEval.threshold85Watts, 1020);
  assert.equal(safeEval.exceeds85Pct, false);
  assert.equal(safeEval.exceeds100Pct, false);
  assert.equal(safeEval.severity, 'safe');
  assert.ok((safeEval.utilizationPct ?? 100) <= PSU_SAFE_UTILIZATION_THRESHOLD_PCT);

  // 2. Exceeds 85% threshold (~670W on 750W PSU -> 89% load > 85%, <= 100%)
  const over85Build = {
    name: 'Over 85% Load Rig',
    cpuId: 'cpu-ryzen-9-9950x3d', // 170W
    motherboardId: 'mb-msi-x870e-tomahawk', // 60W
    gpuId: 'gpu-rtx-5080-tuf', // 360W
    ramId: 'ram-gskill-trident-64gb-6000', // 15W
    psuId: 'psu-corsair-rm750e-atx31', // 750W (85% threshold = 638W)
    caseId: 'case-fractal-north-xl', // 40W -> total 645W (86% load)
  };
  const over85Eval = evaluateBuildPowerAgainstPsu(over85Build, INITIAL_CATALOGUE, {
    cpuDeltaWatts: 25,
  });
  assert.equal(over85Eval.psuCapacityWatts, 750);
  assert.equal(over85Eval.threshold85Watts, 638);
  assert.equal(over85Eval.exceeds85Pct, true);
  assert.equal(over85Eval.exceeds100Pct, false);
  assert.equal(over85Eval.severity, 'exceeds_85_warning');
  assert.ok((over85Eval.utilizationPct ?? 0) > 85);

  // 3. Exceeds 100% rated capacity (~860W on 750W PSU -> 115% load)
  const over100Build = {
    ...safeBuild,
    psuId: 'psu-corsair-rm750e-atx31',
  };
  const pwrEstimate = calculatePowerEstimate(over100Build, INITIAL_CATALOGUE);
  const over100Eval = evaluatePsu85Threshold(pwrEstimate);
  assert.equal(over100Eval.exceeds85Pct, true);
  assert.equal(over100Eval.exceeds100Pct, true);
  assert.equal(over100Eval.severity, 'overload_critical');
});
