import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import type { PcBuildSelection } from '../types/hardware.ts';
import { buildQuickShareUrl, decodeQuickBuildToken, encodeQuickBuildToken, hasShareableBuildParams, parseShareableBuildUrl } from './buildShare.ts';
import { buildQuickDigestCard, buildSixMonthPriceVolatilityReport, getProductReleaseTelemetry, getUpcomingHardwareRoadmap } from './priceVolatilityAndReleases.ts';

const SAMPLE_BUILD: PcBuildSelection = {
  name: 'AM5 4K Flagship',
  cpuId: 'cpu-ryzen-9-9950x3d',
  motherboardId: 'mb-msi-x870e-tomahawk',
  gpuId: 'gpu-rtx-5090-fe',
  ramId: 'ram-gskill-trident-64gb-6000',
  psuId: 'psu-corsair-hx1200i-atx31',
  caseId: 'case-fractal-north-xl',
};

test('Quick Share generates a short encoded URL and round-trips through parseShareableBuildUrl', () => {
  const summary = buildQuickShareUrl(
    'https://siliconindex.app/',
    SAMPLE_BUILD,
    INITIAL_CATALOGUE,
    'ZA'
  );

  assert.ok(summary.shortUrl.includes('?b='), 'Short URL must use ?b= compact token param');
  assert.ok(
    summary.shortUrl.length < summary.fullUrl.length,
    `Expected shortUrl (${summary.shortUrl.length}) < fullUrl (${summary.fullUrl.length})`
  );
  assert.ok(summary.charReductionPct >= 45);
  assert.equal(summary.encodedSlotCount, 6);

  assert.equal(hasShareableBuildParams(`?b=${summary.compactToken}`), true);

  const parsed = parseShareableBuildUrl(summary.shortUrl, INITIAL_CATALOGUE);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.importedCount, 6);
  assert.equal(parsed.region, 'ZA');
  assert.equal(parsed.build?.name, 'AM5 4K Flagship');
  assert.equal(parsed.build?.cpuId, SAMPLE_BUILD.cpuId);
  assert.equal(parsed.build?.gpuId, SAMPLE_BUILD.gpuId);
  assert.equal(parsed.build?.caseId, SAMPLE_BUILD.caseId);

  const directTokenDecoded = decodeQuickBuildToken(
    encodeQuickBuildToken(SAMPLE_BUILD, INITIAL_CATALOGUE, 'US'),
    INITIAL_CATALOGUE
  );
  assert.equal(directTokenDecoded.valid, true);
  assert.equal(directTokenDecoded.importedCount, 6);
});

test('buildSixMonthPriceVolatilityReport computes 6-month volatility bands, swings, and regime', () => {
  const gpu = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5090-fe')!;
  const report = buildSixMonthPriceVolatilityReport(gpu.priceHistory, gpu.msrpCents, 'US');

  assert.ok(report.points.length >= 6, 'Should include at least 6 checkpoints across 6 months');
  assert.ok(report.sixMonthLowCents <= report.sixMonthMeanCents);
  assert.ok(report.sixMonthHighCents >= report.sixMonthMeanCents);
  assert.ok(report.volatilityIndex >= 0 && report.volatilityIndex <= 100);
  for (const pt of report.points) {
    assert.ok(pt.upperBandCents >= pt.rollingMeanCents);
    assert.ok(pt.lowerBandCents <= pt.rollingMeanCents);
    assert.equal(typeof pt.swingPct, 'number');
  }
});

test('getProductReleaseTelemetry and getUpcomingHardwareRoadmap return exact launch and upcoming refresh dates', () => {
  const cpu = INITIAL_CATALOGUE.find((p) => p.id === 'cpu-ryzen-7-9800x3d')!;
  const telemetry = getProductReleaseTelemetry(cpu, '2026-12-05');

  assert.equal(telemetry.exactReleaseDate, '2024-11-07');
  assert.equal(telemetry.formattedReleaseDate, 'Nov 7, 2024');
  assert.ok(telemetry.upcomingRefreshName.includes('10800X3D'));
  assert.ok(telemetry.daysUntilUpcoming > 0);
  assert.equal(telemetry.lifecycleStatus, 'Upcoming Refresh Announced');

  const roadmap = getUpcomingHardwareRoadmap(INITIAL_CATALOGUE, '2026-12-05');
  assert.equal(roadmap.length, INITIAL_CATALOGUE.length);
  assert.ok(
    roadmap[0].telemetry.daysUntilUpcoming <= roadmap[1].telemetry.daysUntilUpcoming,
    'Roadmap should be sorted by soonest upcoming hardware refresh'
  );

  const digest = buildQuickDigestCard(cpu, 43_100n, 'US', '2026-12-05');
  assert.equal(digest.productId, cpu.id);
  assert.ok(digest.releaseBadgeText.includes('Nov 7, 2024'));
  assert.ok(digest.upcomingRadarText.includes('10800X3D'));
  assert.ok(digest.quickFacts.length > 0);
});
