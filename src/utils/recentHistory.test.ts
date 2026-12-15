import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue';
import {
  findProductSpecValue,
  getEnthusiastHighlightSpecs,
  MAX_RECENT_ITEMS,
  recordRecentlyViewedProduct,
  resolveRecentlyViewedProducts,
} from './recentHistory';

describe('recentHistory utilities', () => {
  it('prepends new viewed product IDs and caps at 5 items', () => {
    let history: string[] = [];
    const ids = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
    for (const id of ids) {
      history = recordRecentlyViewedProduct(history, id);
    }
    assert.equal(history.length, MAX_RECENT_ITEMS);
    assert.deepEqual(history, ['p6', 'p5', 'p4', 'p3', 'p2']);
  });

  it('deduplicates and moves re-viewed product to the front without losing others', () => {
    const start = ['p5', 'p4', 'p3', 'p2', 'p1'];
    const updated = recordRecentlyViewedProduct(start, 'p3');
    assert.deepEqual(updated, ['p3', 'p5', 'p4', 'p2', 'p1']);
  });

  it('ignores blank IDs cleanly', () => {
    const start = ['p1', 'p2'];
    assert.deepEqual(recordRecentlyViewedProduct(start, '   '), ['p1', 'p2']);
  });

  it('resolves valid catalogue items in recency order and skips unknown IDs', () => {
    const first = INITIAL_CATALOGUE[0];
    const second = INITIAL_CATALOGUE[1];
    const resolved = resolveRecentlyViewedProducts(
      ['non-existent-id', second.id, first.id, second.id],
      INITIAL_CATALOGUE
    );
    assert.equal(resolved.length, 2);
    assert.equal(resolved[0].id, second.id);
    assert.equal(resolved[1].id, first.id);
  });

  it('finds structured enthusiast specs across catalogue products', () => {
    const zephyrus = INITIAL_CATALOGUE.find(
      (p) => p.id === 'laptop-rog-zephyrus-g16-2026'
    );
    assert.ok(zephyrus);
    const gpu = findProductSpecValue(zephyrus, ['GPU', 'Graphics']);
    assert.ok(gpu && gpu.includes('RTX 5080'));
  });

  it('extracts GPU, NPU, CPU Profiles, and Cooling Fans highlight specs for every catalogue item', () => {
    for (const product of INITIAL_CATALOGUE) {
      const highlights = getEnthusiastHighlightSpecs(product);
      assert.ok(
        highlights.length >= 2,
        `Expected at least 2 enthusiast highlight specs on ${product.id}, got ${highlights.length}`
      );
      const hasCooling = highlights.some((h) => h.id === 'cooling_fans');
      assert.ok(hasCooling, `Expected Cooling Fans / cooling spec on ${product.id}`);
    }
  });
});
