import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertRegionToUsd,
  convertUsdToRegion,
  formatRegionalCurrency,
  formatZarCents,
  getRegionConfig,
  isValidRegionCode,
  localizeRetailerName,
  localizeRetailerOffer,
} from './regions.ts';

test('South Africa (ZA) region converts USD cents to realistic ZAR cents with VAT/import estimate', () => {
  const za = getRegionConfig('ZA');
  assert.equal(za.currencyCode, 'ZAR');
  assert.equal(za.currencySymbol, 'R');

  const zarCents = convertUsdToRegion(100_000n, 'ZA');
  assert.ok(zarCents > 2_000_000n && zarCents < 2_500_000n);
  assert.equal(zarCents % 1_000n, 0n);

  const formatted = formatRegionalCurrency(100_000n, 'ZA');
  assert.ok(formatted.startsWith('R '));
  assert.ok(formatted.includes(','));
  assert.equal(formatZarCents(2_201_050n), 'R 22 010.50');
});

test('convertRegionToUsd round-trips local target cents accurately', () => {
  const localZaCents = convertUsdToRegion(65_000n, 'ZA');
  const backToUsdCents = convertRegionToUsd(localZaCents, 'ZA');
  const diff = backToUsdCents >= 65_000n ? backToUsdCents - 65_000n : 65_000n - backToUsdCents;
  assert.ok(diff <= 200n);

  assert.equal(convertRegionToUsd(65_000n, 'US'), 65_000n);
});

test('South Africa localizes US retailers to South African hardware retailers', () => {
  assert.equal(localizeRetailerName('Micro Center', 'ZA'), 'Wootware');
  assert.equal(localizeRetailerName('Newegg', 'ZA'), 'Evetech');
  assert.equal(localizeRetailerName('Amazon', 'ZA'), 'Takealot');
  assert.equal(localizeRetailerName('Best Buy', 'ZA'), 'Dreamware Tech');
  assert.equal(localizeRetailerName('B&H Photo', 'ZA'), 'Progenix');

  const localized = localizeRetailerOffer(
    {
      retailer: 'Micro Center',
      priceCents: 61_900n,
      shippingCents: 0n,
      inStock: true,
      url: 'https://www.microcenter.com',
      updatedAt: '2026-12-05T11:20:00Z',
    },
    'ZA'
  );
  assert.equal(localized.retailer, 'Wootware');
  assert.equal(localized.url, 'https://www.wootware.co.za');
});

test('isValidRegionCode validates supported regions safely', () => {
  assert.equal(isValidRegionCode('ZA'), true);
  assert.equal(isValidRegionCode('US'), true);
  assert.equal(isValidRegionCode('GB'), true);
  assert.equal(isValidRegionCode('EU'), true);
  assert.equal(isValidRegionCode('AU'), true);
  assert.equal(isValidRegionCode('INVALID'), false);
  assert.equal(isValidRegionCode(null), false);
});
