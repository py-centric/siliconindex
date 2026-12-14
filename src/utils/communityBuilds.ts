import type {
  CommunityBuild,
  CommunityBuildUseCase,
  HardwareProduct,
} from '../types/hardware.ts';
import { analyzePcBuild, type BuildAnalysis } from './compatibility.ts';

export type CommunityBuildSort = 'popular' | 'lowest_price' | 'highest_score' | 'newest';

export interface CommunityBuildFilterOptions {
  useCase: 'all' | CommunityBuildUseCase;
  sortBy: CommunityBuildSort;
  search: string;
}

export interface EnrichedCommunityBuild {
  entry: CommunityBuild;
  analysis: BuildAnalysis;
}

export function filterAndSortCommunityBuilds(
  builds: CommunityBuild[],
  options: CommunityBuildFilterOptions,
  catalogue: HardwareProduct[]
): EnrichedCommunityBuild[] {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const query = options.search.trim().toLowerCase();

  const enriched: EnrichedCommunityBuild[] = builds
    .filter((entry) => {
      if (options.useCase !== 'all' && entry.useCase !== options.useCase) {
        return false;
      }
      if (!query) return true;
      const partNames = [
        entry.build.cpuId,
        entry.build.motherboardId,
        entry.build.gpuId,
        entry.build.ramId,
        entry.build.psuId,
        entry.build.caseId,
      ]
        .map((id) => (id ? byId.get(id)?.name ?? '' : ''))
        .join(' ');
      const haystack = `${entry.title} ${entry.author} ${entry.useCase} ${entry.summary} ${partNames}`.toLowerCase();
      return haystack.includes(query);
    })
    .map((entry) => ({
      entry,
      analysis: analyzePcBuild(entry.build, catalogue),
    }));

  enriched.sort((a, b) => {
    switch (options.sortBy) {
      case 'lowest_price':
        return a.analysis.totalPriceCents < b.analysis.totalPriceCents
          ? -1
          : a.analysis.totalPriceCents > b.analysis.totalPriceCents
          ? 1
          : 0;
      case 'highest_score':
        return (
          b.analysis.compatibilityScore.score - a.analysis.compatibilityScore.score ||
          b.entry.upvotes - a.entry.upvotes
        );
      case 'newest':
        return (
          new Date(b.entry.createdAt).getTime() - new Date(a.entry.createdAt).getTime()
        );
      case 'popular':
      default:
        return (
          b.entry.upvotes - a.entry.upvotes ||
          new Date(b.entry.createdAt).getTime() - new Date(a.entry.createdAt).getTime()
        );
    }
  });

  return enriched;
}
