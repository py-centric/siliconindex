import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { applyComponentToBuild, calculateBuildTotalCostWithTax, searchBuilderComponents } from './builderCostAndSearch.ts';

const SAMPLE_BUILD = {
  name: 'AM5 4K Flagship',
  cpuId: 'cpu-ryzen-9-9950x3d',
  motherboardId: 'mb-msi-x870e-tomahawk',
  gpuId: 'gpu-rtx-5090-fe',
  ramId: 'ram-gskill-trident-64gb-6000',
  psuId: 'psu-corsair-hx1200i-atx31',
  caseId: 'case-fractal-north-xl',
};

test('calculateBuildTotalCostWithTax sums lowest retailer prices and computes US state and regional tax impacts', () => {
  // Tax-free Oregon profile (0% tax)
  const reportOr = calculateBuildTotalCostWithTax(
    SAMPLE_BUILD,
    INITIAL_CATALOGUE,
    'US',
    'US-OR'
  );
  assert.equal(reportOr.installedSlotCount, 6);
  assert.ok(reportOr.subtotalCents > 0n);
  assert.equal(reportOr.estimatedTaxCents, 0n);
  assert.equal(reportOr.grandTotalCents, reportOr.subtotalCents);
  assert.ok(reportOr.msrpSavingsCents > 0n);
  assert.ok(reportOr.retailerArbitrageSavingsCents > 0n);

  // High-tax California profile (9.5% sales tax)
  const reportCa = calculateBuildTotalCostWithTax(
    SAMPLE_BUILD,
    INITIAL_CATALOGUE,
    'US',
    'US-CA'
  );
  assert.equal(reportCa.activeTaxRatePct, 9.5);
  assert.equal(reportCa.estimatedTaxCents, (reportOr.subtotalCents * 950n + 5_000n) / 10_000n);
  assert.equal(reportCa.grandTotalCents, reportOr.subtotalCents + reportCa.estimatedTaxCents);

  // Regional comparison covers all 5 global regions (US, ZA, GB, EU, AU)
  assert.equal(reportCa.regionalTaxImpacts.length, 5);
  const zaImpact = reportCa.regionalTaxImpacts.find((r) => r.regionCode === 'ZA')!;
  assert.equal(zaImpact.effectiveTaxRatePct, 15);
  assert.equal(zaImpact.taxMode, 'inclusive');
});

test('searchBuilderComponents matches by component name, type, and technical specification', () => {
  // 1. Search by specification ("GDDR7")
  const gddr7Matches = searchBuilderComponents('GDDR7', INITIAL_CATALOGUE, SAMPLE_BUILD);
  assert.ok(gddr7Matches.length >= 2);
  assert.ok(gddr7Matches.every((m) => m.slot === 'gpu'));

  // 2. Search by type and spec ("cpu am5")
  const am5CpuMatches = searchBuilderComponents('cpu am5', INITIAL_CATALOGUE, SAMPLE_BUILD);
  assert.ok(am5CpuMatches.length >= 2);
  assert.equal(am5CpuMatches[0].slot, 'cpu');
  assert.equal(am5CpuMatches[1].slot, 'cpu');

  const filteredCpuMatches = searchBuilderComponents('am5', INITIAL_CATALOGUE, SAMPLE_BUILD, {
    slotFilter: 'cpu',
  });
  assert.ok(filteredCpuMatches.every((m) => m.slot === 'cpu'));

  // 3. Search by name ("9800X3D") and verify price & wattage delta against installed 9950X3D
  const ryzen7Match = searchBuilderComponents('9800X3D', INITIAL_CATALOGUE, SAMPLE_BUILD)[0];
  assert.ok(ryzen7Match);
  assert.equal(ryzen7Match.product.id, 'cpu-ryzen-7-9800x3d');
  assert.ok(ryzen7Match.priceDeltaCents < 0n); // 9800X3D is cheaper than 9950X3D
  assert.ok(ryzen7Match.wattageDelta < 0); // 120W vs 170W

  // 4. Verify applyComponentToBuild replaces the targeted slot cleanly
  const updatedBuild = applyComponentToBuild(SAMPLE_BUILD, ryzen7Match.product);
  assert.equal(updatedBuild.cpuId, 'cpu-ryzen-7-9800x3d');
  assert.equal(updatedBuild.gpuId, SAMPLE_BUILD.gpuId);
});
