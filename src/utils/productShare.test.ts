import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { computeMarketStatistics } from './pricing.ts';
import { buildProductDeepLink, generateSocialSnippet, parseProductDeepLink } from './productShare.ts';

test('computeMarketStatistics calculates all-time low, 30-day average, and volatility index', () => {
  const cpu = INITIAL_CATALOGUE.find((p) => p.id === 'cpu-ryzen-9-9950x3d')!;
  const stats = computeMarketStatistics(cpu.priceHistory, 61_900n);

  assert.equal(stats.allTimeLowCents, 61_900n);
  assert.equal(stats.isAtAllTimeLow, true);
  assert.ok(stats.thirtyDayAverageCents > 0n);
  assert.ok(stats.volatilityIndex >= 0 && stats.volatilityIndex <= 100);
  assert.ok(['Low', 'Moderate', 'High'].includes(stats.volatilityLabel));

  // Flat history yields 0 volatility ("Low")
  const flatStats = computeMarketStatistics([
    { date: '2026-01-01', priceCents: 50_000n, retailer: 'A' },
    { date: '2026-06-01', priceCents: 50_000n, retailer: 'A' },
    { date: '2026-12-01', priceCents: 50_000n, retailer: 'A' },
  ]);
  assert.equal(flatStats.volatilityIndex, 0);
  assert.equal(flatStats.volatilityLabel, 'Low');
  assert.equal(flatStats.thirtyDayAverageCents, 50_000n);

  // High-swing history yields High volatility
  const volatileStats = computeMarketStatistics([
    { date: '2026-01-01', priceCents: 150_000n, retailer: 'A' },
    { date: '2026-06-01', priceCents: 90_000n, retailer: 'A' },
    { date: '2026-12-01', priceCents: 140_000n, retailer: 'A' },
  ]);
  assert.equal(volatileStats.volatilityLabel, 'High');
  assert.ok(volatileStats.volatilityIndex >= 45);
});

test('buildProductDeepLink and parseProductDeepLink round-trip productId and region', () => {
  const url = buildProductDeepLink('https://example.com/?foo=bar#hash', 'gpu-rtx-5090-fe', 'ZA');
  assert.equal(url, 'https://example.com/?product=gpu-rtx-5090-fe&region=ZA');

  const parsed = parseProductDeepLink(new URL(url).search);
  assert.equal(parsed.productId, 'gpu-rtx-5090-fe');
  assert.equal(parsed.region, 'ZA');

  const invalidRegion = parseProductDeepLink('?product=cpu-ryzen-9-9950x3d&region=ZZ');
  assert.equal(invalidRegion.productId, 'cpu-ryzen-9-9950x3d');
  assert.equal(invalidRegion.region, null);
});

test('generateSocialSnippet formats localized X, Reddit, and Discord snippets with deep link', () => {
  const cpu = INITIAL_CATALOGUE.find((p) => p.id === 'cpu-ryzen-9-9950x3d')!;
  const stats = computeMarketStatistics(cpu.priceHistory, 61_900n);
  const link = buildProductDeepLink('https://siliconindex.app/', cpu.id, 'ZA');

  const xText = generateSocialSnippet('x', cpu, stats, 'ZA', link);
  assert.ok(xText.includes('AMD Ryzen 9 9950X3D'));
  assert.ok(xText.includes('Wootware'));
  assert.ok(xText.includes('R '));
  assert.ok(xText.includes('Volatility:'));
  assert.ok(xText.includes(link));

  const redditText = generateSocialSnippet('reddit', cpu, stats, 'ZA', link);
  assert.ok(redditText.includes('### [AMD Ryzen 9 9950X3D]'));
  assert.ok(redditText.includes('All-Time Low'));
  assert.ok(redditText.includes('30-Day Average'));

  const discordText = generateSocialSnippet('discord', cpu, stats, 'ZA', link);
  assert.ok(discordText.includes('**AMD Ryzen 9 9950X3D**'));
  assert.ok(discordText.includes('South Africa · ZAR'));
});
