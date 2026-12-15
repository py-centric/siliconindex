import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Flame,
  Gauge,
  Link2,
  QrCode,
  Ruler,
  Scale,
  ThumbsUp,
  Upload,
  Wrench,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  CommunityCompatibilityReport,
  CompatibilityVerdict,
  ComponentType,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import type { CreateCompatibilityPayload } from '../services/api';
import {
  analyzePcBuild,
  evaluateUpgradePath,
  validateComponentClearance,
  type BuildTierLabel,
  type CompatibilityScoreGrade,
  type MarketCostTierLabel,
} from '../utils/compatibility';
import {
  buildQuickShareUrl,
  parseShareableBuildUrl,
} from '../utils/buildShare';
import {
  calculateOverclockTelemetry,
  getOverclockPreset,
  type OverclockPresetId,
} from '../utils/overclocking';
import { extractBuildMetadataFromPng } from '../utils/qrCodeUtils';
import { formatCurrency, getBestOffer } from '../utils/pricing';
import { getRegionConfig, localizeRetailerName } from '../utils/regions';
import {
  getBrandTrustProfile,
  getRetailerTrustProfile,
} from '../utils/trustAndUpgradability';
import { BuildExportModal } from './BuildExportModal';
import { BuilderCostAndTaxPanel } from './BuilderCostAndTaxPanel';
import { BuilderHealthGaugeCard } from './BuilderHealthGaugeCard';
import { BuilderPowerConsumptionChart } from './BuilderPowerConsumptionChart';
import { BuilderPredictiveSearchAndCarousel } from './BuilderPredictiveSearchAndCarousel';
import {
  BuilderAnalyticsAndAiPanel,
  BuilderVersionsManager,
} from './BuilderVersionsAndAnalytics';
import { BuilderThermalAndPowerWarningPanel } from './BuilderThermalAndPowerWarningPanel';
import type { CoolerProfileId } from '../utils/thermalAndPowerWarnings';
import { PcBuild3dExplainer } from './PcBuild3dExplainer';
import { Tooltip } from './Tooltip';

interface PcBuilderViewProps {
  products: HardwareProduct[];
  activeBuild: PcBuildSelection;
  savedBuilds: PcBuildSelection[];
  reports: CommunityCompatibilityReport[];
  compareIds: string[];
  userHandle: string;
  region: RegionCode;
  theme: 'light' | 'dark';
  onChangeBuild: (build: PcBuildSelection) => void;
  onSaveBuild: (build: PcBuildSelection) => void;
  onChangeRegion?: (region: RegionCode) => void;
  onToggleCompare: (productId: string) => void;
  onClearCompare: () => void;
  onOpenCompare: () => void;
  onSubmitReport: (payload: CreateCompatibilityPayload) => Promise<void>;
  onVoteHelpful: (id: string) => void;
}

