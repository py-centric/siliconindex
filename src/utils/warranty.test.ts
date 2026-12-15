import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTotalWarrantyMonths,
  computeWarrantyExpirationDate,
  DEFAULT_WARRANTIES,
  evaluateWarrantyRecord,
  getStoresForRegion,
  getStoreWarrantyOptions,
  getUrgentExpiringWarranties,
  summarizeWarranties,
  validateWarrantyInput,
} from './warranty';
import { buildActiveWarrantiesPdf } from './warrantyPdf';

test('computeWarrantyExpirationDate handles multi-year terms and month-end clamping', () => {
  assert.equal(computeWarrantyExpirationDate('2025-03-14', 36), '2028-03-14');
  assert.equal(computeWarrantyExpirationDate('2025-01-31', 1), '2025-02-28');
  assert.equal(computeWarrantyExpirationDate('2024-01-31', 1), '2024-02-29'); // leap year
  assert.equal(computeWarrantyExpirationDate('2026-06-15', 120), '2036-06-15');
});

test('evaluateWarrantyRecord classifies active, expiring_soon, and expired accurately', () => {
  const refDate = '2026-12-05';
  const evaluated = DEFAULT_WARRANTIES.map((r) => evaluateWarrantyRecord(r, refDate));

  const rtx = evaluated.find((e) => e.record.id === 'war-seed-rtx5090');
  const laptop = evaluated.find((e) => e.record.id === 'war-seed-zephyrus');
  const deck = evaluated.find((e) => e.record.id === 'war-seed-steamdeck');

  assert.ok(rtx && laptop && deck);
  assert.equal(rtx.status, 'active');
  assert.equal(rtx.expirationDate, '2028-03-14');
  assert.ok(rtx.daysRemaining > 400);

  assert.equal(laptop.status, 'expiring_soon');
  assert.equal(laptop.expirationDate, '2026-12-22');
  assert.equal(laptop.daysRemaining, 17);

  assert.equal(deck.status, 'expired');
  assert.equal(deck.expirationDate, '2025-11-18');
  assert.ok(deck.daysRemaining < 0);
  assert.equal(deck.percentElapsed, 100);
});

test('getUrgentExpiringWarranties returns only non-expired items within 30 days sorted soonest-first', () => {
  const refDate = '2026-12-05';
  const evaluated = DEFAULT_WARRANTIES.map((r) => evaluateWarrantyRecord(r, refDate));
  const urgent = getUrgentExpiringWarranties(evaluated, 30);

  assert.equal(urgent.length, 1);
  assert.equal(urgent[0].record.id, 'war-seed-zephyrus');
  assert.equal(urgent[0].daysRemaining, 17);

  // Tight threshold (10 days) should exclude 17-day item
  assert.equal(getUrgentExpiringWarranties(evaluated, 10).length, 0);
});

test('store warranty options return regional stores and store-specific extended plans', () => {
  const zaStores = getStoresForRegion('ZA');
  assert.equal(zaStores[0], 'Wootware');
  assert.ok(zaStores.includes('Evetech'));
  assert.ok(zaStores.includes('Takealot'));
  assert.ok(zaStores.includes('Incredible Connection'));

  const mcPlans = getStoreWarrantyOptions('Micro Center');
  assert.equal(mcPlans[0].id, 'manufacturer-standard');
  assert.ok(mcPlans.some((p) => p.id === 'mc-2yr-accidental' && p.extraMonths === 24));

  const wootwarePlans = getStoreWarrantyOptions('Wootware');
  assert.ok(wootwarePlans.some((p) => p.id === 'za-wootware-2yr-swap' && p.extraMonths === 24));

  const customPlans = getStoreWarrantyOptions('Local PC Boutique');
  assert.equal(customPlans[0].id, 'manufacturer-standard');
  assert.ok(customPlans.some((p) => p.extraMonths === 24));

  assert.equal(calculateTotalWarrantyMonths(12, 24), 36);
});

test('buildActiveWarrantiesPdf generates a valid PDF binary containing only active warranties', () => {
  const evaluated = DEFAULT_WARRANTIES.map((r) => evaluateWarrantyRecord(r, '2026-12-05'));
  const result = buildActiveWarrantiesPdf(evaluated, {
    userHandle: 'enthusiast.lab',
    region: 'US',
    generatedDateIso: '2026-12-05',
  });

  assert.equal(result.activeCount, 2);
  assert.equal(result.filename, 'siliconindex-active-warranties-2026-12-05.pdf');
  const bytes = new Uint8Array(result.pdfArrayBuffer);
  assert.ok(bytes.byteLength > 1000);
  const magic = new TextDecoder('ascii').decode(bytes.slice(0, 5));
  assert.equal(magic, '%PDF-');
});

test('summarizeWarranties aggregates counts and identifies soonest expiring active item', () => {
  const evaluated = DEFAULT_WARRANTIES.map((r) => evaluateWarrantyRecord(r, '2026-12-05'));
  const summary = summarizeWarranties(evaluated);

  assert.equal(summary.total, 3);
  assert.equal(summary.active, 1);
  assert.equal(summary.expiringSoon, 1);
  assert.equal(summary.expired, 1);
  assert.equal(summary.nextExpiring?.record.id, 'war-seed-zephyrus');
});

test('validateWarrantyInput enforces required fields, valid ISO date, and bounds', () => {
  assert.notEqual(
    validateWarrantyInput({
      hardwareName: '',
      purchaseDate: '2026-10-01',
      warrantyMonths: 24,
      retailer: 'Micro Center',
    }),
    null
  );

  assert.notEqual(
    validateWarrantyInput({
      hardwareName: 'RTX 5090',
      purchaseDate: '2026-02-31',
      warrantyMonths: 36,
      retailer: 'Best Buy',
    }),
    null
  );

  assert.notEqual(
    validateWarrantyInput({
      hardwareName: 'RTX 5090',
      purchaseDate: '2026-05-01',
      warrantyMonths: 0,
      retailer: 'Best Buy',
    }),
    null
  );

  assert.equal(
    validateWarrantyInput({
      hardwareName: 'AMD Ryzen 9 9950X3D',
      purchaseDate: '2026-11-15',
      warrantyMonths: 36,
      retailer: 'Micro Center',
    }),
    null
  );
});
