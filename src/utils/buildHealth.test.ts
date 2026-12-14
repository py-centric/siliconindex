import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import type { PcBuildSelection } from '../types/hardware.ts';
import { calculateBuildHealth, estimatePsuConversionEfficiencyPct } from './buildHealth.ts';

const FLAGSHIP_BUILD: PcBuildSelection = {
  name: 'AM5 4K Flagship',
  cpuId: 'cpu-ryzen-9-9950x3d',
  motherboardId: 'mb-msi-x870e-tomahawk',
  gpuId: 'gpu-rtx-5090-fe',
  ramId: 'ram-gskill-trident-64gb-6000',
  psuId: 'psu-corsair-hx1200i-atx31',
  caseId: 'case-fractal-north-xl',
};

test('calculateBuildHealth returns Peak Health and high scores for balanced flagship build', () => {
  const report = calculateBuildHealth(FLAGSHIP_BUILD, INITIAL_CATALOGUE);

  assert.equal(report.grade, 'Peak Health');
  assert.ok(report.overallScore >= 90, `Expected overallScore >= 90, got ${report.overallScore}`);
  assert.equal(report.pillars.compatibility.score, 100);
  assert.equal(report.pillars.compatibility.status, 'Optimal');
  assert.ok(report.pillars.thermalClearance.score >= 90);
  assert.equal(report.pillars.thermalClearance.status, 'Optimal');
  assert.ok(report.pillars.powerEfficiency.score >= 90);
  assert.equal(report.pillars.powerEfficiency.status, 'Optimal');
  assert.ok((report.estimatedPsuEfficiencyPct ?? 0) >= 92);
  assert.ok((report.estimatedWallDrawWatts ?? 0) > 810);
});

test('calculateBuildHealth detects critical power and thermal conflicts when under-sized PSU and SFF case are used', () => {
  const conflictedBuild: PcBuildSelection = {
    ...FLAGSHIP_BUILD,
    psuId: 'psu-corsair-rm750e-atx31', // 750W < 810W draw
    caseId: 'case-formd-t1-compact', // Mini-ITX case vs ATX motherboard
  };

  const report = calculateBuildHealth(conflictedBuild, INITIAL_CATALOGUE);

  assert.equal(report.grade, 'Critical Conflict');
  assert.ok(report.overallScore <= 52, `Expected overallScore <= 52, got ${report.overallScore}`);
  assert.equal(report.pillars.powerEfficiency.status, 'Critical');
  assert.equal(report.pillars.thermalClearance.status, 'Critical');
  assert.equal(report.pillars.compatibility.status, 'Critical');
  assert.ok(report.recommendations.length >= 2);
});

test('calculateBuildHealth reflects overclocking and front radiator adjustments in thermal and power scores', () => {
  const stockReport = calculateBuildHealth(FLAGSHIP_BUILD, INITIAL_CATALOGUE, {
    frontRadiatorInstalled: false,
    overclockDeltas: { cpuDeltaWatts: 0, gpuDeltaWatts: 0 },
  });

  const extremeOcReport = calculateBuildHealth(FLAGSHIP_BUILD, INITIAL_CATALOGUE, {
    frontRadiatorInstalled: true,
    overclockDeltas: { cpuDeltaWatts: 45, gpuDeltaWatts: 85 },
  });

  assert.ok(
    extremeOcReport.pillars.thermalClearance.score <
      stockReport.pillars.thermalClearance.score,
    'Extreme OC + front radiator should lower thermal clearance score compared to stock'
  );
  assert.ok(
    (extremeOcReport.estimatedWallDrawWatts ?? 0) >
      (stockReport.estimatedWallDrawWatts ?? 0),
    'Extreme OC should increase estimated AC wall power draw'
  );
});

test('estimatePsuConversionEfficiencyPct peaks in the 45-70% load window', () => {
  const sweetSpot = estimatePsuConversionEfficiencyPct(55, 'Corsair HX1200i ATX 3.1 Platinum');
  const heavyLoad = estimatePsuConversionEfficiencyPct(95, 'Corsair HX1200i ATX 3.1 Platinum');
  const overloaded = estimatePsuConversionEfficiencyPct(115, 'Corsair HX1200i ATX 3.1 Platinum');

  assert.ok(sweetSpot !== null && heavyLoad !== null && overloaded !== null);
  assert.ok(sweetSpot > heavyLoad);
  assert.ok(heavyLoad > overloaded);
});