function getTierTextClass(tier: BuildTierLabel): string {
  switch (tier) {
    case 'Budget':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Mid-Range':
      return 'text-blue-700 dark:text-blue-400';
    case 'Enthusiast':
      return 'text-indigo-700 dark:text-indigo-400';
    case 'Extreme':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

function getMarketTierStyles(tier: MarketCostTierLabel): {
  text: string;
  bar: string;
  badge: string;
} {
  switch (tier) {
    case 'Entry':
      return {
        text: 'text-emerald-700 dark:text-emerald-400',
        bar: 'bg-emerald-600 dark:bg-emerald-400',
        badge:
          'border-emerald-600/30 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300',
      };
    case 'Mid-range':
      return {
        text: 'text-blue-700 dark:text-blue-400',
        bar: 'bg-blue-600 dark:bg-blue-400',
        badge:
          'border-blue-600/30 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-950/50 dark:text-blue-300',
      };
    case 'High-end':
      return {
        text: 'text-indigo-700 dark:text-indigo-400',
        bar: 'bg-indigo-600 dark:bg-indigo-400',
        badge:
          'border-indigo-600/30 bg-indigo-50 text-indigo-800 dark:border-indigo-500/40 dark:bg-indigo-950/50 dark:text-indigo-300',
      };
    case 'Extreme':
      return {
        text: 'text-amber-700 dark:text-amber-400',
        bar: 'bg-amber-600 dark:bg-amber-400',
        badge:
          'border-amber-600/30 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-300',
      };
    default:
      return {
        text: 'text-slate-500 dark:text-slate-400',
        bar: 'bg-slate-400 dark:bg-slate-600',
        badge:
          'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
      };
  }
}

function getCompatScoreStyles(grade: CompatibilityScoreGrade): {
  text: string;
  bar: string;
} {
  switch (grade) {
    case 'Optimal':
      return {
        text: 'text-emerald-700 dark:text-emerald-400',
        bar: 'bg-emerald-600 dark:bg-emerald-400',
      };
    case 'Good':
      return {
        text: 'text-blue-700 dark:text-blue-400',
        bar: 'bg-blue-600 dark:bg-blue-400',
      };
    case 'Caution':
      return {
        text: 'text-amber-600 dark:text-amber-400',
        bar: 'bg-amber-500 dark:bg-amber-400',
      };
    case 'Incompatible':
      return {
        text: 'text-rose-600 dark:text-rose-400',
        bar: 'bg-rose-600 dark:bg-rose-500',
      };
    default:
      return {
        text: 'text-slate-500 dark:text-slate-400',
        bar: 'bg-slate-400 dark:bg-slate-600',
      };
  }
}

const MARKET_COST_TIERS: MarketCostTierLabel[] = ['Entry', 'Mid-range', 'High-end', 'Extreme'];

const OC_PRESET_OPTIONS: Array<{ id: OverclockPresetId; label: string; hint: string }> = [
  { id: 'eco', label: 'Eco', hint: 'Undervolted efficiency profile with lower power draw' },
  { id: 'stock', label: 'Stock', hint: 'Factory default clock, voltage, and power limit' },
  { id: 'performance', label: 'Perf OC', hint: 'Daily-stable boost offset with moderate power increase' },
  { id: 'extreme', label: 'Extreme', hint: 'Maximum boost and power limit - verify PSU headroom' },
];

const SLOTS: Array<{
  field: keyof Omit<PcBuildSelection, 'name' | 'storageId'>;
  type: ComponentType;
  label: string;
}> = [
  { field: 'cpuId', type: 'cpu', label: 'Processor (CPU)' },
  { field: 'motherboardId', type: 'motherboard', label: 'Motherboard' },
  { field: 'gpuId', type: 'gpu', label: 'Graphics Card (GPU)' },
  { field: 'ramId', type: 'ram', label: 'Memory Kit (RAM)' },
  { field: 'psuId', type: 'psu', label: 'Power Supply (PSU)' },
  { field: 'caseId', type: 'case', label: 'PC Case / Chassis' },
];

const PRESET_BUILDS: PcBuildSelection[] = [
  {
    name: 'AM5 4K Flagship',
    cpuId: 'cpu-ryzen-9-9950x3d',
    motherboardId: 'mb-msi-x870e-tomahawk',
    gpuId: 'gpu-rtx-5090-fe',
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-fractal-north-xl',
  },
  {
    name: 'Mid-Range Upgrade Baseline',
    cpuId: 'cpu-ryzen-7-9800x3d',
    motherboardId: 'mb-msi-x870e-tomahawk',
    gpuId: 'gpu-rx-9070-xt',
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-rm750e-atx31',
    caseId: 'case-fractal-north-xl',
  },
];

export function PcBuilderView({
  products,
  activeBuild,
  savedBuilds,
  reports,
  compareIds,
  userHandle,
  region,
  theme,
  onChangeBuild,
  onSaveBuild,
  onChangeRegion,
  onToggleCompare,
  onClearCompare,
  onOpenCompare,
  onSubmitReport,
  onVoteHelpful,
}: PcBuilderViewProps) {
  const [upgradeTargetId, setUpgradeTargetId] = useState<string>('gpu-rtx-5090-fe');
  const [onlyMatchingReports, setOnlyMatchingReports] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [quickShareOpen, setQuickShareOpen] = useState(false);
  const [quickShareCopiedMode, setQuickShareCopiedMode] = useState<'url' | 'forum' | null>(null);
  const [importUrlInput, setImportUrlInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [qrDecoding, setQrDecoding] = useState(false);
  const [cpuOcPreset, setCpuOcPreset] = useState<OverclockPresetId>('stock');
  const [gpuOcPreset, setGpuOcPreset] = useState<OverclockPresetId>('stock');
  const [coolerProfileId, setCoolerProfileId] = useState<CoolerProfileId>('aio-360mm-360w');
  const regionCfg = getRegionConfig(region);

  // Community compatibility form state
  const [verdict, setVerdict] = useState<CompatibilityVerdict>('verified_fit');
  const [biosNote, setBiosNote] = useState('');
  const [notes, setNotes] = useState('');
  const [handle, setHandle] = useState(userHandle);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const components = useMemo(
    () => products.filter((p) => p.category === 'component'),
    [products]
  );

  const comparedItems = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const selectedCpu = useMemo(
    () => components.find((c) => c.id === activeBuild.cpuId),
    [components, activeBuild.cpuId]
  );
  const selectedGpu = useMemo(
    () => components.find((c) => c.id === activeBuild.gpuId),
    [components, activeBuild.gpuId]
  );

  const cpuOcTelemetry = useMemo(
    () =>
      selectedCpu
        ? calculateOverclockTelemetry(selectedCpu, getOverclockPreset('cpu', cpuOcPreset))
        : null,
    [selectedCpu, cpuOcPreset]
  );
  const gpuOcTelemetry = useMemo(
    () =>
      selectedGpu
        ? calculateOverclockTelemetry(selectedGpu, getOverclockPreset('gpu', gpuOcPreset))
        : null,
    [selectedGpu, gpuOcPreset]
  );

  const overclockDeltas = useMemo(
    () => ({
      cpuDeltaWatts: cpuOcTelemetry?.powerDeltaWatts ?? 0,
      gpuDeltaWatts: gpuOcTelemetry?.powerDeltaWatts ?? 0,
    }),
    [cpuOcTelemetry, gpuOcTelemetry]
  );

  const [frontRadiatorInstalled, setFrontRadiatorInstalled] = useState(false);

  const analysis = useMemo(
    () => analyzePcBuild(activeBuild, products, overclockDeltas),
    [activeBuild, products, overclockDeltas]
  );

  const clearanceReport = useMemo(
    () =>
      validateComponentClearance(activeBuild, products, {
        frontRadiatorInstalled,
      }),
    [activeBuild, products, frontRadiatorInstalled]
  );

  const selectedPartIds = useMemo(
    () =>
      [
        activeBuild.cpuId,
        activeBuild.motherboardId,
        activeBuild.gpuId,
        activeBuild.ramId,
        activeBuild.psuId,
        activeBuild.caseId,
      ].filter((id): id is string => Boolean(id)),
    [activeBuild]
  );

  const quickShareSummary = useMemo(() => {
    const baseUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://siliconindex.app/';
    return buildQuickShareUrl(baseUrl, activeBuild, products, region);
  }, [activeBuild, products, region]);

  const handleCopyQuickShareUrl = async (mode: 'url' | 'forum' = 'url') => {
    const payload =
      mode === 'url'
        ? quickShareSummary.shortUrl
        : `**${activeBuild.name || 'Custom Rig'}** (${formatCurrency(analysis.totalPrice, region)} · ${analysis.estimatedWatts}W) - Quick Build Link: ${quickShareSummary.shortUrl}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(payload);
      }
    } catch {
      // Fallback if clipboard permission denied in iframe
    }
    setQuickShareCopiedMode(mode);
    setTimeout(() => setQuickShareCopiedMode(null), 2500);
  };

  const upgradeTarget = useMemo(
    () => components.find((p) => p.id === upgradeTargetId),
    [components, upgradeTargetId]
  );

  const upgradeDelta = useMemo(() => {
    if (!upgradeTarget) return null;
    return evaluateUpgradePath(activeBuild, upgradeTarget, products);
  }, [activeBuild, upgradeTarget, products]);

  const filteredReports = useMemo(() => {
    if (!onlyMatchingReports || selectedPartIds.length === 0) return reports;
    return reports.filter((r) =>
      r.partIds.some((pid) => selectedPartIds.includes(pid))
    );
  }, [reports, onlyMatchingReports, selectedPartIds]);

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (selectedPartIds.length < 2) {
      setFormError('Select at least 2 components in your build above before logging a compatibility check.');
      return;
    }
    if (!notes.trim()) {
      setFormError('Include physical clearance, thermal, or stability observations.');
      return;
    }
    if (!handle.trim()) {
      setFormError('Enter your contributor handle.');
      return;
    }

    const byId = new Map(products.map((p) => [p.id, p.name]));
    const summary = selectedPartIds
      .slice(0, 3)
      .map((id) => byId.get(id) ?? id)
      .join(' + ');

    setSubmitting(true);
    try {
      await onSubmitReport({
        partIds: selectedPartIds,
        partSummary: summary,
        verdict,
        biosOrFirmwareNote: biosNote.trim(),
        notes: notes.trim(),
        submittedBy: handle.trim(),
      });
      setBiosNote('');
      setNotes('');
      setFormSuccess('Community compatibility check published.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to post check.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCurrentBuild = () => {
    const cleanName = activeBuild.name.trim() || `Custom Rig ${savedBuilds.length + 1}`;
    onSaveBuild({ ...activeBuild, name: cleanName });
    setSaveFeedback(`Saved "${cleanName}" to your synced builds.`);
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  const applyImportedBuildText = (rawInput: string, sourceLabel: string): boolean => {
    const parsed = parseShareableBuildUrl(rawInput, products);
    if (!parsed.valid || !parsed.build) {
      setImportError(parsed.error ?? 'Could not parse build configuration from that input.');
      return false;
    }

    onChangeBuild(parsed.build);
    if (parsed.region && onChangeRegion && parsed.region !== region) {
      onChangeRegion(parsed.region);
    }

    setImportError(null);
    setImportUrlInput('');
    setImportModalOpen(false);
    const ignoredNote =
      parsed.ignoredSlots.length > 0
        ? ` (${parsed.ignoredSlots.length} unrecognized slot skipped)`
        : '';
    setSaveFeedback(
      `Imported "${parsed.build.name}" via ${sourceLabel} (${parsed.importedCount} components)${ignoredNote}.`
    );
    setTimeout(() => setSaveFeedback(null), 3500);
    return true;
  };

  const handleImportBuildSubmit = (e: FormEvent) => {
    e.preventDefault();
    applyImportedBuildText(importUrlInput, 'shareable link');
  };

  const handleImportQrFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    setQrDecoding(true);
    try {
      const buffer = await file.arrayBuffer();
      let decodedUrl = extractBuildMetadataFromPng(new Uint8Array(buffer));

      // Fallback to native browser BarcodeDetector for camera photos / third-party QR images
      if (!decodedUrl && typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          type NativeBarcodeDetector = {
            detect: (source: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
          };
          const DetectorCtor = (
            window as unknown as {
              BarcodeDetector: new (opts: { formats: string[] }) => NativeBarcodeDetector;
            }
          ).BarcodeDetector;
          const detector = new DetectorCtor({ formats: ['qr_code'] });
          const bitmap = await createImageBitmap(file);
          const results = await detector.detect(bitmap);
          bitmap.close();
          decodedUrl = results[0]?.rawValue ?? null;
        } catch {
          // Ignore BarcodeDetector fallback failure and surface clean user message below
        }
      }

      if (!decodedUrl) {
        setImportError(
          'No SiliconIndex build QR payload found in that image. Download a QR PNG from Export / QR or paste the shareable link below.'
        );
        return;
      }

      applyImportedBuildText(decodedUrl, 'QR code');
    } catch {
      setImportError('Unable to read QR image file. Try another PNG or paste the shareable build link.');
    } finally {
      setQrDecoding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            PC Builder &amp; Compatibility Lab
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Verify socket alignment, GPU clearance, ATX 3.1 PSU headroom, upgrade bottlenecks, and community fitment reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {comparedItems.length > 0 && (
            <button
              type="button"
              data-testid="builder-header-open-compare-btn"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Scale className="h-3.5 w-3.5" />
              Compare Side-by-Side ({comparedItems.length}/4)
            </button>
          )}
          {PRESET_BUILDS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onChangeBuild(preset)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Load: {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Persistent In-Builder Hardware Compare Queue Tray */}
      {comparedItems.length > 0 && (
        <div
          data-testid="builder-compare-tray"
          className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200/90 bg-blue-50/90 px-4 py-3 shadow-sm backdrop-blur-md dark:border-blue-900/70 dark:bg-slate-900/90"
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
              <Scale className="h-3.5 w-3.5" />
              Builder Compare Queue ({comparedItems.length}/4)
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {comparedItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 dark:border-blue-800/70 dark:bg-slate-950 dark:text-slate-200"
                >
                  <span className="max-w-[180px] truncate">{item.name}</span>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(item.id)}
                    aria-label={`Remove ${item.name} from Builder Compare`}
                    className="rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="builder-clear-compare-btn"
              onClick={onClearCompare}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Clear
            </button>
            <button
              type="button"
              data-testid="builder-open-compare-modal-btn"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Scale className="h-3.5 w-3.5" />
              Compare Side-by-Side
            </button>
          </div>
        </div>
      )}

      {/* Build Health Visual Gauge & 3-Pillar Telemetry Indicator */}
      <BuilderHealthGaugeCard
        activeBuild={activeBuild}
        products={products}
        frontRadiatorInstalled={frontRadiatorInstalled}
        overclockDeltas={overclockDeltas}
        onToggleFrontRadiator={setFrontRadiatorInstalled}
      />

      {/* Thermal Warning System (Case & Cooler Capacity vs CPU/GPU TDP) & PSU 85% Capacity Monitor */}
      <BuilderThermalAndPowerWarningPanel
        activeBuild={activeBuild}
        products={products}
        powerEstimate={analysis.powerEstimate}
        coolerProfileId={coolerProfileId}
        frontRadiatorInstalled={frontRadiatorInstalled}
        overclockDeltas={overclockDeltas}
        onChangeCoolerProfile={setCoolerProfileId}
        onChangeBuild={onChangeBuild}
      />

      {/* Build Versions & Multi-Iteration Manager ('Draft 1', 'Final Build', 'Budget Variant') */}
      <BuilderVersionsManager
        activeBuild={activeBuild}
        products={products}
        region={region}
        onSelectVersionBuild={onChangeBuild}
      />

      {/* Build Analytics Performance-to-Price Bar Chart & AI Build Benchmarks */}
      <BuilderAnalyticsAndAiPanel
        activeBuild={activeBuild}
        products={products}
        region={region}
        theme={theme}
        overclockDeltas={overclockDeltas}
        onLoadAiPresetBuild={() => onChangeBuild(PRESET_BUILDS[0])}
      />

      {/* Predictive Component Search Bar & Lowest-Retailer Deals Carousel */}
      <BuilderPredictiveSearchAndCarousel
        products={products}
        activeBuild={activeBuild}
        compareIds={compareIds}
        region={region}
        onChangeBuild={onChangeBuild}
        onToggleCompare={onToggleCompare}
      />

      {/* Interactive 3D PC Build Architecture & Spatial Explainer */}
      <PcBuild3dExplainer
        activeBuild={activeBuild}
        products={products}
        frontRadiatorInstalled={frontRadiatorInstalled}
        overclockDeltas={overclockDeltas}
      />

      {/* Main Configurator & Real-Time Diagnostics */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Component Slots */}
        <div className="glass-surface space-y-4 rounded-[26px] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[180px]">
              <label
                htmlFor="build-name-input"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Active Build Name
              </label>
              <input
                id="build-name-input"
                type="text"
                value={activeBuild.name}
                onChange={(e) => onChangeBuild({ ...activeBuild, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white/85 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-100"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 shrink-0">
              <Tooltip content="Generate a short, encoded Quick Share URL for instant community sharing" position="top">
                <button
                  type="button"
                  data-testid="quick-share-build-btn"
                  aria-expanded={quickShareOpen}
                  onClick={() => {
                    const nextOpen = !quickShareOpen;
                    setQuickShareOpen(nextOpen);
                    if (nextOpen) {
                      void handleCopyQuickShareUrl('url');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    quickShareOpen
                      ? 'border-blue-500/60 bg-blue-600 text-white shadow-xs'
                      : 'border-blue-500/35 bg-blue-50/90 text-blue-700 hover:bg-blue-100/90 dark:border-blue-400/40 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Quick Share
                </button>
              </Tooltip>
              <Tooltip content="Import from a QR PNG image or pasted build link" position="top">
                <button
                  type="button"
                  data-testid="open-import-build-btn"
                  onClick={() => {
                    setImportError(null);
                    setImportModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Link / QR
                </button>
              </Tooltip>
              <Tooltip content="Generate QR code, shareable link, Markdown, or PNG card" position="top">
                <button
                  type="button"
                  data-testid="open-export-build-btn"
                  onClick={() => setExportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/85 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-950/80 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Export / QR
                </button>
              </Tooltip>
              <Tooltip content="Save this rig to your synced builds list" position="top">
                <button
                  type="button"
                  onClick={handleSaveCurrentBuild}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  Save Build
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Interactive Quick Share Encoded URL Drawer */}
          {quickShareOpen && (
            <div
              data-testid="quick-share-panel"
              className="rounded-2xl border border-blue-500/35 bg-blue-50/55 p-4 dark:border-blue-400/30 dark:bg-blue-950/35"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-800 dark:text-blue-200">
                    <Link2 className="h-3.5 w-3.5" />
                    Quick Share Compact Encoded Build URL
                  </span>
                  <span
                    data-testid="quick-share-reduction-badge"
                    className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
                  >
                    {quickShareSummary.charReductionPct}% shorter ({quickShareSummary.encodedSlotCount}/6 slots encoded)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickShareOpen(false)}
                  aria-label="Close Quick Share panel"
                  className="rounded-lg p-1 text-slate-500 hover:bg-white/60 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  data-testid="quick-share-url-input"
                  aria-label="Short encoded Quick Share URL"
                  value={quickShareSummary.shortUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 rounded-xl border border-blue-300/80 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none dark:border-blue-800 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="quick-share-copy-btn"
                    onClick={() => void handleCopyQuickShareUrl('url')}
                    className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    {quickShareCopiedMode === 'url' ? '✓ Short URL Copied' : 'Copy Short URL'}
                  </button>
                  <button
                    type="button"
                    data-testid="quick-share-forum-btn"
                    onClick={() => void handleCopyQuickShareUrl('forum')}
                    className="rounded-xl border border-blue-300/80 bg-white/90 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-white dark:border-blue-700 dark:bg-slate-900 dark:text-blue-200"
                  >
                    {quickShareCopiedMode === 'forum' ? '✓ Snippet Copied' : 'Copy Community Snippet'}
                  </button>
                </div>
              </div>

              <p className="mt-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                Token <code className="rounded bg-white/80 px-1.5 py-0.5 dark:bg-slate-900">?b={quickShareSummary.compactToken}</code> decodes directly in the browser or via Import Link / QR.
              </p>
            </div>
          )}

          {saveFeedback && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {saveFeedback}
            </p>
          )}

          {/* Dynamic Market Cost Tier Progress Bar */}
          {(() => {
            const costTier = analysis.marketCostTier;
            const tierStyle = getMarketTierStyles(costTier.tier);
            return (
              <div
                data-testid="market-cost-tier-meter"
                className="rounded-lg border border-slate-200 bg-slate-50/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Estimated Cost Tier
                    </span>
                    <span
                      data-testid="market-cost-tier-label"
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${tierStyle.badge}`}
                    >
                      {costTier.tier}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatCurrency(analysis.totalPrice, region)}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {costTier.selectedCoreSlots}/{costTier.totalCoreSlots} parts
                    </span>
                    {costTier.nextTier && costTier.amountToNextTierUsd !== null && (
                      <>
                        <span className="hidden text-slate-400 sm:inline" aria-hidden="true">·</span>
                        <span className="hidden text-slate-500 sm:inline dark:text-slate-400">
                          {formatCurrency(costTier.amountToNextTierUsd, region)} to {costTier.nextTier}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div
                  role="progressbar"
                  aria-label="Estimated build cost tier progress"
                  aria-valuenow={costTier.progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${tierStyle.bar}`}
                    style={{ width: `${costTier.progressPct}%` }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 grid grid-cols-4"
                  >
                    <div className="border-r border-white/70 dark:border-slate-950/70" />
                    <div className="border-r border-white/70 dark:border-slate-950/70" />
                    <div className="border-r border-white/70 dark:border-slate-950/70" />
                    <div />
                  </div>
                </div>

                <div className="mt-1.5 grid grid-cols-4 text-center text-[11px]">
                  {MARKET_COST_TIERS.map((stepTier) => {
                    const isActive = costTier.tier === stepTier;
                    return (
                      <span
                        key={stepTier}
                        className={
                          isActive
                            ? `font-semibold ${tierStyle.text}`
                            : 'text-slate-400 dark:text-slate-500'
                        }
                      >
                        {stepTier}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div className="space-y-3 pt-1">
            {SLOTS.map((slot) => {
              const slotOptions = components.filter((c) => c.componentType === slot.type);
              const selectedId = activeBuild[slot.field] ?? '';
              const selectedPart = slotOptions.find((o) => o.id === selectedId);
              const bestOffer = selectedPart ? getBestOffer(selectedPart) : null;
              const price = bestOffer ? bestOffer.totalPrice : null;
              const isCompared = selectedPart ? compareIds.includes(selectedPart.id) : false;
              const brandTrust = selectedPart ? getBrandTrustProfile(selectedPart.brand) : null;
              const bestStoreName = bestOffer ? localizeRetailerName(bestOffer.retailer, region) : null;
              const retailerTrust = bestStoreName ? getRetailerTrustProfile(bestStoreName) : null;

              return (
                <div
                  key={slot.field}
                  data-testid={`builder-slot-card-${slot.type}`}
                  className="rounded-2xl border border-slate-200/80 bg-white/70 p-3.5 transition-colors hover:border-slate-300 dark:border-slate-800/80 dark:bg-slate-950/55 dark:hover:border-slate-700"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[140px_minmax(0,1fr)_auto] sm:items-center sm:gap-3">
                    <label
                      htmlFor={`slot-${slot.field}`}
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {slot.label}
                    </label>
                    <select
                      id={`slot-${slot.field}`}
                      value={selectedId}
                      onChange={(e) =>
                        onChangeBuild({
                          ...activeBuild,
                          [slot.field]: e.target.value || undefined,
                        })
                      }
                      className="w-full min-w-0 truncate rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-8 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">- Select {slot.label} -</option>
                      {slotOptions.map((part) => {
                        const hint =
                          part.compatibility.socket
                            ? part.compatibility.socket
                            : part.compatibility.gpuLengthMm
                            ? `${part.compatibility.gpuLengthMm}mm · ${part.compatibility.tdpWatts}W`
                            : part.compatibility.psuWattage
                            ? `${part.compatibility.psuWattage}W`
                            : part.compatibility.maxGpuLengthMm
                            ? `Max ${part.compatibility.maxGpuLengthMm}mm`
                            : part.compatibility.memoryType ?? '';
                        return (
                          <option key={part.id} value={part.id}>
                            {part.name} ({hint})
                          </option>
                        );
                      })}
                    </select>

                    <div className="flex items-center justify-between gap-2.5 sm:justify-end">
                      <div className="text-right font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {price !== null ? formatCurrency(price, region) : '-'}
                      </div>
                      {selectedPart && (
                        <button
                          type="button"
                          data-testid={`builder-slot-compare-${slot.type}`}
                          aria-pressed={isCompared}
                          aria-label={
                            isCompared
                              ? `Remove ${selectedPart.name} from side-by-side comparison`
                              : `Compare ${selectedPart.name}`
                          }
                          onClick={() => onToggleCompare(selectedPart.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            isCompared
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isCompared ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>In Compare</span>
                            </>
                          ) : (
                            <>
                              <Scale className="h-3.5 w-3.5" />
                              <span>Compare</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {selectedPart && brandTrust && retailerTrust && bestStoreName && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {selectedPart.brand} Trust {brandTrust.trustIndex}/100 ({brandTrust.ratingOutOf5}★)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {bestStoreName} Trust {retailerTrust.trustIndex}/100 ({retailerTrust.ratingOutOf5}★)
                        </span>
                      </div>
                      <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {selectedPart.keyHighlights[0]}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* CPU & GPU Overclocking & Power Draw Tuning */}
          {(selectedCpu || selectedGpu) && (
            <div
              data-testid="builder-oc-controls"
              className="rounded-2xl border border-slate-200/80 bg-white/55 p-4 dark:border-slate-800/80 dark:bg-slate-950/45"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Gauge className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                    CPU &amp; GPU Overclocking Profiles
                  </h3>
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  Live OC Power Delta:{' '}
                  <strong
                    data-testid="builder-oc-total-delta"
                    className={
                      overclockDeltas.cpuDeltaWatts + overclockDeltas.gpuDeltaWatts > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : overclockDeltas.cpuDeltaWatts + overclockDeltas.gpuDeltaWatts < 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }
                  >
                    {overclockDeltas.cpuDeltaWatts + overclockDeltas.gpuDeltaWatts >= 0 ? '+' : ''}
                    {overclockDeltas.cpuDeltaWatts + overclockDeltas.gpuDeltaWatts} W
                  </strong>
                </span>
              </div>

              <div className="mt-3 space-y-3">
                {selectedCpu && cpuOcTelemetry && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        CPU · {selectedCpu.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {cpuOcTelemetry.effectiveBoostGhz.toFixed(2)} GHz ·{' '}
                        {cpuOcTelemetry.estimatedPowerWatts} W (
                        {cpuOcTelemetry.powerDeltaWatts >= 0 ? '+' : ''}
                        {cpuOcTelemetry.powerDeltaWatts}W) · {cpuOcTelemetry.estimatedTempC}°C
                      </div>
                    </div>
                    <div
                      className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 p-0.5 dark:bg-slate-800/80"
                      role="group"
                      aria-label="CPU overclock preset"
                    >
                      {OC_PRESET_OPTIONS.map((opt) => (
                        <Tooltip key={opt.id} content={opt.hint} position="top">
                          <button
                            type="button"
                            data-testid={`builder-cpu-oc-${opt.id}`}
                            aria-pressed={cpuOcPreset === opt.id}
                            onClick={() => setCpuOcPreset(opt.id)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                              cpuOcPreset === opt.id
                                ? opt.id === 'extreme'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-900 text-white dark:bg-blue-600'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                            }`}
                          >
                            {opt.id === 'extreme' && <Flame className="mr-0.5 inline h-3 w-3" />}
                            {opt.label}
                          </button>
                        </Tooltip>
                      ))}
                    </div>
                  </div>
                )}

                {selectedGpu && gpuOcTelemetry && (
                  <div className="flex flex-col gap-2 border-t border-slate-200/70 pt-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800/80">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        GPU · {selectedGpu.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {gpuOcTelemetry.effectiveBoostGhz.toFixed(2)} GHz ·{' '}
                        {gpuOcTelemetry.estimatedPowerWatts} W (
                        {gpuOcTelemetry.powerDeltaWatts >= 0 ? '+' : ''}
                        {gpuOcTelemetry.powerDeltaWatts}W) · {gpuOcTelemetry.estimatedTempC}°C
                      </div>
                    </div>
                    <div
                      className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 p-0.5 dark:bg-slate-800/80"
                      role="group"
                      aria-label="GPU overclock preset"
                    >
                      {OC_PRESET_OPTIONS.map((opt) => (
                        <Tooltip key={opt.id} content={opt.hint} position="top">
                          <button
                            type="button"
                            data-testid={`builder-gpu-oc-${opt.id}`}
                            aria-pressed={gpuOcPreset === opt.id}
                            onClick={() => setGpuOcPreset(opt.id)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                              gpuOcPreset === opt.id
                                ? opt.id === 'extreme'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-900 text-white dark:bg-blue-600'
                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                            }`}
                          >
                            {opt.id === 'extreme' && <Flame className="mr-0.5 inline h-3 w-3" />}
                            {opt.label}
                          </button>
                        </Tooltip>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
            <div>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Estimated Total ({regionCfg.name} · {regionCfg.currencyCode})
              </span>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>{regionCfg.taxNote}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Combined MSRP {formatCurrency(analysis.combinedMsrp, region)}
                </span>
              </div>
            </div>
            <span className="font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
              {formatCurrency(analysis.totalPrice, region)}
            </span>
          </div>

          {savedBuilds.length > 0 && (
            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Your Synced Builds ({savedBuilds.length})
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {savedBuilds.map((b, idx) => (
                  <button
                    key={`${b.name}-${idx}`}
                    type="button"
                    onClick={() => onChangeBuild(b)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:text-blue-400"
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Lowest-Retailer Total Build Cost & Regional Sales Tax Impact Calculator */}
          <div className="pt-2">
            <BuilderCostAndTaxPanel
              activeBuild={activeBuild}
              products={products}
              region={region}
              onChangeRegion={onChangeRegion}
            />
          </div>
        </div>

        {/* Live Compatibility Diagnostic & Upgrade Path Simulator */}
        <div className="space-y-6 lg:col-span-5">
          <div className="glass-surface rounded-[26px] p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Compatibility Verdict
              </h2>
              <span
                data-testid="compat-status"
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  analysis.status === 'compatible'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : analysis.status === 'incompatible'
                    ? 'text-rose-600 dark:text-rose-400'
                    : analysis.status === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {analysis.status === 'compatible' && <CheckCircle2 className="h-4 w-4" />}
                {analysis.status === 'incompatible' && <XCircle className="h-4 w-4" />}
                {analysis.status === 'warning' && <AlertTriangle className="h-4 w-4" />}
                {analysis.status === 'compatible'
                  ? 'All Checks Passed'
                  : analysis.status === 'incompatible'
                  ? 'Incompatible Parts'
                  : analysis.status === 'warning'
                  ? 'Clearance / Power Warning'
                  : 'Select Parts to Check'}
              </span>
            </div>

            {/* Build Compatibility Score */}
            {(() => {
              const scoreStyles = getCompatScoreStyles(analysis.compatibilityScore.grade);
              return (
                <div
                  data-testid="build-compat-score-card"
                  className="mt-4 border-t border-slate-200 pt-3.5 dark:border-slate-800"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Build Compatibility Score
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span
                        data-testid="build-compat-score"
                        className={`font-mono text-lg font-bold tabular-nums ${scoreStyles.text}`}
                      >
                        {analysis.compatibilityScore.score}/100
                      </span>
                      <span className={`text-xs font-semibold ${scoreStyles.text}`}>
                        {analysis.compatibilityScore.grade}
                      </span>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="PC build compatibility score"
                    aria-valuenow={analysis.compatibilityScore.score}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${scoreStyles.bar}`}
                      style={{ width: `${analysis.compatibilityScore.score}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {analysis.compatibilityScore.summary}
                  </p>
                </div>
              );
            })()}

            {/* Automatic Build Tier Classification */}
            <div
              data-testid="build-tier-summary"
              className="mt-4 flex items-start justify-between gap-4 border-t border-slate-200 pt-3.5 dark:border-slate-800"
            >
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Automatic Build Tier (Combined MSRP)
                </div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span
                    data-testid="build-tier-label"
                    className={`text-base font-bold ${getTierTextClass(analysis.tierInfo.tier)}`}
                  >
                    {analysis.tierInfo.isFinished
                      ? `${analysis.tierInfo.tier} Tier`
                      : `Incomplete (${analysis.tierInfo.selectedCoreSlots}/${analysis.tierInfo.totalCoreSlots})`}
                  </span>
                  <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    MSRP {formatCurrency(analysis.combinedMsrp, region)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {analysis.tierInfo.description}
                </p>
              </div>
            </div>

            {/* Power Budget Readout */}
            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-200 py-3.5 font-mono text-xs tabular-nums dark:border-slate-800">
              <div>
                <div className="font-sans text-slate-500 dark:text-slate-400">Est. Peak Draw</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {analysis.estimatedWatts} W
                </div>
              </div>
              <div>
                <div className="font-sans text-slate-500 dark:text-slate-400">Recommended</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {analysis.recommendedPsuWatts} W
                </div>
              </div>
              <div>
                <div className="font-sans text-slate-500 dark:text-slate-400">Selected PSU</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {analysis.selectedPsuWatts ? `${analysis.selectedPsuWatts} W` : 'None'}
                </div>
              </div>
            </div>

            {/* Findings List */}
            <div className="mt-4 space-y-3">
              {analysis.findings.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Choose at least two components (e.g., CPU + Motherboard or GPU + Case) to run deterministic fitment rules.
                </p>
              ) : (
                analysis.findings.map((finding) => (
                  <div key={finding.id} className="flex items-start gap-2.5 text-xs">
                    {finding.severity === 'pass' && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {finding.severity === 'warning' && (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    {finding.severity === 'error' && (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {finding.title}
                      </div>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                        {finding.detail}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {analysis.upgradeGuidance.length > 0 && (
              <div className="mt-4 border-t border-slate-200 pt-3.5 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Platform Longevity Notes
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {analysis.upgradeGuidance.map((tip) => (
                    <li key={tip}>• {tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Physical Component Clearance & Internal Dimensions Validator */}
          <div
            data-testid="builder-clearance-validator"
            className="glass-surface rounded-[26px] p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 text-sky-500" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Physical Clearance &amp; Internal Dimensions
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Millimeter &amp; slot envelope validation against catalogue specifications
                  </p>
                </div>
              </div>

              <span
                data-testid="clearance-overall-badge"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                  clearanceReport.overallStatus === 'verified'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : clearanceReport.overallStatus === 'conflict'
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    : clearanceReport.overallStatus === 'tight'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {clearanceReport.overallStatus === 'verified' && (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    FITMENT VERIFIED
                  </>
                )}
                {clearanceReport.overallStatus === 'conflict' && (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    CLEARANCE CONFLICT
                  </>
                )}
                {clearanceReport.overallStatus === 'tight' && (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    TIGHT MARGIN
                  </>
                )}
                {clearanceReport.overallStatus === 'incomplete' && 'AWAITING ENCLOSURE'}
              </span>
            </div>

            {/* Front 360mm Radiator Simulation Toggle */}
            <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  Front 360mm Radiator &amp; Fan Stack Simulation
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Applies front AIO radiator depth deduction from chassis GPU support spec
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={frontRadiatorInstalled}
                data-testid="clearance-front-rad-toggle"
                onClick={() => setFrontRadiatorInstalled((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-all ${
                  frontRadiatorInstalled
                    ? 'bg-sky-500/15 text-sky-600 border-sky-500/40 dark:text-sky-300'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700'
                }`}
              >
                {frontRadiatorInstalled ? 'Front AIO: INSTALLED' : 'Front AIO: NONE'}
              </button>
            </div>

            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              {clearanceReport.summary}
            </p>

            {/* Dimensional Check Rulers */}
            {clearanceReport.checks.length > 0 && (
              <div className="mt-4 space-y-3.5">
                {clearanceReport.checks.map((chk) => {
                  const isError = chk.status === 'error';
                  const isWarn = chk.status === 'warning';
                  const clampedWidth = Math.min(100, Math.max(8, chk.utilizationPct));

                  return (
                    <div
                      key={chk.id}
                      data-testid={`clearance-check-${chk.id}`}
                      className={`rounded-xl border p-3.5 transition-all ${
                        isError
                          ? 'border-rose-300 bg-rose-50/60 dark:border-rose-800/70 dark:bg-rose-950/30'
                          : isWarn
                          ? 'border-amber-300 bg-amber-50/60 dark:border-amber-800/70 dark:bg-amber-950/30'
                          : 'border-slate-200/80 bg-white/60 dark:border-slate-800/90 dark:bg-slate-900/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {chk.label}
                        </span>
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            isError
                              ? 'text-rose-600 dark:text-rose-400'
                              : isWarn
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {chk.measuredValue} {chk.unit} / {chk.maxAllowedValue} {chk.unit}{' '}
                          ({chk.margin >= 0 ? `+${chk.margin}` : chk.margin} {chk.unit})
                        </span>
                      </div>

                      {/* Visual Millimeter / Slot Ruler Bar */}
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isError
                              ? 'bg-rose-600 dark:bg-rose-500'
                              : isWarn
                              ? 'bg-amber-500 dark:bg-amber-400'
                              : 'bg-sky-500 dark:bg-sky-400'
                          }`}
                          style={{ width: `${clampedWidth}%` }}
                        />
                      </div>

                      <p className="mt-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {chk.detail}
                      </p>
                      <div className="mt-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        Spec: {chk.specSource}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dynamic Recharts Power Consumption vs PSU Capacity Chart */}
          <BuilderPowerConsumptionChart
            activeBuild={activeBuild}
            products={products}
            overclockDeltas={overclockDeltas}
            theme={theme}
          />

          {/* Total Power Estimate Calculator */}
          {(() => {
            const pwr = analysis.powerEstimate;
            const isInsufficient = pwr.psuStatus === 'insufficient';
            const isTight = pwr.psuStatus === 'tight';
            const isSufficient = pwr.psuStatus === 'sufficient';
            const barPct =
              pwr.psuUtilizationPct !== null ? Math.min(100, pwr.psuUtilizationPct) : 0;

            return (
              <div
                data-testid="power-estimate-calculator"
                className="glass-surface rounded-[26px] p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-500" />
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Total Power Estimate
                    </h2>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span
                      data-testid="total-power-watts"
                      className={`text-base font-bold ${
                        isInsufficient
                          ? 'text-rose-600 dark:text-rose-400'
                          : isTight
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {pwr.totalEstimatedWatts} W
                    </span>
                    {pwr.selectedPsuWatts !== null && (
                      <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                        / {pwr.selectedPsuWatts} W PSU
                      </span>
                    )}
                  </div>
                </div>

                {/* PSU Sufficiency Alert Banner */}
                <div
                  data-testid="psu-sufficiency-alert"
                  role={isInsufficient || isTight ? 'alert' : undefined}
                  className={`mt-3.5 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                    isInsufficient
                      ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200'
                      : isTight
                      ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200'
                      : isSufficient
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'
                  }`}
                >
                  {isInsufficient ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  ) : isTight ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : isSufficient ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Zap className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  )}
                  <span className="font-medium leading-relaxed">{pwr.alertMessage}</span>
                </div>

                {/* PSU Load Utilization Bar with 85% Rated Capacity Threshold */}
                {pwr.selectedPsuWatts !== null && pwr.psuUtilizationPct !== null && (
                  <div className="mt-3.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        Peak Load vs Selected PSU (85% Ceiling: {Math.round(pwr.selectedPsuWatts * 0.85)}W)
                      </span>
                      <span
                        data-testid="psu-load-pct-badge"
                        className={`font-mono font-semibold tabular-nums ${
                          pwr.psuUtilizationPct > 85
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {pwr.psuUtilizationPct}% load{pwr.psuUtilizationPct > 85 ? ' (>85% Warning)' : ''} · Rec. {pwr.recommendedPsuWatts}W+
                      </span>
                    </div>
                    <div className="relative mt-1.5">
                      <div
                        role="progressbar"
                        aria-label="PSU load utilization"
                        aria-valuenow={Math.min(100, pwr.psuUtilizationPct)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isInsufficient
                              ? 'bg-rose-600 dark:bg-rose-500'
                              : isTight || pwr.psuUtilizationPct > 85
                              ? 'bg-amber-500 dark:bg-amber-400'
                              : 'bg-emerald-600 dark:bg-emerald-400'
                          }`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <div
                        style={{ left: '85%' }}
                        title="85% PSU Capacity Warning Threshold"
                        className="pointer-events-none absolute -top-0.5 h-3 w-0.5 bg-slate-900 dark:bg-white"
                      />
                    </div>
                  </div>
                )}

                {/* Per-Component TDP Sum Breakdown */}
                {pwr.breakdown.length > 0 && (
                  <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Component TDP Breakdown
                    </div>
                    <dl className="mt-2 space-y-1.5 text-xs">
                      {pwr.breakdown.map((item) => (
                        <div
                          key={`${item.slot}-${item.componentName}`}
                          className="flex items-baseline justify-between gap-3"
                        >
                          <dt className="min-w-0 truncate text-slate-600 dark:text-slate-400">
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {item.slot}
                            </span>{' '}
                            <span className="text-slate-400" aria-hidden="true">·</span>{' '}
                            <span>{item.componentName}</span>
                          </dt>
                          <dd className="shrink-0 font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                            {item.watts} W
                          </dd>
                        </div>
                      ))}
                      {pwr.systemOverheadWatts > 0 && (
                        <div className="flex items-baseline justify-between gap-3">
                          <dt className="text-slate-500 dark:text-slate-400">
                            Remaining Platform &amp; Storage Overhead
                          </dt>
                          <dd className="shrink-0 font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                            {pwr.systemOverheadWatts} W
                          </dd>
                        </div>
                      )}
                      <div className="flex items-baseline justify-between gap-3 border-t border-slate-100 pt-2 dark:border-slate-800">
                        <dt className="font-semibold text-slate-900 dark:text-slate-100">
                          Total Estimated TDP
                        </dt>
                        <dd className="font-mono font-bold text-slate-900 tabular-nums dark:text-slate-100">
                          {pwr.totalEstimatedWatts} W
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Upgrade Path Simulator */}
          <div className="glass-surface rounded-[26px] p-6">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upgrade Path Impact Check
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Test swapping a single component into your active rig to preview wattage delta and hidden upgrade blockers.
            </p>

            <div className="mt-3">
              <label
                htmlFor="upgrade-target-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Target Upgrade Component
              </label>
              <select
                id="upgrade-target-select"
                value={upgradeTargetId}
                onChange={(e) => setUpgradeTargetId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {components.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({formatCurrency(getBestOffer(c).totalPrice, region)})
                  </option>
                ))}
              </select>
            </div>

            {upgradeDelta && (() => {
              const upgradeScoreStyles = getCompatScoreStyles(upgradeDelta.projectedGrade);
              const deltaLabel =
                upgradeDelta.scoreDelta > 0
                  ? `+${upgradeDelta.scoreDelta} pts`
                  : upgradeDelta.scoreDelta < 0
                  ? `${upgradeDelta.scoreDelta} pts`
                  : 'No change';
              return (
                <div
                  data-testid="upgrade-compat-score-card"
                  className="mt-4 space-y-2.5 border-t border-slate-200 pt-3.5 text-xs dark:border-slate-800"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-slate-500 dark:text-slate-400">
                      Upgrade Compatibility Score
                    </span>
                    <div className="flex items-baseline gap-2 font-mono tabular-nums">
                      <span
                        data-testid="upgrade-compat-score"
                        className={`text-sm font-bold ${upgradeScoreStyles.text}`}
                      >
                        {upgradeDelta.projectedScore}/100
                      </span>
                      <span className={`font-sans text-[11px] font-semibold ${upgradeScoreStyles.text}`}>
                        {upgradeDelta.projectedGrade}
                      </span>
                      <span
                        className={`text-[11px] ${
                          upgradeDelta.scoreDelta < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : upgradeDelta.scoreDelta > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        ({deltaLabel})
                      </span>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Projected upgrade compatibility score"
                    aria-valuenow={upgradeDelta.projectedScore}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${upgradeScoreStyles.bar}`}
                      style={{ width: `${upgradeDelta.projectedScore}%` }}
                    />
                  </div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {upgradeDelta.summary}
                  </p>
                  <div className="flex flex-wrap gap-4 font-mono text-slate-600 tabular-nums dark:text-slate-400">
                    <span>
                      Power Delta:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {upgradeDelta.wattageDelta >= 0
                          ? `+${upgradeDelta.wattageDelta}W`
                          : `${upgradeDelta.wattageDelta}W`}
                      </strong>
                    </span>
                    <span>
                      Part Cost:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatCurrency(upgradeDelta.priceCost, region)}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </section>

      {/* Community-Driven Compatibility Reports & Submission */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="glass-surface space-y-4 rounded-[26px] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Community Compatibility Reports ({filteredReports.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real builder notes on radiator clearance, BIOS flashback versions, and memory stability
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={onlyMatchingReports}
                onChange={(e) => setOnlyMatchingReports(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
              />
              Filter to my build
            </label>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredReports.map((report) => (
              <article key={report.id} className="py-4 first:pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {report.verdict === 'verified_fit' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified Fit
                      </span>
                    )}
                    {report.verdict === 'tight_clearance' && (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Tight Clearance
                      </span>
                    )}
                    {report.verdict === 'incompatible' && (
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                        <XCircle className="h-3.5 w-3.5" />
                        Incompatible
                      </span>
                    )}
                    <span className="font-normal text-slate-400" aria-hidden="true">·</span>
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      by {report.submittedBy}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onVoteHelpful(report.id)}
                    aria-label={`Mark compatibility report by ${report.submittedBy} helpful`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 font-mono text-xs text-slate-600 tabular-nums hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <ThumbsUp className="h-3 w-3" />
                    {report.helpfulVotes}
                  </button>
                </div>

                <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {report.partSummary}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {report.notes}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  BIOS / Fitment Note: {report.biosOrFirmwareNote}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* Post New Compatibility Check */}
        <form
          onSubmit={handleReportSubmit}
          className="glass-surface space-y-4 rounded-[26px] p-6 lg:col-span-5"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Post a Community Compatibility Check
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Logs real-world fitment for your currently selected build ({selectedPartIds.length} parts selected).
            </p>
          </div>

          <div>
            <label
              htmlFor="compat-verdict"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Fitment Verdict
            </label>
            <select
              id="compat-verdict"
              value={verdict}
              onChange={(e) => setVerdict(e.target.value as CompatibilityVerdict)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="verified_fit">Verified Fit</option>
              <option value="tight_clearance">Tight Clearance / Caveat</option>
              <option value="incompatible">Incompatible</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="compat-bios"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              BIOS / Firmware / Bracket Note (Optional)
            </label>
            <input
              id="compat-bios"
              type="text"
              value={biosNote}
              onChange={(e) => setBiosNote(e.target.value)}
              placeholder="e.g. Required BIOS flashback v2A4 before POST"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="compat-notes"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Physical &amp; Stability Observations
            </label>
            <textarea
              id="compat-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Share radiator clearance, RAM height, cable routing, or EXPO stability details..."
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="compat-handle"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Your Handle
            </label>
            <input
              id="compat-handle"
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {formError}
            </p>
          )}
          {formSuccess && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {formSuccess}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting ? 'Publishing Check...' : 'Publish Compatibility Check'}
          </button>
        </form>
      </section>

      {exportModalOpen && (
        <BuildExportModal
          build={activeBuild}
          products={products}
          analysis={analysis}
          region={region}
          defaultCardTheme={theme}
          onClose={() => setExportModalOpen(false)}
        />
      )}

      {importModalOpen && (
        <div
          data-testid="import-build-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Import PC Build from QR Code or Shareable Link"
        >
          <div className="glass-popover w-full max-w-lg overflow-hidden rounded-[28px]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-6 py-4 dark:border-slate-800/80">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Import PC Build via QR Code or Link
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                aria-label="Close import build dialog"
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleImportBuildSubmit} className="space-y-5 p-6">
              {/* QR PNG Upload */}
              <div className="rounded-2xl border border-dashed border-slate-300/90 bg-white/55 p-4 dark:border-slate-700/80 dark:bg-slate-950/45">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <QrCode className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      Upload QR Code PNG
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Import any QR code PNG exported from SiliconIndex to load all parts immediately.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500">
                    <Upload className="h-3.5 w-3.5" />
                    {qrDecoding ? 'Decoding...' : 'Choose QR PNG'}
                    <input
                      type="file"
                      accept="image/png,image/*"
                      data-testid="import-qr-file-input"
                      onChange={(e) => void handleImportQrFile(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Paste Link or Text Snippet */}
              <div>
                <label
                  htmlFor="import-build-url-input"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <Link2 className="h-3.5 w-3.5 text-slate-500" />
                  Or Paste Shareable Build Link / Community Text Snippet
                </label>
                <textarea
                  id="import-build-url-input"
                  data-testid="import-build-url-input"
                  rows={3}
                  value={importUrlInput}
                  onChange={(e) => {
                    setImportUrlInput(e.target.value);
                    if (importError) setImportError(null);
                  }}
                  placeholder="https://.../?tab=builder&buildName=Creator+Rig&cpu=cpu-intel-ultra-9-285k&mb=mb-asus-z890-proart&gpu=gpu-rtx-5080-tuf"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200/90 bg-white/85 px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-100"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Accepts full URLs, query strings, or multi-line Discord/WhatsApp share snippets.
                </p>
              </div>

              {importError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                  {importError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="import-build-submit-btn"
                  className="rounded-full bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  Import Build
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
