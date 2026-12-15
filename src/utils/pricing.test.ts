import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue';
import {
  analyzePriceTrend,
  evaluatePriceAlerts,
  filterHistoryByRange,
  getBestOffer,
} from './pricing';

test('getBestOffer picks lowest landed in-stock retailer total', () => {
  const cpu = INITIAL_CATALOGUE.find((p) => p.id === 'cpu-ryzen-9-9950x3d')!;
  const best = getBestOffer(cpu);
  assert.equal(best.retailer, 'Micro Center');
  assert.equal(best.totalPrice, 619);
  assert.equal(best.inStock, true);
  assert.ok(best.msrpDelta < 0);
});

test('filterHistoryByRange trims timeline points properly', () => {
  const gpu = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5080-tuf')!;
  assert.equal(filterHistoryByRange(gpu.priceHistory, '30D').length, 2);
  assert.equal(filterHistoryByRange(gpu.priceHistory, '90D').length, 4);
  assert.equal(filterHistoryByRange(gpu.priceHistory, '6M').length, 7);
  assert.equal(filterHistoryByRange(gpu.priceHistory, '1Y').length, gpu.priceHistory.length);
});

test('analyzePriceTrend detects all-time low and percentage change', () => {
  const trend = analyzePriceTrend([
    { date: '2026-01-01', price: 1000, retailer: 'A' },
    { date: '2026-06-01', price: 950, retailer: 'A' },
    { date: '2026-12-01', price: 850, retailer: 'B' },
  ]);
  assert.equal(trend.lowestPrice, 850);
  assert.equal(trend.highestPrice, 1000);
  assert.equal(trend.currentPrice, 850);
  assert.equal(trend.changePct, -15);
  assert.equal(trend.isAtAllTimeLow, true);
});

test('evaluatePriceAlerts triggers when active alert target >= current best price', () => {
  const evaluated = evaluatePriceAlerts(
    [
      {
        id: 'a1',
        productId: 'cpu-ryzen-9-9950x3d', // best is 619
        targetPrice: 630,
        active: true,
        createdAt: '2026-12-01T00:00:00Z',
      },
      {
        id: 'a2',
        productId: 'gpu-rtx-5090-fe', // best is 1999
        targetPrice: 1850,
        active: true,
        createdAt: '2026-12-01T00:00:00Z',
      },
    ],
    INITIAL_CATALOGUE
  );

  assert.equal(evaluated.length, 2);
  assert.equal(evaluated[0].alert.id, 'a1');
  assert.equal(evaluated[0].isTriggered, true);
  assert.equal(evaluated[0].deltaFromTarget, -11);
  assert.equal(evaluated[1].alert.id, 'a2');
  assert.equal(evaluated[1].isTriggered, false);
  assert.equal(evaluated[1].deltaFromTarget, 149);
});
