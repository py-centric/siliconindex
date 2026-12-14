import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import {
  countActiveFilters,
  DEFAULT_FILTERS,
  extractFilterOptions,
  filterAndSortCatalogue,
} from './filtering.ts';

test('filterAndSortCatalogue filters by category and socket accurately', () => {
  const am5Parts = filterAndSortCatalogue(INITIAL_CATALOGUE, {
    ...DEFAULT_FILTERS,
    category: 'component',
    socket: 'AM5',
  });
  assert.ok(am5Parts.length >= 3);
  assert.ok(am5Parts.every((p) => p.compatibility.socket === 'AM5'));
});

test('filterAndSortCatalogue filters by search query across specs and highlights', () => {
  const oledDevices = filterAndSortCatalogue(INITIAL_CATALOGUE, {
    ...DEFAULT_FILTERS,
    search: 'OLED',
  });
  assert.ok(oledDevices.length >= 2);
  assert.ok(oledDevices.some((p) => p.id === 'laptop-rog-zephyrus-g16-2026'));
  assert.ok(oledDevices.some((p) => p.id === 'console-steam-deck-oled-1tb'));
});

test('filterAndSortCatalogue sorts by lowest_price ascending', () => {
  const sorted = filterAndSortCatalogue(INITIAL_CATALOGUE, {
    ...DEFAULT_FILTERS,
    sortBy: 'lowest_price',
  });
  assert.ok(sorted.length > 5);
  assert.equal(sorted[0].id, 'psu-corsair-rm750e-atx31');
});

test('extractFilterOptions and countActiveFilters work deterministically', () => {
  const opts = extractFilterOptions(INITIAL_CATALOGUE);
  assert.ok(opts.sockets.includes('AM5'));
  assert.ok(opts.sockets.includes('LGA1851'));
  assert.ok(opts.brands.includes('NVIDIA'));

  assert.equal(countActiveFilters(DEFAULT_FILTERS), 0);
  assert.equal(
    countActiveFilters({
      ...DEFAULT_FILTERS,
      category: 'component',
      socket: 'AM5',
      maxPriceCents: 120_000n,
    }),
    3
  );
});
