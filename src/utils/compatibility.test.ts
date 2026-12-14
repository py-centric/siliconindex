import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { analyzePcBuild, calculatePowerEstimate, classifyMarketCostTier, evaluateUpgradePath } from './compatibility.ts';

test('analyzePcBuild passes a matched AM5 flagship build with 100/100 compatibility score', () => {
  const result = analyzePcBuild(
    {
      name: 'AM5 Flagship',
      cpuId: 'cpu-ryzen-9-9950x3d',
      motherboardId: 'mb-msi-x870e-tomahawk',
      gpuId: 'gpu-rtx-5090-fe',
      ramId: 'ram-gskill-trident-64gb-6000',
      psuId: 'psu-corsair-hx1200i-atx31',
      caseId: 'case-fractal-north-xl',
    },
    INITIAL_CATALOGUE
  );
  assert.equal(result.status, 'compatible');
  assert.equal(result.estimatedWatts, 170 + 575 + 115);
  assert.ok(result.findings.every((f) => f.severity === 'pass'));
  assert.equal(result.compatibilityScore.score, 100);
  assert.equal(result.compatibilityScore.grade, 'Optimal');
  assert.equal(result.marketCostTier.tier, 'Extreme');
});

test('classifyMarketCostTier dynamically classifies Entry, Mid-range, High-end, and Extreme tiers', () => {
  assert.equal(classifyMarketCostTier(0n, 0).tier, 'Unconfigured');
  assert.equal(classifyMarketCostTier(0n, 0).progressPct, 0);

  const entry = classifyMarketCostTier(85_000n, 2);
  assert.equal(entry.tier, 'Entry');
  assert.ok(entry.progressPct > 0 && entry.progressPct < 25);
  assert.equal(entry.nextTier, 'Mid-range');

  const mid = classifyMarketCostTier(175_000n, 6);
  assert.equal(mid.tier, 'Mid-range');
  assert.ok(mid.progressPct >= 25 && mid.progressPct < 50);
  assert.equal(mid.nextTier, 'High-end');

  const high = classifyMarketCostTier(255_000n, 6);
  assert.equal(high.tier, 'High-end');
  assert.ok(high.progressPct >= 50 && high.progressPct < 75);
  assert.equal(high.nextTier, 'Extreme');

  const extreme = classifyMarketCostTier(360_000n, 6);
  assert.equal(extreme.tier, 'Extreme');
  assert.ok(extreme.progressPct >= 75 && extreme.progressPct <= 100);
  assert.equal(extreme.nextTier, null);
});

test('analyzePcBuild catches CPU and motherboard socket mismatch and lowers compatibility score', () => {
  const result = analyzePcBuild(
    {
      name: 'Mismatched Socket',
      cpuId: 'cpu-ryzen-9-9950x3d', // AM5
      motherboardId: 'mb-asus-z890-proart', // LGA1851
    },
    INITIAL_CATALOGUE
  );
  assert.equal(result.status, 'incompatible');
  assert.ok(result.findings.some((f) => f.id === 'socket-mismatch' && f.severity === 'error'));
  assert.equal(result.compatibilityScore.grade, 'Incompatible');
  assert.ok(result.compatibilityScore.score <= 65);
});

test('analyzePcBuild catches GPU clearance overflow and ATX board inside SFF case', () => {
  const result = analyzePcBuild(
    {
      name: 'Too Tight',
      motherboardId: 'mb-msi-x870e-tomahawk', // ATX
      gpuId: 'gpu-rtx-5080-tuf', // 348mm
      caseId: 'case-formd-t1-compact', // 325mm max, mATX/ITX only
    },
    INITIAL_CATALOGUE
  );
  assert.equal(result.status, 'incompatible');
  assert.ok(result.findings.some((f) => f.id === 'gpu-length-error'));
  assert.ok(result.findings.some((f) => f.id === 'form-factor-error'));
  assert.ok(result.compatibilityScore.score <= 40);
});

test('analyzePcBuild catches PSU wattage deficit on high-TGP GPU', () => {
  const result = analyzePcBuild(
    {
      name: 'Underpowered',
      cpuId: 'cpu-ryzen-9-9950x3d', // 170W
      gpuId: 'gpu-rtx-5090-fe', // 575W -> total 860W
      psuId: 'psu-corsair-rm750e-atx31', // 750W
    },
    INITIAL_CATALOGUE
  );
  assert.equal(result.status, 'incompatible');
  assert.ok(result.findings.some((f) => f.id === 'psu-deficit'));
  assert.equal(result.compatibilityScore.grade, 'Incompatible');
});

test('evaluateUpgradePath identifies PSU upgrade need and negative score delta when jumping to RTX 5090', () => {
  const rtx5090 = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5090-fe')!;
  const delta = evaluateUpgradePath(
    {
      name: 'Current Mid-Range Rig',
      cpuId: 'cpu-ryzen-7-9800x3d',
      motherboardId: 'mb-msi-x870e-tomahawk',
      gpuId: 'gpu-rx-9070-xt',
      ramId: 'ram-gskill-trident-64gb-6000',
      psuId: 'psu-corsair-rm750e-atx31',
      caseId: 'case-fractal-north-xl',
    },
    rtx5090,
    INITIAL_CATALOGUE
  );
  assert.equal(delta.requiresNewPsu, true);
  assert.equal(delta.requiresNewCase, false);
  assert.equal(delta.wattageDelta, 575 - 304);
  assert.equal(delta.currentScore, 100);
  assert.ok(delta.projectedScore <= 65);
  assert.ok(delta.scoreDelta < 0);
  assert.equal(delta.projectedGrade, 'Incompatible');
});

test('calculatePowerEstimate sums component TDPs and alerts when selected PSU is insufficient', () => {
  const sufficient = calculatePowerEstimate(
    {
      name: 'AM5 Flagship',
      cpuId: 'cpu-ryzen-9-9950x3d', // 170W
      motherboardId: 'mb-msi-x870e-tomahawk', // 60W
      gpuId: 'gpu-rtx-5090-fe', // 575W
      ramId: 'ram-gskill-trident-64gb-6000', // 15W
      psuId: 'psu-corsair-hx1200i-atx31', // 1200W
      caseId: 'case-fractal-north-xl', // 40W
    },
    INITIAL_CATALOGUE
  );
  assert.equal(sufficient.totalEstimatedWatts, 860);
  assert.equal(sufficient.breakdown.length, 5);
  assert.equal(sufficient.psuStatus, 'sufficient');
  assert.equal(sufficient.psuMarginWatts, 340);

  const insufficient = calculatePowerEstimate(
    {
      name: 'Underpowered 5090',
      cpuId: 'cpu-ryzen-9-9950x3d',
      motherboardId: 'mb-msi-x870e-tomahawk',
      gpuId: 'gpu-rtx-5090-fe',
      ramId: 'ram-gskill-trident-64gb-6000',
      psuId: 'psu-corsair-rm750e-atx31', // 750W < 860W
      caseId: 'case-fractal-north-xl',
    },
    INITIAL_CATALOGUE
  );
  assert.equal(insufficient.psuStatus, 'insufficient');
  assert.equal(insufficient.psuMarginWatts, -110);
  assert.ok(insufficient.alertMessage.includes('Insufficient PSU'));
});

