import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUp,
  Check,
  CheckCircle2,
  Cpu,
  Link2,
  Plus,
  Search,
  X,
  Zap,
} from 'lucide-react';
import type {
  CommunityBuild,
  CommunityBuildUseCase,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import type { CreateCommunityBuildPayload } from '../services/api';
import {
  filterAndSortCommunityBuilds,
  type CommunityBuildSort,
} from '../utils/communityBuilds';
import { buildShareableBuildUrl } from '../utils/buildShare';
import { formatCurrency } from '../utils/pricing';
import { getRegionConfig } from '../utils/regions';

interface CommunityBuildsViewProps {
  builds: CommunityBuild[];
  products: HardwareProduct[];
  activeBuild: PcBuildSelection;
  userHandle: string;
  region: RegionCode;
  upvotedBuildIds: string[];
  onUpvoteBuild: (id: string) => void;
  onLoadBuild: (build: PcBuildSelection) => void;
  onPublishBuild: (payload: CreateCommunityBuildPayload) => Promise<void>;
}

const USE_CASES: Array<'all' | CommunityBuildUseCase> = [
  'all',
  '4K Gaming',
  'Creator Workstation',
  '1440p Value',
  'AI / Compute',
  'Compact SFF',
];

const PUBLISH_USE_CASES: CommunityBuildUseCase[] = [
  '4K Gaming',
  'Creator Workstation',
  '1440p Value',
  'AI / Compute',
  'Compact SFF',
];

export function CommunityBuildsView({
  builds,
  products,
  activeBuild,
  userHandle,
  region,
  upvotedBuildIds,
  onUpvoteBuild,
  onLoadBuild,
  onPublishBuild,
}: CommunityBuildsViewProps) {
  const [useCaseFilter, setUseCaseFilter] = useState<'all' | CommunityBuildUseCase>('all');
  const [sortBy, setSortBy] = useState<CommunityBuildSort>('popular');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Publish modal state
  const [publishOpen, setPublishOpen] = useState(false);
  const [title, setTitle] = useState(activeBuild.name || 'Custom Enthusiast Build');
  const [publishUseCase, setPublishUseCase] = useState<CommunityBuildUseCase>('4K Gaming');
  const [summary, setSummary] = useState('');
  const [author, setAuthor] = useState(userHandle);
  const [submitting, setSubmitting] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  const regionCfg = getRegionConfig(region);
  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const filteredBuilds = useMemo(
    () =>
      filterAndSortCommunityBuilds(
        builds,
        { useCase: useCaseFilter, sortBy, search },
        products
      ),
    [builds, useCaseFilter, sortBy, search, products]
  );

  const activePartCount = [
    activeBuild.cpuId,
    activeBuild.motherboardId,
    activeBuild.gpuId,
    activeBuild.ramId,
    activeBuild.psuId,
    activeBuild.caseId,
  ].filter(Boolean).length;

  const handleCopyShareUrl = async (entry: CommunityBuild) => {
    const baseUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://siliconindex.app/';
    const url = buildShareableBuildUrl(baseUrl, entry.build, region);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard restrictions in headless contexts
    }
    setCopiedId(entry.id);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === entry.id ? null : curr));
    }, 2000);
  };

  const handleOpenPublish = () => {
    setTitle(activeBuild.name || 'Custom Enthusiast Build');
    setAuthor(userHandle);
    setPublishError(null);
    setPublishOpen(true);
  };

  const handlePublishSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPublishError(null);

    if (activePartCount < 3) {
      setPublishError('Select at least 3 components in PC Builder before sharing your build.');
      return;
    }
    if (!title.trim()) {
      setPublishError('Give your community build a clear title.');
      return;
    }
    if (!summary.trim()) {
      setPublishError('Add a short note covering thermals, noise, or workload tuning.');
      return;
    }
    if (!author.trim()) {
      setPublishError('Enter your builder handle.');
      return;
    }

    setSubmitting(true);
    try {
      await onPublishBuild({
        title: title.trim(),
        author: author.trim(),
        useCase: publishUseCase,
        summary: summary.trim(),
        build: { ...activeBuild, name: title.trim() },
      });
      setSummary('');
      setPublishOpen(false);
      setPublishNotice(`Published "${title.trim()}" to Community Builds.`);
      window.setTimeout(() => setPublishNotice(null), 3500);
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Unable to publish build.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="space-y-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
              Community Builds
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Explore, upvote, and load enthusiast PC configurations verified with live {regionCfg.name} ({regionCfg.currencyCode}) market pricing, compatibility scores, and TDP power budgets.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenPublish}
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 lg:self-auto dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Share Active Build
          </button>
        </div>

        {/* Use Case Filter Tabs + Search + Sort */}
        <div className="flex flex-col gap-3 pt-1 xl:flex-row xl:items-center xl:justify-between">
          <div
            className="flex items-center gap-0.5 overflow-x-auto rounded-lg bg-slate-100 p-1 sm:gap-1 dark:bg-slate-900"
            role="tablist"
            aria-label="Filter community builds by use case"
          >
            {USE_CASES.map((uc) => {
              const active = useCaseFilter === uc;
              return (
                <button
                  key={uc}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setUseCaseFilter(uc)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors sm:px-3 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {uc === 'all' ? 'All Builds' : uc}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search community builds"
                placeholder="Search Ryzen 9, RTX 5090, ProArt..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              aria-label="Sort community builds"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CommunityBuildSort)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="popular">Most Upvoted</option>
              <option value="lowest_price">Lowest Live Price</option>
              <option value="highest_score">Highest Compatibility</option>
              <option value="newest">Newest Shared</option>
            </select>
          </div>
        </div>
      </section>

      {publishNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          {publishNotice}
        </div>
      )}

      {/* Results Count */}
      <div className="text-xs text-slate-500 dark:text-slate-400">
        Showing{' '}
        <strong className="font-mono text-slate-900 tabular-nums dark:text-slate-100">
          {filteredBuilds.length}
        </strong>{' '}
        community PC build{filteredBuilds.length === 1 ? '' : 's'} · Sorted by{' '}
        {sortBy === 'popular'
          ? 'upvotes'
          : sortBy === 'lowest_price'
          ? 'lowest live price'
          : sortBy === 'highest_score'
          ? 'compatibility score'
          : 'newest'}
      </div>

      {/* Community Builds Grid */}
      {filteredBuilds.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No community builds match your filter
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Clear your search or switch back to All Builds.
          </p>
          <button
            type="button"
            onClick={() => {
              setUseCaseFilter('all');
              setSearch('');
            }}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            Show All Builds
          </button>
        </div>
      ) : (
        <div
          data-testid="community-builds-grid"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          {filteredBuilds.map(({ entry, analysis }) => {
            const hasUpvoted = upvotedBuildIds.includes(entry.id);
            const slots: Array<{ label: string; id?: string }> = [
              { label: 'CPU', id: entry.build.cpuId },
              { label: 'GPU', id: entry.build.gpuId },
              { label: 'Motherboard', id: entry.build.motherboardId },
              { label: 'Memory', id: entry.build.ramId },
              { label: 'PSU', id: entry.build.psuId },
              { label: 'Chassis', id: entry.build.caseId },
            ];

            return (
              <article
                key={entry.id}
                data-testid={`community-build-card-${entry.id}`}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-blue-600 dark:text-blue-400">
                        {entry.useCase}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>by {entry.author}</span>
                      {entry.verified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {entry.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => onUpvoteBuild(entry.id)}
                    aria-pressed={hasUpvoted}
                    data-testid={`upvote-build-${entry.id}`}
                    aria-label={`Upvote ${entry.title} (${entry.upvotes} upvotes)`}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                      hasUpvoted
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-blue-400 dark:hover:text-blue-400'
                    }`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                    <span>{entry.upvotes}</span>
                  </button>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {entry.summary}
                </p>

                {/* Live Telemetry Summary Strip */}
                <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-100 py-3 sm:grid-cols-4 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Live Market Total
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                      {formatCurrency(analysis.totalPrice, region)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Cost Tier
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {analysis.marketCostTier.tier}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Compat Score
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {analysis.compatibilityScore.score}/100
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Power Estimate
                    </div>
                    <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      <Zap className="h-3.5 w-3.5 text-amber-500" />
                      {analysis.powerEstimate.totalEstimatedWatts} W
                    </div>
                  </div>
                </div>

                {/* Component Manifest */}
                <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                  {slots.map((slot) => {
                    const part = slot.id ? productById.get(slot.id) : undefined;
                    return (
                      <div key={slot.label} className="min-w-0">
                        <dt className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {slot.label}
                        </dt>
                        <dd className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {part ? part.name : 'Not selected'}
                        </dd>
                      </div>
                    );
                  })}
                </dl>

                {/* Actions */}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                  <button
                    type="button"
                    onClick={() => onLoadBuild(entry.build)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    Load in PC Builder
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareUrl(entry)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copiedId === entry.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        Copied Link
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        Copy Share Link
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Publish Active Build Modal */}
      {publishOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Share Active Build to Community"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Share Your Active PC Build
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Publishes your current PC Builder configuration ({activePartCount}/6 parts selected).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                aria-label="Close share build dialog"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePublishSubmit} className="space-y-4 p-6">
              <div>
                <label
                  htmlFor="community-build-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Build Title
                </label>
                <input
                  id="community-build-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="community-build-usecase"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Primary Use Case
                  </label>
                  <select
                    id="community-build-usecase"
                    value={publishUseCase}
                    onChange={(e) => setPublishUseCase(e.target.value as CommunityBuildUseCase)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {PUBLISH_USE_CASES.map((uc) => (
                      <option key={uc} value={uc}>
                        {uc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="community-build-author"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Builder Handle
                  </label>
                  <input
                    id="community-build-author"
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="community-build-summary"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Build Notes &amp; Tuning Summary
                </label>
                <textarea
                  id="community-build-summary"
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Share cooling setup, acoustic results, undervolt/EXPO settings, or target resolution..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              {publishError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                  {publishError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPublishOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Publishing...' : 'Publish to Community'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
