import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { getSimilarProducts, getTrendingProducts } from './recommendations.ts';

describe('recommendations utilities', () => {
  it('returns top trending products capped at requested limit with trend tags', () => {
    const trending = getTrendingProducts(INITIAL_CATALOGUE, 6);
    assert.equal(trending.length, 6);
    for (let i = 1; i < trending.length; i += 1) {
      assert.ok(trending[i - 1].trendScore >= trending[i].trendScore);
    }
    assert.ok(trending.every((t) => t.trendTag.length > 0));
  });

  it('finds similar GPUs first when viewing a GPU and excludes self', () => {
    const rtx5090 = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5090-fe')!;
    const similar = getSimilarProducts(rtx5090, INITIAL_CATALOGUE, 4);
    assert.equal(similar.length, 4);
    assert.ok(!similar.some((p) => p.id === rtx5090.id));
    // The other 2 GPUs in the catalogue must rank first
    assert.equal(similar[0].componentType, 'gpu');
    assert.equal(similar[1].componentType, 'gpu');
  });

  it('finds similar laptops when viewing a laptop', () => {
    const zephyrus = INITIAL_CATALOGUE.find((p) => p.id === 'laptop-rog-zephyrus-g16-2026')!;
    const similar = getSimilarProducts(zephyrus, INITIAL_CATALOGUE, 4);
    assert.equal(similar[0].category, 'laptop');
    assert.notEqual(similar[0].id, zephyrus.id);
  });
});
