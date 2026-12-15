import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeftRight,
  BarChart3,
  Bot,
  Check,
  CopyPlus,
  Cpu,
  GitBranch,
  Layers,
  Sparkles,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import {
  calculateAiBuildBenchmarks,
  calculateBuildAnalytics,
  compareBuildVersions,
  computeBuildAggregatePerfIndex,
  createDefaultBuildVersions,
  inferVersionTagFromLabel,
  type BuildVersionEntry,
  type BuildVersionTag,
  type ComponentPerfPriceBarDatum,
} from '../utils/buildVersionsAndAnalytics';
import { analyzePcBuild, type OverclockPowerDeltas } from '../utils/compatibility';
import { formatCurrency } from '../utils/pricing';
import { formatLocalAmount, getRegionConfig } from '../utils/regions';

const VERSIONS_STORAGE_KEY = 'siliconindex_build_versions_v1';

function loadPersistedBuildVersions(): BuildVersionEntry[] {
  if (typeof window === 'undefined') return createDefaultBuildVersions();
  try {
    const raw = localStorage.getItem(VERSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultBuildVersions();
}

function getTagBadgeStyle(tag: BuildVersionTag): string {
  switch (tag) {
    case 'Final Build':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'Budget Variant':
      return 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    case 'AI Workstation':
      return 'border-purple-500/40 bg-purple-500/12 text-purple-700 dark:text-purple-300';
    case 'Draft':
      return 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300';
    default:
      return 'border-blue-500/35 bg-blue-500/10 text-blue-700 dark:text-blue-300';
  }
}

interface BuilderVersionsManagerProps {
  activeBuild: PcBuildSelection;
  products: HardwareProduct[];
  region: RegionCode;
  onSelectVersionBuild: (build: PcBuildSelection) => void;
}

export function BuilderVersionsManager({
  activeBuild,
  products,
  region,
  onSelectVersionBuild,
}: BuilderVersionsManagerProps) {
  const [versions, setVersions] = useState<BuildVersionEntry[]>(() =>
    loadPersistedBuildVersions()
  );
  const [activeVersionId, setActiveVersionId] = useState<string>('ver-final-build');
  const [compareBaselineId, setCompareBaselineId] = useState<string>('ver-draft-1');
  const [newVersionLabel, setNewVersionLabel] = useState('');
  const [newVersionNotes, setNewVersionNotes] = useState('');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(VERSIONS_STORAGE_KEY, JSON.stringify(versions));
    } catch {
      // ignore storage quota errors
    }
  }, [versions]);

  const activeVersion = useMemo(
    () => versions.find((v) => v.id === activeVersionId) ?? versions[0],
    [versions, activeVersionId]
  );

  const baselineVersion = useMemo(
    () =>
      versions.find((v) => v.id === compareBaselineId) ??
      versions.find((v) => v.id !== activeVersion?.id) ??
      versions[0],
    [versions, compareBaselineId, activeVersion]
  );

  // Live synthesized version representing current activeBuild state
  const currentLiveVersion: BuildVersionEntry = useMemo(
    () => ({
      id: activeVersion?.id ?? 'ver-live',
      versionLabel: activeVersion?.versionLabel ?? (activeBuild.name || 'Current Build'),
      tag: activeVersion?.tag ?? 'Custom Iteration',
      notes: activeVersion?.notes ?? '',
      build: activeBuild,
      updatedAt: new Date().toISOString(),
    }),
    [activeVersion, activeBuild]
  );

  const versionDiff = useMemo(() => {
    if (!baselineVersion) return null;
    return compareBuildVersions(baselineVersion, currentLiveVersion, products);
  }, [baselineVersion, currentLiveVersion, products]);

  const handleSwitchVersion = (version: BuildVersionEntry) => {
    setActiveVersionId(version.id);
    if (compareBaselineId === version.id) {
      const other = versions.find((v) => v.id !== version.id);
      if (other) setCompareBaselineId(other.id);
    }
    onSelectVersionBuild({ ...version.build });
    setStatusFeedback(`Switched to build version "${version.versionLabel}".`);
    setTimeout(() => setStatusFeedback(null), 2500);
  };

  const handleCreateVersion = (e: FormEvent) => {
    e.preventDefault();
    const label =
      newVersionLabel.trim() || `Iteration ${versions.length + 1}`;
    const tag = inferVersionTagFromLabel(label);
    const id = `ver-${Date.now().toString(36)}`;
    const nextEntry: BuildVersionEntry = {
      id,
      versionLabel: label,
      tag,
      notes:
        newVersionNotes.trim() ||
        `Snapshot of ${activeBuild.name || 'Custom Rig'} saved from PC Builder.`,
      build: {
        ...activeBuild,
        name: `${activeBuild.name.replace(/\s*-\s*.*$/, '')} - ${label}`,
      },
      updatedAt: new Date().toISOString(),
    };

    setVersions((prev) => [...prev, nextEntry]);
    setCompareBaselineId(activeVersionId);
    setActiveVersionId(id);
    setNewVersionLabel('');
    setNewVersionNotes('');
    onSelectVersionBuild(nextEntry.build);
    setStatusFeedback(`Saved new build version "${label}" (${tag}).`);
    setTimeout(() => setStatusFeedback(null), 3000);
  };

  const handleUpdateActiveVersion = () => {
    if (!activeVersion) return;
    setVersions((prev) =>
      prev.map((v) =>
        v.id === activeVersion.id
          ? {
              ...v,
              build: { ...activeBuild },
              updatedAt: new Date().toISOString(),
            }
          : v
      )
    );
    setStatusFeedback(`Updated "${activeVersion.versionLabel}" with current components.`);
    setTimeout(() => setStatusFeedback(null), 2500);
  };

  const handleDeleteVersion = (id: string) => {
    if (versions.length <= 1) return;
    const remaining = versions.filter((v) => v.id !== id);
    setVersions(remaining);
    if (activeVersionId === id) {
      setActiveVersionId(remaining[0].id);
      onSelectVersionBuild({ ...remaining[0].build });
    }
  };

  return (
    <section
      data-testid="builder-versions-panel"
      aria-label="Build Versions and Project Iterations"
      className="glass-surface rounded-[28px] p-6"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-4 lg:flex-row lg:items-center dark:border-slate-800/80">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <GitBranch className="h-3.5 w-3.5" />
              Project Build Versions · Iterative Rig Snapshots
            </span>
            <span className="rounded-full bg-slate-200/75 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {versions.length} Saved Iterations
            </span>
          </div>
          <h2 className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-50">
            Save, Compare &amp; Switch Between Build Iterations
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Maintain parallel project variants (e.g., Draft 1, Final Build, Budget Variant, or AI Workstation) and inspect exact slot &amp; price deltas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="update-active-version-btn"
            onClick={handleUpdateActiveVersion}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Check className="h-3.5 w-3.5 text-emerald-500" />
            Overwrite &ldquo;{activeVersion?.versionLabel}&rdquo;
          </button>
        </div>
      </div>

      {statusFeedback && (
        <p
          data-testid="build-version-feedback"
          className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
        >
          {statusFeedback}
        </p>
      )}

      {/* Version Cards Grid */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {versions.map((ver) => {
          const isSelected = ver.id === activeVersion?.id;
          const verAnalysis = analyzePcBuild(ver.build, products);
          const verPerfIndex = computeBuildAggregatePerfIndex(ver.build, products);

          return (
            <div
              key={ver.id}
              data-testid={`build-version-card-${ver.id}`}
              className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                isSelected
                  ? 'border-blue-500/70 bg-white/95 shadow-md ring-2 ring-blue-500/20 dark:border-blue-400/70 dark:bg-slate-900/95'
                  : 'border-slate-200/80 bg-white/65 hover:border-slate-300 hover:bg-white/90 dark:border-slate-800/80 dark:bg-slate-950/50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${getTagBadgeStyle(
                      ver.tag
                    )}`}
                  >
                    {ver.tag}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isSelected && (
                      <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        Active
                      </span>
                    )}
                    {versions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteVersion(ver.id)}
                        aria-label={`Delete version ${ver.versionLabel}`}
                        className="rounded-lg p-1 text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {ver.versionLabel}
                  </h3>
                  <span className="font-mono text-sm font-extrabold text-slate-900 tabular-nums dark:text-slate-50">
                    {formatCurrency(verAnalysis.totalPrice, region)}
                  </span>
                </div>

                <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                  {ver.notes}
                </p>
              </div>

              <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-3 text-[11px] dark:border-slate-800/70">
                <div className="font-mono text-slate-600 tabular-nums dark:text-slate-300">
                  <span>Index {verPerfIndex}</span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>{verAnalysis.estimatedWatts}W</span>
                </div>

                <button
                  type="button"
                  data-testid={`build-version-tab-${ver.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSwitchVersion(ver)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                  }`}
                >
                  {isSelected ? '✓ Loaded' : `Switch to ${ver.versionLabel}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create New Iteration Form + Live Iteration Delta Comparison Bar */}
      <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200/80 pt-4 lg:grid-cols-12 dark:border-slate-800/80">
        <form
          onSubmit={handleCreateVersion}
          className="flex flex-col gap-2 sm:flex-row sm:items-center lg:col-span-6"
        >
          <input
            type="text"
            data-testid="new-version-label-input"
            aria-label="New build version label"
            value={newVersionLabel}
            onChange={(e) => setNewVersionLabel(e.target.value)}
            placeholder="New version name (e.g., Draft 2, AI Workstation, Silent Variant)..."
            className="flex-1 rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            data-testid="save-build-version-btn"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <CopyPlus className="h-3.5 w-3.5" />
            Save New Version
          </button>
        </form>

        {/* Version Comparison Strip */}
        {versionDiff && baselineVersion && (
          <div
            data-testid="build-version-diff-strip"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs lg:col-span-6 dark:border-slate-800/80 dark:bg-slate-900/60"
          >
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-blue-500" />
              <label
                htmlFor="compare-version-select"
                className="font-medium text-slate-600 dark:text-slate-300"
              >
                Compare vs:
              </label>
              <select
                id="compare-version-select"
                data-testid="compare-version-select"
                value={baselineVersion.id}
                onChange={(e) => setCompareBaselineId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.versionLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
              <span
                className={`font-bold ${
                  versionDiff.priceDeltaUsd <= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {versionDiff.priceDeltaUsd >= 0
                  ? `+${formatCurrency(versionDiff.priceDeltaUsd, region)}`
                  : `-${formatCurrency(Math.abs(versionDiff.priceDeltaUsd), region)}`}
              </span>
              <span className="text-slate-400">·</span>
              <span
                className={`font-bold ${
                  versionDiff.perfIndexDelta >= 0
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {versionDiff.perfIndexDelta >= 0
                  ? `+${versionDiff.perfIndexDelta}`
                  : versionDiff.perfIndexDelta}{' '}
                Index
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600 dark:text-slate-300">
                {versionDiff.changedSlots.length} slot diff
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// =============================================================================
// Dedicated Build Analytics (Perf-to-Price Bar Chart) + AI Build Benchmarks
// =============================================================================

interface BuilderAnalyticsAndAiPanelProps {
  activeBuild: PcBuildSelection;
  products: HardwareProduct[];
  region: RegionCode;
  theme: 'light' | 'dark';
  overclockDeltas?: OverclockPowerDeltas;
  onLoadAiPresetBuild?: () => void;
}

interface AnalyticsTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ComponentPerfPriceBarDatum }>;
  region: RegionCode;
}

function PerfPriceTooltip({ active, payload, region }: AnalyticsTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0].payload;

  return (
    <div className="glass-popover rounded-2xl px-3.5 py-2.5 text-xs">
      <div className="font-semibold text-slate-900 dark:text-slate-100">
        {d.shortSlot} · {d.componentName}
      </div>
      <div className="mt-1 space-y-0.5 font-mono text-[11px] tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Value Efficiency Score:</span>
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            {d.valueEfficiencyScore} / 100 ({d.valueRating})
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Perf Index / $100:</span>
          <span className="font-bold text-blue-600 dark:text-blue-400">
            {d.perfPer100Usd} pts/$100
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Best Landed Price:</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {formatLocalAmount(d.priceLocal, region)} ({d.budgetSharePct}% of build)
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Benchmark Index:</span>
          <span className="text-slate-700 dark:text-slate-300">
            {d.baselineScore} / 1000 ({d.perfContributionPct}% share)
          </span>
        </div>
      </div>
    </div>
  );
}

export function BuilderAnalyticsAndAiPanel({
  activeBuild,
  products,
  region,
  theme,
  overclockDeltas,
  onLoadAiPresetBuild,
}: BuilderAnalyticsAndAiPanelProps) {
  const [chartMetric, setChartMetric] = useState<
    'valueScore' | 'perfPer100Usd' | 'budgetVsPerf'
  >('valueScore');

  const analytics = useMemo(
    () => calculateBuildAnalytics(activeBuild, products, region),
    [activeBuild, products, region]
  );

  const aiReport = useMemo(
    () => calculateAiBuildBenchmarks(activeBuild, products, overclockDeltas),
    [activeBuild, products, overclockDeltas]
  );

  const regionCfg = getRegionConfig(region);
  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.25)';
  const axisTickColor = isDark ? '#94A3B8' : '#64748B';

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left 7 Cols: Dedicated Build Analytics (Performance-to-Price Bar Chart) */}
      <section
        data-testid="builder-analytics-panel"
        aria-label="Build Analytics Performance-to-Price Ratios"
        className="glass-surface flex flex-col justify-between space-y-5 rounded-[28px] p-6 lg:col-span-7"
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Build Analytics · Component Value Efficiency
                </span>
                <span
                  data-testid="analytics-overall-value-badge"
                  className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300"
                >
                  Value Score {analytics.overallValueScore}/100
                </span>
              </div>
              <h2 className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-50">
                Performance-to-Price Ratios Across Active Build
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {analytics.summary}
              </p>
            </div>

            <div
              role="group"
              aria-label="Performance-to-price bar chart metric"
              className="inline-flex flex-wrap items-center gap-1 rounded-full bg-slate-200/75 p-1 dark:bg-slate-800/85"
            >
              <button
                type="button"
                data-testid="analytics-metric-valueScore"
                aria-pressed={chartMetric === 'valueScore'}
                onClick={() => setChartMetric('valueScore')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  chartMetric === 'valueScore'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-emerald-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Value Efficiency (0-100)
              </button>
              <button
                type="button"
                data-testid="analytics-metric-perfPer100Usd"
                aria-pressed={chartMetric === 'perfPer100Usd'}
                onClick={() => setChartMetric('perfPer100Usd')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  chartMetric === 'perfPer100Usd'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-emerald-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Index pts / $100
              </button>
              <button
                type="button"
                data-testid="analytics-metric-budgetVsPerf"
                aria-pressed={chartMetric === 'budgetVsPerf'}
                onClick={() => setChartMetric('budgetVsPerf')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  chartMetric === 'budgetVsPerf'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-emerald-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Spend % vs Perf %
              </button>
            </div>
          </div>

          {/* 3 Summary KPI Cards */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white/65 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/50">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Top Perf-to-Price Leader
              </div>
              <div
                data-testid="analytics-best-value-part"
                className="mt-1 truncate text-xs font-bold text-slate-900 dark:text-slate-100"
              >
                {analytics.bestValueComponent?.shortName ?? '-'}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                {analytics.bestValueComponent
                  ? `${analytics.bestValueComponent.valueEfficiencyScore}/100 (${analytics.bestValueComponent.perfPer100Usd} pts/$100)`
                  : 'Select parts'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white/65 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/50">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Avg Perf Index per $100
              </div>
              <div className="mt-1 font-mono text-base font-extrabold text-slate-900 tabular-nums dark:text-slate-100">
                {analytics.averagePerfPer100Usd} pts
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Across {analytics.bars.length} configured slots
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white/65 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/50">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Primary Budget Anchor
              </div>
              <div className="mt-1 truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                {analytics.highestSpendComponent?.shortName ?? '-'}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-blue-600 dark:text-blue-400">
                {analytics.highestSpendComponent
                  ? `${analytics.highestSpendComponent.budgetSharePct}% of total (${formatCurrency(
                      analytics.highestSpendComponent.priceUsd,
                      region
                    )})`
                  : '-'}
              </div>
            </div>
          </div>

          {/* Recharts Bar Chart of Component Performance-to-Price Ratios */}
          <div
            data-testid="build-analytics-perf-price-chart"
            role="img"
            aria-label={`Recharts bar chart of performance-to-price ratios (${chartMetric}) for selected build components`}
            className="mt-5 h-[260px] w-full min-w-0"
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              {chartMetric === 'budgetVsPerf' ? (
                <BarChart
                  data={analytics.bars}
                  margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                  <XAxis
                    dataKey="shortSlot"
                    tick={{
                      fill: axisTickColor,
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    tickLine={false}
                    axisLine={{ stroke: gridColor }}
                  />
                  <YAxis
                    width={46}
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{
                      fill: axisTickColor,
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip
                    content={<PerfPriceTooltip region={region} />}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono, monospace' }}
                  />
                  <Bar
                    dataKey="budgetSharePct"
                    name="Budget Share %"
                    fill="#6366f1"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="perfContributionPct"
                    name="Perf Index Share %"
                    fill="#10b981"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : (
                <BarChart
                  data={analytics.bars}
                  margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                  <XAxis
                    dataKey="shortSlot"
                    tick={{
                      fill: axisTickColor,
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    tickLine={false}
                    axisLine={{ stroke: gridColor }}
                  />
                  <YAxis
                    width={46}
                    domain={chartMetric === 'valueScore' ? [0, 100] : ['auto', 'auto']}
                    tick={{
                      fill: axisTickColor,
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip
                    content={<PerfPriceTooltip region={region} />}
                  />
                  <Bar
                    dataKey={
                      chartMetric === 'valueScore'
                        ? 'valueEfficiencyScore'
                        : 'perfPer100Usd'
                    }
                    name={
                      chartMetric === 'valueScore'
                        ? 'Value Efficiency Score (0-100)'
                        : 'Perf Index Points per $100'
                    }
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  >
                    {analytics.bars.map((entry) => (
                      <Cell
                        key={entry.productId}
                        fill={
                          entry.valueEfficiencyScore >= 88
                            ? '#10b981'
                            : entry.valueEfficiencyScore >= 78
                            ? '#3b82f6'
                            : '#6366f1'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Component Perf-to-Price Table Breakdown */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-3.5 sm:grid-cols-3 dark:border-slate-800/80">
          {analytics.bars.map((b) => (
            <div
              key={b.productId}
              className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-white/60 px-2.5 py-1.5 text-[11px] dark:border-slate-800/70 dark:bg-slate-950/45"
            >
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                <strong>{b.shortSlot}:</strong> {b.shortName}
              </span>
              <span className="ml-1.5 shrink-0 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {b.valueEfficiencyScore}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Right 5 Cols: AI Benchmarks for AI Builds (LLM Token/s, Diffusion, Tensor TOPS) */}
      <section
        data-testid="builder-ai-benchmarks-panel"
        aria-label="AI Benchmarks for AI Builds"
        className="glass-surface flex flex-col justify-between space-y-5 rounded-[28px] p-6 lg:col-span-5"
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200/80 pb-4 dark:border-slate-800/80">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  <Bot className="h-3.5 w-3.5" />
                  AI Compute &amp; Local LLM Benchmarks
                </span>
                <span
                  data-testid="ai-build-tier-badge"
                  className="inline-flex items-center gap-1 rounded-full border border-purple-500/35 bg-purple-500/10 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 dark:text-purple-300"
                >
                  <Sparkles className="h-3 w-3" />
                  {aiReport.aiTier}
                </span>
              </div>
              <h2 className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-50">
                AI Workload Throughput ({aiReport.vramGb}GB VRAM · {aiReport.systemRamGb}GB RAM)
              </h2>
            </div>

            {onLoadAiPresetBuild && (
              <button
                type="button"
                data-testid="load-ai-preset-build-btn"
                onClick={onLoadAiPresetBuild}
                className="inline-flex items-center gap-1 rounded-full border border-purple-500/35 bg-purple-50/80 px-3 py-1 text-xs font-semibold text-purple-800 hover:bg-purple-100 dark:bg-purple-950/50 dark:text-purple-200"
              >
                <Zap className="h-3 w-3" />
                Optimize for AI
              </button>
            )}
          </div>

          {/* AI Hardware Telemetry Strip */}
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center font-mono text-xs tabular-nums">
            <div className="rounded-2xl border border-slate-200/80 bg-white/65 p-3 dark:border-slate-800/80 dark:bg-slate-950/50">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                FP8 Tensor Compute
              </div>
              <div
                data-testid="ai-combined-tensor-tops"
                className="mt-0.5 text-sm font-extrabold text-purple-700 dark:text-purple-300"
              >
                {aiReport.combinedTensorTopsFp8.toLocaleString()} TOPS
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/65 p-3 dark:border-slate-800/80 dark:bg-slate-950/50">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                VRAM Bandwidth
              </div>
              <div className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {aiReport.gpuBandwidthGbs.toLocaleString()} GB/s
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/65 p-3 dark:border-slate-800/80 dark:bg-slate-950/50">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                AI Perf / 100W
              </div>
              <div className="mt-0.5 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                {aiReport.aiPerfPerWatt} tok/s
              </div>
            </div>
          </div>

          {/* AI Workloads Benchmark Cards */}
          <div className="mt-4 space-y-3">
            {aiReport.workloads.map((w) => {
              const pctOfTarget = Math.min(
                100,
                Math.round((w.score / Math.max(1, w.baselineTarget)) * 100)
              );
              return (
                <div
                  key={w.id}
                  data-testid={`ai-workload-card-${w.id}`}
                  className="rounded-2xl border border-slate-200/80 bg-white/70 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/55"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                          {w.workloadName}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                        w.fitStatus === 'Full VRAM Fit'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : w.fitStatus === 'Hybrid RAM Offload'
                          ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {w.fitStatus}
                    </span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <div className="font-mono text-lg font-extrabold text-slate-900 tabular-nums dark:text-slate-50">
                      <span data-testid={`ai-workload-score-${w.id}`}>{w.score}</span>{' '}
                      <span className="text-xs font-semibold text-purple-600 dark:text-purple-400">
                        {w.unit}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Req. ~{w.vramRequiredGb}GB VRAM
                    </span>
                  </div>

                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-600 to-indigo-500 transition-all duration-300"
                      style={{ width: `${pctOfTarget}%` }}
                    />
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {w.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* AI Build Advisory Footer */}
        <div className="rounded-2xl border border-purple-500/25 bg-purple-50/50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-purple-400/25 dark:bg-purple-950/30 dark:text-slate-200">
          <strong className="font-semibold text-purple-800 dark:text-purple-300">
            AI Rig Guidance ({regionCfg.currencyCode}):
          </strong>{' '}
          {aiReport.recommendation}
        </div>
      </section>
    </div>
  );
}
