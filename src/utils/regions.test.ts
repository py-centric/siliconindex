import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertRegionToUsd,
  convertUsdToRegion,
  formatRegionalCurrency,
  getRegionConfig,
  isValidRegionCode,
  localizeRetailerName,
  localizeRetailerOffer,
} from './regions';

test('South Africa (ZA) region converts USD to realistic ZAR prices with VAT/import estimate', () => {
  const za = getRegionConfig('ZA');
  assert.equal(za.currencyCode, 'ZAR');
  assert.equal(za.currencySymbol, 'R');

  const zarPrice = convertUsdToRegion(1000, 'ZA');
  assert.ok(zarPrice > 20000 && zarPrice < 25000);
  assert.equal(zarPrice % 10, 0);

  const formatted = formatRegionalCurrency(1000, 'ZA');
  assert.ok(formatted.startsWith('R '));
  assert.ok(formatted.includes(','));
});

test('convertRegionToUsd round-trips local target prices accurately', () => {
  const localZa = convertUsdToRegion(650, 'ZA');
  const backToUsd = convertRegionToUsd(localZa, 'ZA');
  assert.ok(Math.abs(backToUsd - 650) <= 2);

  assert.equal(convertRegionToUsd(650, 'US'), 650);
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
      price: 619,
      shipping: 0,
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
