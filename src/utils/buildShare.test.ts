import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { analyzePcBuild, classifyBuildTier } from './compatibility.ts';
import { buildShareableBuildUrl, hasShareableBuildParams, parseShareableBuildUrl } from './buildShare.ts';

test('classifyBuildTier assigns Incomplete, Budget, Mid-Range, Enthusiast, and Extreme based on combined MSRP', () => {
  assert.equal(classifyBuildTier(250_000n, 5).tier, 'Incomplete');
  assert.equal(classifyBuildTier(250_000n, 5).isFinished, false);

  assert.equal(classifyBuildTier(135_000n, 6).tier, 'Budget');
  assert.equal(classifyBuildTier(190_400n, 6).tier, 'Mid-Range');
  assert.equal(classifyBuildTier(275_000n, 6).tier, 'Enthusiast');
  assert.equal(classifyBuildTier(369_400n, 6).tier, 'Extreme');
});

test('analyzePcBuild tags flagship AM5 build as Extreme and baseline build as Mid-Range', () => {
  const flagship = analyzePcBuild(
    {
      name: 'AM5 4K Flagship',
      cpuId: 'cpu-ryzen-9-9950x3d',
      motherboardId: 'mb-msi-x870e-tomahawk',
      gpuId: 'gpu-rtx-5090-fe',
      ramId: 'ram-gskill-trident-64gb-6000',
      psuId: 'psu-corsair-hx1200i-atx31',
      caseId: 'case-fractal-north-xl',
    },
    INITIAL_CATALOGUE
  );
  assert.equal(flagship.tierInfo.isFinished, true);
  assert.equal(flagship.tierInfo.tier, 'Extreme');
  assert.equal(flagship.combinedMsrpCents, 369_400n);

  const baseline = analyzePcBuild(
    {
      name: 'Mid-Range Upgrade Baseline',
      cpuId: 'cpu-ryzen-7-9800x3d',
      motherboardId: 'mb-msi-x870e-tomahawk',
      gpuId: 'gpu-rx-9070-xt',
      ramId: 'ram-gskill-trident-64gb-6000',
      psuId: 'psu-corsair-rm750e-atx31',
      caseId: 'case-fractal-north-xl',
    },
    INITIAL_CATALOGUE
  );
  assert.equal(baseline.tierInfo.tier, 'Mid-Range');
  assert.equal(baseline.combinedMsrpCents, 190_400n);
});

test('buildShareableBuildUrl and parseShareableBuildUrl round-trip full PC build configurations', () => {
  const sourceBuild = {
    name: 'Creator Z890 Rig',
    cpuId: 'cpu-intel-ultra-9-285k',
    motherboardId: 'mb-asus-z890-proart',
    gpuId: 'gpu-rtx-5080-tuf',
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-fractal-north-xl',
  };

  const url = buildShareableBuildUrl('https://siliconindex.app/', sourceBuild, 'ZA');
  assert.ok(url.includes('tab=builder'));
  assert.ok(url.includes('cpu=cpu-intel-ultra-9-285k'));
  assert.ok(url.includes('region=ZA'));
  assert.equal(hasShareableBuildParams(new URL(url).search), true);

  const parsed = parseShareableBuildUrl(url, INITIAL_CATALOGUE);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.importedCount, 6);
  assert.equal(parsed.region, 'ZA');
  assert.deepEqual(parsed.build, sourceBuild);
  assert.equal(parsed.ignoredSlots.length, 0);
});

test('parseShareableBuildUrl rejects invalid URLs and ignores mismatched component slots', () => {
  const emptyRes = parseShareableBuildUrl('', INITIAL_CATALOGUE);
  assert.equal(emptyRes.valid, false);
  assert.ok(emptyRes.error);

  const garbageRes = parseShareableBuildUrl('not-a-build-link', INITIAL_CATALOGUE);
  assert.equal(garbageRes.valid, false);

  // Passing a GPU id in the cpu slot should be ignored while valid gpu slot still imports
  const mixedRes = parseShareableBuildUrl(
    '?cpu=gpu-rtx-5090-fe&gpu=gpu-rtx-5090-fe&buildName=Partial',
    INITIAL_CATALOGUE
  );
  assert.equal(mixedRes.valid, true);
  assert.equal(mixedRes.importedCount, 1);
  assert.equal(mixedRes.build?.cpuId, undefined);
  assert.equal(mixedRes.build?.gpuId, 'gpu-rtx-5090-fe');
  assert.deepEqual(mixedRes.ignoredSlots, ['cpu=gpu-rtx-5090-fe']);
});
