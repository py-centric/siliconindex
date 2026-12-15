import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE, INITIAL_BENCHMARKS } from '../data/catalogue';
import {
  validateComponentClearance,
  parseGpuSlotThickness,
  parseCaseMaxSlotThickness,
  parseCaseRadiatorGpuLimitMm,
  parseRamModuleHeightMm,
  analyzePcBuild,
} from './compatibility';
import {
  buildGpuScatterDataset,
  summarizeGpuEfficiencyLeader,
  ORDERED_RESOLUTIONS,
} from './gpuBenchmarks';

test('catalogue specification parsers extract physical dimensions accurately', () => {
  const rtx5090 = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5090-fe')!;
  const rtx5080Tuf = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5080-tuf')!;
  const northXl = INITIAL_CATALOGUE.find((p) => p.id === 'case-fractal-north-xl')!;
  const sffCase = INITIAL_CATALOGUE.find((p) => p.id === 'case-formd-t1-compact')!;
  const gskillRam = INITIAL_CATALOGUE.find((p) => p.id === 'ram-gskill-trident-64gb-6000')!;

  assert.equal(parseGpuSlotThickness(rtx5090), 2);
  assert.equal(parseGpuSlotThickness(rtx5080Tuf), 3.6);
  assert.equal(parseCaseMaxSlotThickness(northXl), 4.0);
  assert.equal(parseCaseMaxSlotThickness(sffCase), 3.25);
  assert.equal(parseCaseRadiatorGpuLimitMm(northXl), 380);
  assert.equal(parseRamModuleHeightMm(gskillRam), 33);
});

test('validateComponentClearance verifies full-tower ATX build and front radiator mode', () => {
  const selection = {
    name: 'Full-Tower Workstation Build',
    cpuId: 'cpu-ryzen-9-9950x3d',
    gpuId: 'gpu-rtx-5090-fe',
    motherboardId: 'mb-msi-x870e-tomahawk',
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-fractal-north-xl',
  };

  const report = validateComponentClearance(selection, INITIAL_CATALOGUE, {
    frontRadiatorInstalled: false,
  });

  assert.equal(report.overallStatus, 'verified');
  assert.equal(report.checks.length, 4);

  const gpuLenCheck = report.checks.find((c) => c.id === 'clearance-gpu-length')!;
  assert.equal(gpuLenCheck.measuredValue, 304);
  assert.equal(gpuLenCheck.maxAllowedValue, 413);
  assert.equal(gpuLenCheck.margin, 109);
  assert.equal(gpuLenCheck.status, 'pass');

  // With front 360mm radiator installed, Fractal North XL limit drops to 380mm per catalogue spec
  const radReport = validateComponentClearance(selection, INITIAL_CATALOGUE, {
    frontRadiatorInstalled: true,
  });
  const radGpuLenCheck = radReport.checks.find((c) => c.id === 'clearance-gpu-length')!;
  assert.equal(radGpuLenCheck.maxAllowedValue, 380);
  assert.equal(radGpuLenCheck.margin, 76);
  assert.equal(radGpuLenCheck.status, 'pass');
});

test('validateComponentClearance flags physical collisions for oversized GPU and ATX board in SFF case', () => {
  const conflictSelection = {
    name: 'SFF Clearance Test Build',
    cpuId: 'cpu-ryzen-9-9950x3d',
    gpuId: 'gpu-rtx-5080-tuf', // 348mm length, 3.6-slot
    motherboardId: 'mb-msi-x870e-tomahawk', // Standard ATX (305x244mm)
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-formd-t1-compact', // 325mm max length, 3.25-slot max, Micro-ATX/Mini-ITX only
  };

  const report = validateComponentClearance(conflictSelection, INITIAL_CATALOGUE);
  assert.equal(report.overallStatus, 'conflict');

  const gpuLenCheck = report.checks.find((c) => c.id === 'clearance-gpu-length')!;
  assert.equal(gpuLenCheck.status, 'error');
  assert.equal(gpuLenCheck.margin, -23); // 325 - 348 = -23mm

  const gpuSlotCheck = report.checks.find((c) => c.id === 'clearance-gpu-slots')!;
  assert.equal(gpuSlotCheck.status, 'error');
  assert.equal(gpuSlotCheck.measuredValue, 3.6);
  assert.equal(gpuSlotCheck.maxAllowedValue, 3.25);

  const boardCheck = report.checks.find((c) => c.id === 'clearance-motherboard-footprint')!;
  assert.equal(boardCheck.status, 'error');

  // Also ensure analyzePcBuild includes gpu-slot-error finding
  const analysis = analyzePcBuild(conflictSelection, INITIAL_CATALOGUE);
  assert.ok(analysis.findings.some((f) => f.id === 'gpu-slot-error'));
});

test('buildGpuScatterDataset generates multi-resolution FPS and efficiency telemetry for GPU entries', () => {
  const dataset = buildGpuScatterDataset(INITIAL_BENCHMARKS, INITIAL_CATALOGUE);

  // 4 GPU/graphics benchmarks in INITIAL_BENCHMARKS (bm-04, bm-05, bm-06, bm-08) x 3 resolutions = 12 points
  assert.equal(dataset.length, 12);

  for (const res of ORDERED_RESOLUTIONS) {
    const resPoints = dataset.filter((p) => p.resolution === res);
    assert.equal(resPoints.length, 4);
  }

  // Verify FPS scales downward from 1080p -> 1440p -> 4K for RTX 5090 FE
  const rtx5090Points = dataset.filter((p) => p.productId === 'gpu-rtx-5090-fe');
  const fps1080 = rtx5090Points.find((p) => p.resolution === '1080p')!.fps;
  const fps1440 = rtx5090Points.find((p) => p.resolution === '1440p')!.fps;
  const fps4k = rtx5090Points.find((p) => p.resolution === '4K')!.fps;

  assert.ok(fps1080 > fps1440, `Expected 1080p FPS (${fps1080}) > 1440p FPS (${fps1440})`);
  assert.ok(fps1440 > fps4k, `Expected 1440p FPS (${fps1440}) > 4K FPS (${fps4k})`);

  // Verify summarizeGpuEfficiencyLeader
  const summary = summarizeGpuEfficiencyLeader(dataset);
  assert.ok(summary.top4kFpsLeader);
  assert.equal(summary.top4kFpsLeader?.productId, 'gpu-rtx-5090-fe');
  assert.ok(summary.topEfficiencyLeader);
  assert.ok(summary.topValueLeader);
});
