/**
 * SiliconIndex - Pure TypeScript Hardware Compatibility, Pricing & Telemetry Engine.
 * Excludes browser DOM/Canvas helpers (renderBuildSummaryCard) from this portable barrel.
 */

export type * from './src/types/hardware.ts';
export * from './src/data/catalogue.ts';

export {
  BLOG_CATEGORIES,
  INITIAL_BLOG_POSTS,
  estimateReadTimeMinutes,
  validateBlogPostInput,
  getTodayIsoDate as getBlogTodayIsoDate,
  parseBlogParagraphs,
  splitBodyParagraphs,
  extractPlainExcerpt,
  parseMarkdownBlocks,
  parseInlineMarkdown,
  generateBuildMarkdownSnippet,
  filterAndSortBlogPosts,
  type MarkdownBlock,
  type InlineToken,
  type BlogValidationInput,
} from './src/utils/blog.ts';

export {
  collectBuildExportRows,
  getCompatibilityVerdictLabel,
  generateBuildMarkdown,
  slugifyBuildFilename,
  type BuildExportRow,
} from './src/utils/buildExport.ts';

export * from './src/utils/buildHealth.ts';
export * from './src/utils/buildShare.ts';
export * from './src/utils/buildVersionsAndAnalytics.ts';
export * from './src/utils/builderCostAndSearch.ts';
export * from './src/utils/communityBuilds.ts';
export * from './src/utils/compatibility.ts';
export * from './src/utils/featureRequestsAndFeedback.ts';
export * from './src/utils/filtering.ts';
export * from './src/utils/gpuBenchmarks.ts';
export * from './src/utils/overclocking.ts';
export * from './src/utils/powerChartAnd3d.ts';
export * from './src/utils/priceVolatilityAndReleases.ts';
export * from './src/utils/pricing.ts';
export * from './src/utils/productShare.ts';
export * from './src/utils/qrCodeUtils.ts';
export * from './src/utils/recentHistory.ts';
export * from './src/utils/recommendations.ts';
export * from './src/utils/regions.ts';
export * from './src/utils/storeBranding.ts';
export * from './src/utils/thermalAndPowerWarnings.ts';
export * from './src/utils/trustAndUpgradability.ts';
export * from './src/utils/warranty.ts';
export * from './src/utils/warrantyPdf.ts';
