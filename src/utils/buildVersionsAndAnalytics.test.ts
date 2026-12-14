import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { calculateAiBuildBenchmarks, calculateBuildAnalytics, compareBuildVersions, createDefaultBuildVersions, inferVersionTagFromLabel } from './buildVersionsAndAnalytics.ts';

test('createDefaultBuildVersions and compareBuildVersions track Draft 1, Final Build, and Budget Variant iterations', () => {
  const versions = createDefaultBuildVersions();
  assert.equal(versions.length, 3);
  assert.equal(versions[0].versionLabel, 'Draft 1');
  assert.equal(versions[1].versionLabel, 'Final Build');
  assert.equal(versions[2].versionLabel, 'Budget Variant');

  const diffDraftToFinal = compareBuildVersions(
    versions[0],
    versions[1],
    INITIAL_CATALOGUE
  );
  assert.ok(diffDraftToFinal.changedSlots.length >= 2);
  assert.ok(diffDraftToFinal.priceDeltaCents > 0n, 'Final Build with 5090 + 9950X3D costs more than Draft 1');
  assert.ok(diffDraftToFinal.perfIndexDelta > 0, 'Final Build has higher aggregate performance index');

  const diffFinalToBudget = compareBuildVersions(
    versions[1],
    versions[2],
    INITIAL_CATALOGUE
  );
  assert.ok(diffFinalToBudget.priceDeltaCents < -100_000n, 'Budget Variant saves over $1,000 vs Final Build');
  assert.equal(inferVersionTagFromLabel('Budget Variant v2'), 'Budget Variant');
  assert.equal(inferVersionTagFromLabel('Local AI Workstation'), 'AI Workstation');
});

test('calculateBuildAnalytics computes performance-to-price ratios for all selected components', () => {
  const finalBuild = createDefaultBuildVersions()[1].build;
  const analytics = calculateBuildAnalytics(finalBuild, INITIAL_CATALOGUE, 'US');

  assert.equal(analytics.bars.length, 6);
  assert.ok(analytics.overallValueScore > 0 && analytics.overallValueScore <= 100);
  assert.ok(analytics.bestValueComponent !== null);
  assert.ok(analytics.highestSpendComponent !== null);
  assert.equal(analytics.highestSpendComponent?.slot, 'gpu');

  for (const bar of analytics.bars) {
    assert.ok(bar.perfPer100Usd > 0);
    assert.ok(bar.valueEfficiencyScore >= 25 && bar.valueEfficiencyScore <= 100);
    assert.ok(bar.budgetSharePct > 0);
  }
});

test('calculateAiBuildBenchmarks evaluates LLM tok/s, Flux img/min, and Tensor TOPS for AI builds', () => {
  const versions = createDefaultBuildVersions();
  const flagshipAi = calculateAiBuildBenchmarks(versions[1].build, INITIAL_CATALOGUE);
  const budgetAi = calculateAiBuildBenchmarks(versions[2].build, INITIAL_CATALOGUE);

  assert.equal(flagshipAi.aiTier, 'Frontier AI Workstation');
  assert.equal(flagshipAi.vramGb, 32);
  assert.equal(flagshipAi.workloads.length, 4);
  assert.ok(
    flagshipAi.tokensPerSecDeepSeek32b > budgetAi.tokensPerSecDeepSeek32b,
    '32GB GDDR7 RTX 5090 build must achieve higher DeepSeek-R1 32B tok/s than 16GB RX 9070 XT build'
  );
  assert.ok(flagshipAi.combinedTensorTopsFp8 > 3000);
});
