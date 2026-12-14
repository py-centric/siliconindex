import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE, INITIAL_COMMUNITY_BUILDS } from '../data/catalogue.ts';
import { filterAndSortCommunityBuilds } from './communityBuilds.ts';

test('filterAndSortCommunityBuilds sorts by popularity (upvotes) descending by default', () => {
  const results = filterAndSortCommunityBuilds(
    INITIAL_COMMUNITY_BUILDS,
    { useCase: 'all', sortBy: 'popular', search: '' },
    INITIAL_CATALOGUE
  );
  assert.equal(results.length, INITIAL_COMMUNITY_BUILDS.length);
  for (let i = 1; i < results.length; i++) {
    assert.ok(results[i - 1].entry.upvotes >= results[i].entry.upvotes);
  }
  assert.equal(results[0].entry.id, 'cb-01');
});

test('filterAndSortCommunityBuilds filters by useCase and search across part names', () => {
  const creatorBuilds = filterAndSortCommunityBuilds(
    INITIAL_COMMUNITY_BUILDS,
    { useCase: 'Creator Workstation', sortBy: 'popular', search: '' },
    INITIAL_CATALOGUE
  );
  assert.equal(creatorBuilds.length, 1);
  assert.equal(creatorBuilds[0].entry.id, 'cb-02');

  const rtx5080Builds = filterAndSortCommunityBuilds(
    INITIAL_COMMUNITY_BUILDS,
    { useCase: 'all', sortBy: 'lowest_price', search: '5080' },
    INITIAL_CATALOGUE
  );
  assert.ok(rtx5080Builds.length >= 2);
  assert.ok(rtx5080Builds[0].analysis.totalPriceCents <= rtx5080Builds[1].analysis.totalPriceCents);
});
