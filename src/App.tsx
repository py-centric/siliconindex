import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  BookOpen,
  Cpu,
  Gauge,
  LayoutGrid,
  Lightbulb,
  MessageSquarePlus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  INITIAL_BENCHMARKS,
  INITIAL_CATALOGUE,
  INITIAL_COMMUNITY_BUILDS,
  INITIAL_COMPATIBILITY_REPORTS,
} from './data/catalogue';
import type {
  BenchmarkEntry,
  BlogPost,
  CloudSyncPayload,
  CommunityBuild,
  CommunityCompatibilityReport,
  FilterState,
  HardwareProduct,
  HardwareWarrantyRecord,
  PcBuildSelection,
  PriceAlert,
  RegionCode,
} from './types/hardware';
import { DEFAULT_FILTERS } from './utils/filtering';
import { evaluatePriceAlerts, formatCurrency, getBestOffer } from './utils/pricing';
import {
  hasShareableBuildParams,
  parseShareableBuildUrl,
} from './utils/buildShare';
import { parseProductDeepLink } from './utils/productShare';
import { recordRecentlyViewedProduct } from './utils/recentHistory';
import { getRegionConfig, isValidRegionCode } from './utils/regions';
import {
  DEFAULT_WARRANTIES,
  evaluateWarrantyRecord,
  getUrgentExpiringWarranties,
  URGENT_EXPIRY_ALERT_DAYS,
} from './utils/warranty';
import {
  estimateReadTimeMinutes,
  extractPlainExcerpt,
  getTodayIsoDate,
  INITIAL_BLOG_POSTS,
  splitBodyParagraphs,
} from './utils/blog';
import {
  fetchServerState,
  likeBlogPostApi,
  postBenchmark,
  postBlogPost,
  postCommunityBuild,
  postCompatibilityReport,
  pullCloudSync,
  pushCloudSync,
  refreshLivePrices,
  upvoteBenchmarkApi,
  upvoteCommunityBuildApi,
  voteCompatibilityHelpfulApi,
  type CreateBenchmarkPayload,
  type CreateBlogPostPayload,
  type CreateCommunityBuildPayload,
  type CreateCompatibilityPayload,
  type ServerCommunityState,
} from './services/api';
import { CatalogueView } from './components/CatalogueView';
import { ProductDetailView } from './components/ProductDetailView';
import { BenchmarksView } from './components/BenchmarksView';
import { PcBuilderView } from './components/PcBuilderView';
import { CommunityBuildsView } from './components/CommunityBuildsView';
import { PriceAlertsView } from './components/PriceAlertsView';
import { WarrantyManagementView } from './components/WarrantyManagementView';
import { BlogView } from './components/BlogView';
import type { SaveWorkspaceBlogPostInput } from './components/BlogEditorView';
import { CompareModal } from './components/CompareModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { FeatureRequestAndFeedbackModal } from './components/FeatureRequestAndFeedbackModal';

type NavTab =
  | 'catalogue'
  | 'benchmarks'
  | 'builder'
  | 'community'
  | 'blog'
  | 'alerts'
  | 'warranties';

const STORAGE_KEY = 'siliconindex_workspace_v1';

function generateSyncKey(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `SI-${seg(4)}-${seg(4)}`;
}

const DEFAULT_ACTIVE_BUILD: PcBuildSelection = {
  name: 'AM5 4K Flagship',
  cpuId: 'cpu-ryzen-9-9950x3d',
  motherboardId: 'mb-msi-x870e-tomahawk',
  gpuId: 'gpu-rtx-5090-fe',
  ramId: 'ram-gskill-trident-64gb-6000',
  psuId: 'psu-corsair-hx1200i-atx31',
  caseId: 'case-fractal-north-xl',
};

const DEFAULT_ALERTS: PriceAlert[] = [
  {
    id: 'alert-seed-1',
    productId: 'cpu-ryzen-9-9950x3d',
    targetPrice: 630,
    active: true,
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'alert-seed-2',
    productId: 'laptop-rog-zephyrus-g16-2026',
    targetPrice: 2450,
    active: true,
    createdAt: '2026-12-02T14:30:00Z',
  },
];

interface LocalWorkspaceState {
  syncKey: string;
  userHandle: string;
  theme: 'light' | 'dark';
  region: RegionCode;
  alerts: PriceAlert[];
  savedBuilds: PcBuildSelection[];
  activeBuild: PcBuildSelection;
  compareIds: string[];
  recentProductIds: string[];
  warranties: HardwareWarrantyRecord[];
  blogPosts: BlogPost[];
  lastSyncedAt: string | null;
}

function normalizeWorkspaceBlogPosts(rawPosts: unknown): BlogPost[] {
  if (!Array.isArray(rawPosts) || rawPosts.length === 0) {
    return INITIAL_BLOG_POSTS;
  }
  const normalized: BlogPost[] = rawPosts
    .filter((p): p is BlogPost => Boolean(p && typeof p === 'object' && 'id' in p && 'title' in p))
    .map((p) => {
      const fallbackSeed = INITIAL_BLOG_POSTS.find((s) => s.id === p.id);
      const md =
        typeof p.markdownContent === 'string' && p.markdownContent.trim()
          ? p.markdownContent
          : fallbackSeed?.markdownContent || (Array.isArray(p.body) ? p.body.join('\n\n') : '');
      return {
        ...p,
        markdownContent: md,
        body: Array.isArray(p.body) && p.body.length > 0 ? p.body : splitBodyParagraphs(md),
        excerpt: p.excerpt || extractPlainExcerpt(md),
      };
    });
  return normalized.length > 0 ? normalized : INITIAL_BLOG_POSTS;
}

function loadInitialWorkspace(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
      return {
        syncKey: parsed.syncKey || generateSyncKey(),
        userHandle: parsed.userHandle || 'enthusiast.lab',
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        region: isValidRegionCode(parsed.region) ? parsed.region : 'US',
        alerts: Array.isArray(parsed.alerts) ? parsed.alerts : DEFAULT_ALERTS,
        savedBuilds: Array.isArray(parsed.savedBuilds) ? parsed.savedBuilds : [DEFAULT_ACTIVE_BUILD],
        activeBuild: parsed.activeBuild ?? DEFAULT_ACTIVE_BUILD,
        compareIds: Array.isArray(parsed.compareIds) ? parsed.compareIds : [],
        recentProductIds: Array.isArray(parsed.recentProductIds)
          ? parsed.recentProductIds.filter((id): id is string => typeof id === 'string').slice(0, 5)
          : [],
        warranties: Array.isArray(parsed.warranties) ? parsed.warranties : DEFAULT_WARRANTIES,
        blogPosts: normalizeWorkspaceBlogPosts(parsed.blogPosts),
        lastSyncedAt: parsed.lastSyncedAt ?? null,
      };
    }
  } catch {
    // ignore storage errors
  }

  return {
    syncKey: generateSyncKey(),
    userHandle: 'enthusiast.lab',
    theme: 'light',
    region: 'US',
    alerts: DEFAULT_ALERTS,
    savedBuilds: [DEFAULT_ACTIVE_BUILD],
    activeBuild: DEFAULT_ACTIVE_BUILD,
    compareIds: [],
    recentProductIds: [],
    warranties: DEFAULT_WARRANTIES,
    blogPosts: INITIAL_BLOG_POSTS,
    lastSyncedAt: null,
  };
}

function loadInitialDeepLink(): {
  productId: string | null;
  region: RegionCode | null;
  importedBuild: PcBuildSelection | null;
  initialTab: NavTab;
} {
  if (typeof window === 'undefined') {
    return { productId: null, region: null, importedBuild: null, initialTab: 'catalogue' };
  }
  const search = window.location.search;
  if (hasShareableBuildParams(search)) {
    const parsedBuild = parseShareableBuildUrl(search, INITIAL_CATALOGUE);
    if (parsedBuild.valid && parsedBuild.build) {
      return {
        productId: null,
        region: parsedBuild.region ?? null,
        importedBuild: parsedBuild.build,
        initialTab: 'builder',
      };
    }
  }

  const parsed = parseProductDeepLink(search);
  const validProductId =
    parsed.productId && INITIAL_CATALOGUE.some((p) => p.id === parsed.productId)
      ? parsed.productId
      : null;
  const tabParam = new URLSearchParams(search).get('tab');
  const initialTab: NavTab =
    tabParam === 'builder'
      ? 'builder'
      : tabParam === 'warranties'
      ? 'warranties'
      : tabParam === 'alerts'
      ? 'alerts'
      : tabParam === 'blog'
      ? 'blog'
      : 'catalogue';
  return {
    productId: validProductId,
    region: parsed.region,
    importedBuild: null,
    initialTab,
  };
}

export default function App() {
  const initialDeepLink = useMemo(() => loadInitialDeepLink(), []);
  const [workspace, setWorkspace] = useState<LocalWorkspaceState>(() => {
    const base = loadInitialWorkspace();
    return {
      ...base,
      region: initialDeepLink.region ?? base.region,
      activeBuild: initialDeepLink.importedBuild ?? base.activeBuild,
      recentProductIds: initialDeepLink.productId
        ? recordRecentlyViewedProduct(base.recentProductIds, initialDeepLink.productId)
        : base.recentProductIds,
    };
  });
  const [activeTab, setActiveTab] = useState<NavTab>(() => initialDeepLink.initialTab);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    () => initialDeepLink.productId
  );
  const [benchmarkPreselectId, setBenchmarkPreselectId] = useState<string | undefined>(undefined);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [calmMode, setCalmMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pycentric_calm_mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.calm = calmMode ? 'true' : 'false';
    try {
      localStorage.setItem('pycentric_calm_mode', String(calmMode));
    } catch {
      // ignore
    }
  }, [calmMode]);
  const [feedbackModalTab, setFeedbackModalTab] = useState<'feature' | 'feedback' | null>(null);

  // Server community + live market overlay state
  const [serverBenchmarks, setServerBenchmarks] = useState<BenchmarkEntry[]>([]);
  const [benchmarkUpvoteDeltas, setBenchmarkUpvoteDeltas] = useState<Record<string, number>>({});
  const [serverReports, setServerReports] = useState<CommunityCompatibilityReport[]>([]);
  const [reportVoteDeltas, setReportVoteDeltas] = useState<Record<string, number>>({});
  const [serverCommunityBuilds, setServerCommunityBuilds] = useState<CommunityBuild[]>([]);
  const [communityBuildUpvoteDeltas, setCommunityBuildUpvoteDeltas] = useState<
    Record<string, number>
  >({});
  const [upvotedBuildIds, setUpvotedBuildIds] = useState<string[]>([]);
  const [serverBlogPosts, setServerBlogPosts] = useState<BlogPost[]>([]);
  const [blogLikeDeltas, setBlogLikeDeltas] = useState<Record<string, number>>({});
  const [likedBlogIds, setLikedBlogIds] = useState<string[]>([]);
  const [priceOverrides, setPriceOverrides] = useState<ServerCommunityState['priceOverrides']>({});
  const [lastMarketSync, setLastMarketSync] = useState<string>('2026-12-05T11:27:00Z');
  const [isRefreshingPrices, setIsRefreshingPrices] = useState(false);

  // Sync status
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [warrantyBannerDismissed, setWarrantyBannerDismissed] = useState(false);
  const syncTimerRef = useRef<number | null>(null);

  // Apply Tailwind class-based dark mode cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (workspace.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    document
      .querySelector('meta[name="color-scheme"]')
      ?.setAttribute('content', workspace.theme === 'dark' ? 'dark' : 'light');
  }, [workspace.theme]);

  // Persist workspace locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [workspace]);

  // Keep deep-link query params synced with active product and region
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Preserve imported build query params until user navigates away from initial builder deep link
    if (activeTab === 'builder' && !selectedProductId && hasShareableBuildParams(window.location.search)) {
      return;
    }
    const url = new URL(window.location.href);
    if (selectedProductId) {
      url.searchParams.set('product', selectedProductId);
      url.searchParams.set('region', workspace.region);
    } else {
      url.searchParams.delete('product');
      for (const param of ['tab', 'buildName', 'cpu', 'mb', 'gpu', 'ram', 'psu', 'case']) {
        url.searchParams.delete(param);
      }
      if (workspace.region === 'US') {
        url.searchParams.delete('region');
      } else {
        url.searchParams.set('region', workspace.region);
      }
    }
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [selectedProductId, workspace.region, activeTab]);

  // Load community benchmarks, compatibility reports, and live price overrides on boot
  useEffect(() => {
    let active = true;
    fetchServerState().then((data) => {
      if (!active || !data) return;
      setServerBenchmarks(data.benchmarks ?? []);
      setBenchmarkUpvoteDeltas(data.benchmarkUpvoteDeltas ?? {});
      setServerReports(data.compatibilityReports ?? []);
      setReportVoteDeltas(data.compatibilityVoteDeltas ?? {});
      setServerCommunityBuilds(data.communityBuilds ?? []);
      setCommunityBuildUpvoteDeltas(data.communityBuildUpvoteDeltas ?? {});
      setServerBlogPosts(data.blogPosts ?? []);
      setBlogLikeDeltas(data.blogLikeDeltas ?? {});
      setPriceOverrides(data.priceOverrides ?? {});
      if (data.lastMarketSync) setLastMarketSync(data.lastMarketSync);
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounced background cloud sync push
  const pushWorkspaceToCloud = useCallback(async (stateToPush: LocalWorkspaceState) => {
    setSyncStatus('syncing');
    setSyncError(null);
    const payload: CloudSyncPayload = {
      syncKey: stateToPush.syncKey,
      updatedAt: new Date().toISOString(),
      userHandle: stateToPush.userHandle,
      theme: stateToPush.theme,
      region: stateToPush.region,
      alerts: stateToPush.alerts,
      savedBuilds: stateToPush.savedBuilds,
      activeBuild: stateToPush.activeBuild,
      compareIds: stateToPush.compareIds,
      warranties: stateToPush.warranties,
      blogPosts: stateToPush.blogPosts,
    };
    try {
      const saved = await pushCloudSync(payload);
      setWorkspace((prev) => ({ ...prev, lastSyncedAt: saved.updatedAt }));
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : 'Cloud sync unavailable.');
    }
  }, []);

  useEffect(() => {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      void pushWorkspaceToCloud(workspace);
    }, 900);
    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [
    workspace.syncKey,
    workspace.userHandle,
    workspace.theme,
    workspace.region,
    workspace.alerts,
    workspace.savedBuilds,
    workspace.activeBuild,
    workspace.compareIds,
    workspace.warranties,
    workspace.blogPosts,
    pushWorkspaceToCloud,
  ]);

  // Derive live products with server retailer overrides applied
  const products: HardwareProduct[] = useMemo(() => {
    return INITIAL_CATALOGUE.map((item) => {
      const override = priceOverrides[item.id];
      if (!override) return item;

      const updatedRetailers = item.retailers.map((r) => {
        const delta = override.retailerAdjustments[r.retailer];
        if (typeof delta !== 'number') return r;
        const nextPrice = Math.max(Math.round(item.msrp * 0.65), r.price + delta);
        return { ...r, price: nextPrice, updatedAt: override.updatedAt };
      });

      const bestRetailer = [...updatedRetailers].sort(
        (a, b) => a.price + a.shipping - (b.price + b.shipping)
      )[0];
      const nextBestTotal = bestRetailer
        ? bestRetailer.price + bestRetailer.shipping
        : item.msrp;

      const updatedHistory = [...item.priceHistory];
      if (updatedHistory.length > 0) {
        updatedHistory[updatedHistory.length - 1] = {
          ...updatedHistory[updatedHistory.length - 1],
          price: nextBestTotal,
          retailer: bestRetailer?.retailer ?? updatedHistory[updatedHistory.length - 1].retailer,
        };
      }

      return {
        ...item,
        retailers: updatedRetailers,
        priceHistory: updatedHistory,
      };
    });
  }, [priceOverrides]);

  const benchmarks: BenchmarkEntry[] = useMemo(() => {
    const mergedSeed = INITIAL_BENCHMARKS.map((b) => ({
      ...b,
      upvotes: b.upvotes + (benchmarkUpvoteDeltas[b.id] ?? 0),
    }));
    return [...serverBenchmarks, ...mergedSeed];
  }, [serverBenchmarks, benchmarkUpvoteDeltas]);

  const compatibilityReports: CommunityCompatibilityReport[] = useMemo(() => {
    const mergedSeed = INITIAL_COMPATIBILITY_REPORTS.map((r) => ({
      ...r,
      helpfulVotes: r.helpfulVotes + (reportVoteDeltas[r.id] ?? 0),
    }));
    return [...serverReports, ...mergedSeed];
  }, [serverReports, reportVoteDeltas]);

  const communityBuilds: CommunityBuild[] = useMemo(() => {
    const mergedSeed = INITIAL_COMMUNITY_BUILDS.map((b) => ({
      ...b,
      upvotes: b.upvotes + (communityBuildUpvoteDeltas[b.id] ?? 0),
    }));
    return [...serverCommunityBuilds, ...mergedSeed];
  }, [serverCommunityBuilds, communityBuildUpvoteDeltas]);

  const blogPosts: BlogPost[] = useMemo(() => {
    const workspaceList = workspace.blogPosts.map((p) => ({
      ...p,
      likes: p.likes + (blogLikeDeltas[p.id] ?? 0),
    }));
    const existingIds = new Set(workspaceList.map((p) => p.id));
    const extraServerPosts = serverBlogPosts.filter((p) => !existingIds.has(p.id));
    return [...workspaceList, ...extraServerPosts];
  }, [workspace.blogPosts, serverBlogPosts, blogLikeDeltas]);

  const evaluatedAlerts = useMemo(
    () => evaluatePriceAlerts(workspace.alerts, products),
    [workspace.alerts, products]
  );
  const triggeredAlertsCount = evaluatedAlerts.filter((e) => e.isTriggered).length;

  const evaluatedWarranties = useMemo(
    () => workspace.warranties.map((w) => evaluateWarrantyRecord(w)),
    [workspace.warranties]
  );

  const expiringWarrantiesCount = useMemo(
    () => evaluatedWarranties.filter((w) => w.status === 'expiring_soon').length,
    [evaluatedWarranties]
  );

  const urgentExpiringWarranties = useMemo(
    () => getUrgentExpiringWarranties(evaluatedWarranties, URGENT_EXPIRY_ALERT_DAYS),
    [evaluatedWarranties]
  );

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const comparedProducts = useMemo(
    () => products.filter((p) => workspace.compareIds.includes(p.id)),
    [products, workspace.compareIds]
  );

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  // Handlers
  const handleRefreshPrices = async () => {
    setIsRefreshingPrices(true);
    try {
      const result = await refreshLivePrices(
        products.map((p) => p.id),
        workspace.alerts.filter((a) => a.active).map((a) => a.productId)
      );
      setPriceOverrides(result.priceOverrides);
      setLastMarketSync(result.lastMarketSync);
      flashBanner('Live retailer pricing refreshed across all indexed hardware.');
    } catch {
      flashBanner('Could not reach live pricing service. Showing latest cached quotes.');
    } finally {
      setIsRefreshingPrices(false);
    }
  };

  const handleSaveAlert = (productId: string, targetPrice: number) => {
    setWorkspace((prev) => {
      const exists = prev.alerts.find((a) => a.productId === productId);
      const nextAlerts = exists
        ? prev.alerts.map((a) =>
            a.productId === productId ? { ...a, targetPrice, active: true } : a
          )
        : [
            {
              id: `alert-${Date.now()}`,
              productId,
              targetPrice,
              active: true,
              createdAt: new Date().toISOString(),
            },
            ...prev.alerts,
          ];
      return { ...prev, alerts: nextAlerts };
    });
  };

  const handleQuickTrack = (product: HardwareProduct) => {
    const existing = workspace.alerts.find((a) => a.productId === product.id);
    if (existing) {
      setSelectedProductId(null);
      setActiveTab('alerts');
      return;
    }
    const best = getBestOffer(product).totalPrice;
    const defaultTarget = Math.max(50, Math.round(best * 0.94));
    handleSaveAlert(product.id, defaultTarget);
    flashBanner(
      `Tracking ${product.name} for drops to ${formatCurrency(defaultTarget, workspace.region)}.`
    );
  };

  const handleChangeRegion = (nextRegion: RegionCode) => {
    const cfg = getRegionConfig(nextRegion);
    setWorkspace((prev) => ({ ...prev, region: nextRegion }));
    flashBanner(`Market region switched to ${cfg.name} (${cfg.currencyCode} · ${cfg.taxNote}).`);
  };

  const handleToggleAlertActive = (alertId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) =>
        a.id === alertId ? { ...a, active: !a.active } : a
      ),
    }));
  };

  const handleDeleteAlert = (alertId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      alerts: prev.alerts.filter((a) => a.id !== alertId),
    }));
  };

  const handleAddWarranty = (record: Omit<HardwareWarrantyRecord, 'id' | 'createdAt'>) => {
    const created: HardwareWarrantyRecord = {
      ...record,
      id: `war-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      warranties: [created, ...prev.warranties],
    }));
  };

  const handleUpdateWarranty = (
    id: string,
    updates: Omit<HardwareWarrantyRecord, 'id' | 'createdAt'>
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      warranties: prev.warranties.map((w) => (w.id === id ? { ...w, ...updates } : w)),
    }));
  };

  const handleDeleteWarranty = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      warranties: prev.warranties.filter((w) => w.id !== id),
    }));
  };

  const handleDispatchWarrantyNotification = async () => {
    if (urgentExpiringWarranties.length === 0) return;
    const primary = urgentExpiringWarranties[0];
    const extraCount = urgentExpiringWarranties.length - 1;
    const summaryBody =
      extraCount > 0
        ? `${primary.record.hardwareName} (${primary.remainingLabel}) and ${extraCount} more hardware ${
            extraCount === 1 ? 'item' : 'items'
          } expire within 30 days.`
        : `${primary.record.hardwareName} warranty expires on ${primary.expirationDate} (${primary.remainingLabel}).`;

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        let permission = Notification.permission;
        if (permission === 'default') {
          permission = await Notification.requestPermission();
        }
        if (permission === 'granted') {
          new Notification('SiliconIndex Warranty Expiration Alert', {
            body: summaryBody,
          });
          flashBanner(`Local browser reminder sent for ${primary.record.hardwareName}.`);
          return;
        }
      } catch {
        // Fallback cleanly to inline notification banner below
      }
    }
    flashBanner(`Warranty reminder active: ${summaryBody}`);
  };

  const handleToggleCompare = (productId: string) => {
    setWorkspace((prev) => {
      if (prev.compareIds.includes(productId)) {
        return {
          ...prev,
          compareIds: prev.compareIds.filter((id) => id !== productId),
        };
      }
      if (prev.compareIds.length >= 4) {
        flashBanner('Hardware Compare holds up to 4 items. Remove one to add another.');
        return prev;
      }
      return {
        ...prev,
        compareIds: [...prev.compareIds, productId],
      };
    });
  };

  const handleClearCompare = () => {
    setWorkspace((prev) => ({ ...prev, compareIds: [] }));
  };

  const handleSelectProduct = (id: string) => {
    setSelectedProductId(id);
    setWorkspace((prev) => ({
      ...prev,
      recentProductIds: recordRecentlyViewedProduct(prev.recentProductIds, id),
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearRecent = () => {
    setWorkspace((prev) => ({ ...prev, recentProductIds: [] }));
  };

  const handleAddToBuilder = (product: HardwareProduct) => {
    if (!product.componentType) return;
    const fieldMap: Partial<Record<NonNullable<HardwareProduct['componentType']>, keyof PcBuildSelection>> = {
      cpu: 'cpuId',
      motherboard: 'motherboardId',
      gpu: 'gpuId',
      ram: 'ramId',
      psu: 'psuId',
      case: 'caseId',
    };
    const field = fieldMap[product.componentType];
    if (!field) return;

    setWorkspace((prev) => ({
      ...prev,
      activeBuild: {
        ...prev.activeBuild,
        [field]: product.id,
      },
    }));
    setSelectedProductId(null);
    setActiveTab('builder');
    flashBanner(`Added ${product.name} to your active PC build.`);
  };

  const handleSaveBuild = (build: PcBuildSelection) => {
    setWorkspace((prev) => {
      const idx = prev.savedBuilds.findIndex((b) => b.name === build.name);
      const nextSaved =
        idx >= 0
          ? prev.savedBuilds.map((b, i) => (i === idx ? build : b))
          : [build, ...prev.savedBuilds];
      return {
        ...prev,
        activeBuild: build,
        savedBuilds: nextSaved,
      };
    });
  };

  const handleSubmitBenchmark = async (payload: CreateBenchmarkPayload) => {
    const created = await postBenchmark(payload);
    setServerBenchmarks((prev) => [created, ...prev]);
  };

  const handleUpvoteBenchmark = (id: string) => {
    const isCustom = serverBenchmarks.some((b) => b.id === id);
    if (isCustom) {
      setServerBenchmarks((prev) =>
        prev.map((b) => (b.id === id ? { ...b, upvotes: b.upvotes + 1 } : b))
      );
    } else {
      setBenchmarkUpvoteDeltas((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    }
    void upvoteBenchmarkApi(id);
  };

  const handleSubmitCompatibilityReport = async (
    payload: CreateCompatibilityPayload
  ) => {
    const created = await postCompatibilityReport(payload);
    setServerReports((prev) => [created, ...prev]);
  };

  const handleVoteCompatibilityHelpful = (id: string) => {
    const isCustom = serverReports.some((r) => r.id === id);
    if (isCustom) {
      setServerReports((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, helpfulVotes: r.helpfulVotes + 1 } : r
        )
      );
    } else {
      setReportVoteDeltas((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    }
    void voteCompatibilityHelpfulApi(id);
  };

  const handlePublishCommunityBuild = async (payload: CreateCommunityBuildPayload) => {
    const created = await postCommunityBuild(payload);
    setServerCommunityBuilds((prev) => [created, ...prev]);
  };

  const handleUpvoteCommunityBuild = (id: string) => {
    if (upvotedBuildIds.includes(id)) return;
    setUpvotedBuildIds((prev) => [...prev, id]);
    const isCustom = serverCommunityBuilds.some((b) => b.id === id);
    if (isCustom) {
      setServerCommunityBuilds((prev) =>
        prev.map((b) => (b.id === id ? { ...b, upvotes: b.upvotes + 1 } : b))
      );
    } else {
      setCommunityBuildUpvoteDeltas((prev) => ({
        ...prev,
        [id]: (prev[id] ?? 0) + 1,
      }));
    }
    void upvoteCommunityBuildApi(id);
  };

  const handleLoadCommunityBuild = (build: PcBuildSelection) => {
    setWorkspace((prev) => ({ ...prev, activeBuild: build }));
    setSelectedProductId(null);
    setActiveTab('builder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    flashBanner(`Loaded "${build.name}" into your PC Builder.`);
  };

  const handleSaveWorkspaceBlogPost = (input: SaveWorkspaceBlogPostInput): BlogPost => {
    const today = getTodayIsoDate();
    const paragraphs = splitBodyParagraphs(input.markdownContent);
    const excerpt = extractPlainExcerpt(input.markdownContent);
    const readTimeMinutes = estimateReadTimeMinutes(input.markdownContent);

    const existing = input.id
      ? workspace.blogPosts.find((p) => p.id === input.id)
      : undefined;

    const relatedProductIds = input.relatedProductId
      ? [input.relatedProductId]
      : existing?.relatedProductIds ?? [];

    const savedPost: BlogPost = existing
      ? {
          ...existing,
          title: input.title,
          subtitle: input.subtitle,
          category: input.category,
          author: input.author,
          authorRole: input.authorRole,
          coverImage: input.coverImage,
          markdownContent: input.markdownContent,
          body: paragraphs.length > 0 ? paragraphs : [excerpt],
          excerpt,
          readTimeMinutes,
          pullQuote: input.pullQuote,
          tags: input.tags,
          featured: input.featured,
          relatedProductId: input.relatedProductId,
          relatedProductIds,
          updatedAt: today,
          isUserAuthored: true,
        }
      : {
          id: `blog-w-${Date.now()}`,
          title: input.title,
          subtitle: input.subtitle,
          category: input.category,
          author: input.author,
          authorRole: input.authorRole,
          publishedAt: today,
          updatedAt: today,
          readTimeMinutes,
          coverImage: input.coverImage,
          excerpt,
          body: paragraphs.length > 0 ? paragraphs : [excerpt],
          markdownContent: input.markdownContent,
          pullQuote: input.pullQuote,
          tags: input.tags,
          featured: input.featured,
          relatedProductId: input.relatedProductId,
          relatedProductIds,
          buildSnapshot: workspace.activeBuild,
          isUserAuthored: true,
          likes: 1,
        };

    setWorkspace((prev) => {
      const existsInPrev = prev.blogPosts.some((p) => p.id === savedPost.id);
      const nextPosts = existsInPrev
        ? prev.blogPosts.map((p) => (p.id === savedPost.id ? savedPost : p))
        : [savedPost, ...prev.blogPosts];
      return {
        ...prev,
        blogPosts: nextPosts,
      };
    });

    if (!existing) {
      const payload: CreateBlogPostPayload = {
        title: savedPost.title,
        subtitle: savedPost.subtitle,
        category: savedPost.category,
        author: savedPost.author,
        authorRole: savedPost.authorRole,
        coverImage: savedPost.coverImage,
        body: savedPost.body,
        pullQuote: savedPost.pullQuote,
        relatedProductIds: savedPost.relatedProductIds,
      };
      void postBlogPost(payload).catch(() => {
        // Local workspace state is primary
      });
    }

    flashBanner(
      existing
        ? `Updated Markdown blog post "${savedPost.title}" in workspace.`
        : `Saved new Markdown blog post "${savedPost.title}" to workspace.`
    );
    return savedPost;
  };

  const handleDeleteWorkspaceBlogPost = (postId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      blogPosts: prev.blogPosts.filter((p) => p.id !== postId),
    }));
    flashBanner('Removed blog post from workspace state.');
  };

  const handleLikeBlogPost = (id: string) => {
    if (likedBlogIds.includes(id)) return;
    setLikedBlogIds((prev) => [...prev, id]);
    const isCustom = serverBlogPosts.some((p) => p.id === id);
    if (isCustom) {
      setServerBlogPosts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, likes: p.likes + 1 } : p))
      );
    } else {
      setBlogLikeDeltas((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    }
    void likeBlogPostApi(id);
  };

  const handlePullSyncKey = async (newKey: string) => {
    const pulled = await pullCloudSync(newKey);
    setWorkspace((prev) => ({
      syncKey: pulled.syncKey,
      userHandle: pulled.userHandle,
      theme: pulled.theme,
      region: isValidRegionCode(pulled.region) ? pulled.region : 'US',
      alerts: pulled.alerts,
      savedBuilds: pulled.savedBuilds,
      activeBuild: pulled.activeBuild,
      compareIds: pulled.compareIds,
      recentProductIds: prev.recentProductIds,
      warranties: Array.isArray(pulled.warranties) ? pulled.warranties : prev.warranties,
      blogPosts: Array.isArray(pulled.blogPosts)
        ? normalizeWorkspaceBlogPosts(pulled.blogPosts)
        : prev.blogPosts,
      lastSyncedAt: pulled.updatedAt,
    }));
    setSyncStatus('synced');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `siliconindex-${workspace.syncKey.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navigateTab = (tab: NavTab) => {
    setSelectedProductId(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof LayoutGrid }> = [
    { id: 'catalogue', label: 'Catalogue', shortLabel: 'Catalogue', icon: LayoutGrid },
    { id: 'benchmarks', label: 'Benchmarks', shortLabel: 'Bench', icon: Gauge },
    { id: 'builder', label: 'PC Builder', shortLabel: 'Builder', icon: Cpu },
    { id: 'community', label: 'Community Builds', shortLabel: 'Builds', icon: Users },
    { id: 'blog', label: 'Blog', shortLabel: 'Blog', icon: BookOpen },
    {
      id: 'alerts',
      label: triggeredAlertsCount > 0 ? `Price Alerts (${triggeredAlertsCount})` : 'Price Alerts',
      shortLabel: triggeredAlertsCount > 0 ? `Alerts (${triggeredAlertsCount})` : 'Alerts',
      icon: Bell,
    },
    {
      id: 'warranties',
      label: expiringWarrantiesCount > 0 ? `Warranties (${expiringWarrantiesCount})` : 'Warranties',
      shortLabel: 'Warranty',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="liquid-canvas min-h-screen overflow-x-clip text-slate-900 transition-colors dark:text-slate-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="glass-nav sticky top-0 z-40 min-h-14">
        <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8 min-w-0">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => navigateTab('catalogue')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50"
          >
            SiliconIndex
          </button>

          {/* Zone 2: Concise single-line text nav links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-3 lg:gap-5 md:flex min-w-0 overflow-x-auto"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id && !selectedProductId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`border-b-2 py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'border-blue-600 text-slate-900 dark:border-blue-400 dark:text-slate-50'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Actions & Cloud Sync */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="calm-mode-toggle"
              aria-pressed={calmMode}
              onClick={() => setCalmMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                calmMode
                  ? 'border-teal-500 bg-teal-600 text-white'
                  : 'border-slate-200/90 bg-white/85 text-slate-800 shadow-2xs hover:border-blue-500/60 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200'
              }`}
            >
              <span>{calmMode ? 'Calm On' : 'Calm'}</span>
            </button>
            <button
              type="button"
              data-testid="open-request-feature-btn"
              onClick={() => setFeedbackModalTab('feature')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/85 px-2.5 lg:px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-blue-500/60 hover:text-blue-600 whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:border-blue-400/60 dark:hover:text-blue-300"
            >
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              <span className="hidden lg:inline">Request Feature</span>
              <span className="lg:hidden">Feature</span>
            </button>
            <button
              type="button"
              data-testid="open-provide-feedback-btn"
              onClick={() => setFeedbackModalTab('feedback')}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/85 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-blue-500/60 hover:text-blue-600 whitespace-nowrap shrink-0 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:border-blue-400/60 dark:hover:text-blue-300"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Provide Feedback</span>
            </button>
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="rounded-2xl bg-slate-900 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white shadow-xs transition-transform duration-150 hover:scale-[1.02] hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Cloud Sync
            </button>
          </div>
        </div>
      </header>

      {/* Persistent 30-Day Warranty Expiration Alert Banner */}
      {urgentExpiringWarranties.length > 0 && !warrantyBannerDismissed && (
        <div
          data-testid="warranty-expiry-banner"
          role="status"
          className="border-b border-amber-300/75 bg-amber-50/90 backdrop-blur-md dark:border-amber-800/70 dark:bg-amber-950/75"
        >
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2 text-amber-950 dark:text-amber-100">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="leading-snug">
                <span className="font-semibold">Warranty Expiring Within 30 Days:</span>{' '}
                <span className="font-medium">
                  {urgentExpiringWarranties[0].record.hardwareName}
                </span>{' '}
                <span className="font-mono text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  ({urgentExpiringWarranties[0].remainingLabel} · {urgentExpiringWarranties[0].expirationDate})
                </span>
                {urgentExpiringWarranties.length > 1 && (
                  <span className="ml-1.5 font-medium text-amber-800 dark:text-amber-300">
                    +{urgentExpiringWarranties.length - 1} more
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="banner-review-warranties-btn"
                onClick={() => navigateTab('warranties')}
                className="rounded-full bg-amber-900 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
              >
                Review Warranties
              </button>
              <button
                type="button"
                data-testid="banner-notify-btn"
                onClick={() => {
                  void handleDispatchWarrantyNotification();
                }}
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/80 bg-white/75 px-2.5 py-1 text-[11px] font-medium text-amber-950 transition-colors hover:bg-white dark:border-amber-700 dark:bg-amber-950/80 dark:text-amber-100 dark:hover:bg-amber-900"
              >
                <BellRing className="h-3 w-3" />
                Browser Alert
              </button>
              <button
                type="button"
                data-testid="banner-dismiss-btn"
                onClick={() => setWarrantyBannerDismissed(true)}
                aria-label="Dismiss warranty expiration alert"
                className="rounded-full p-1 text-amber-800 transition-colors hover:bg-amber-200/70 dark:text-amber-300 dark:hover:bg-amber-900/70"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transient feedback banner */}
      {statusBanner && (
        <div className="border-b border-blue-200/70 bg-blue-50/85 px-4 py-2 text-center text-xs font-medium text-blue-800 backdrop-blur-md dark:border-blue-900/60 dark:bg-blue-950/70 dark:text-blue-200">
          {statusBanner}
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8">
        {selectedProduct ? (
          <ProductDetailView
            product={selectedProduct}
            allProducts={products}
            benchmarks={benchmarks}
            existingAlert={workspace.alerts.find(
              (a) => a.productId === selectedProduct.id
            )}
            isCompared={workspace.compareIds.includes(selectedProduct.id)}
            isRefreshingPrices={isRefreshingPrices}
            region={workspace.region}
            theme={workspace.theme}
            onBack={() => setSelectedProductId(null)}
            onSelectProduct={handleSelectProduct}
            onSaveAlert={handleSaveAlert}
            onToggleCompare={handleToggleCompare}
            onAddToBuilder={handleAddToBuilder}
            onRefreshPrices={handleRefreshPrices}
            onOpenBenchmarks={(pid) => {
              setBenchmarkPreselectId(pid);
              setSelectedProductId(null);
              setActiveTab('benchmarks');
            }}
          />
        ) : activeTab === 'catalogue' ? (
          <CatalogueView
            products={products}
            filters={filters}
            alerts={workspace.alerts}
            compareIds={workspace.compareIds}
            recentProductIds={workspace.recentProductIds}
            theme={workspace.theme}
            region={workspace.region}
            isRefreshingPrices={isRefreshingPrices}
            lastMarketSync={lastMarketSync}
            onChangeFilters={setFilters}
            onSelectProduct={handleSelectProduct}
            onClearRecent={handleClearRecent}
            onQuickTrack={handleQuickTrack}
            onToggleCompare={handleToggleCompare}
            onClearCompare={handleClearCompare}
            onOpenCompare={() => setCompareModalOpen(true)}
            onAddToBuilder={handleAddToBuilder}
            onRefreshPrices={handleRefreshPrices}
            onToggleTheme={() =>
              setWorkspace((prev) => ({
                ...prev,
                theme: prev.theme === 'dark' ? 'light' : 'dark',
              }))
            }
            onChangeRegion={handleChangeRegion}
            onOpenBlog={() => navigateTab('blog')}
          />
        ) : activeTab === 'benchmarks' ? (
          <BenchmarksView
            products={products}
            benchmarks={benchmarks}
            defaultProductId={benchmarkPreselectId}
            userHandle={workspace.userHandle}
            onSubmitBenchmark={handleSubmitBenchmark}
            onUpvote={handleUpvoteBenchmark}
            onSelectProduct={handleSelectProduct}
          />
        ) : activeTab === 'builder' ? (
          <PcBuilderView
            products={products}
            activeBuild={workspace.activeBuild}
            savedBuilds={workspace.savedBuilds}
            reports={compatibilityReports}
            compareIds={workspace.compareIds}
            userHandle={workspace.userHandle}
            region={workspace.region}
            theme={workspace.theme}
            onChangeBuild={(nextBuild) =>
              setWorkspace((prev) => ({ ...prev, activeBuild: nextBuild }))
            }
            onSaveBuild={handleSaveBuild}
            onChangeRegion={handleChangeRegion}
            onToggleCompare={handleToggleCompare}
            onClearCompare={handleClearCompare}
            onOpenCompare={() => setCompareModalOpen(true)}
            onSubmitReport={handleSubmitCompatibilityReport}
            onVoteHelpful={handleVoteCompatibilityHelpful}
          />
        ) : activeTab === 'community' ? (
          <CommunityBuildsView
            builds={communityBuilds}
            products={products}
            activeBuild={workspace.activeBuild}
            userHandle={workspace.userHandle}
            region={workspace.region}
            upvotedBuildIds={upvotedBuildIds}
            onUpvoteBuild={handleUpvoteCommunityBuild}
            onLoadBuild={handleLoadCommunityBuild}
            onPublishBuild={handlePublishCommunityBuild}
          />
        ) : activeTab === 'blog' ? (
          <BlogView
            posts={blogPosts}
            products={products}
            activeBuild={workspace.activeBuild}
            region={workspace.region}
            userHandle={workspace.userHandle}
            likedPostIds={likedBlogIds}
            onLikePost={handleLikeBlogPost}
            onSaveWorkspacePost={handleSaveWorkspaceBlogPost}
            onDeleteWorkspacePost={handleDeleteWorkspaceBlogPost}
            onSelectProduct={handleSelectProduct}
            onSwitchToCatalogue={() => navigateTab('catalogue')}
          />
        ) : activeTab === 'alerts' ? (
          <PriceAlertsView
            products={products}
            alerts={workspace.alerts}
            region={workspace.region}
            isRefreshingPrices={isRefreshingPrices}
            onAddOrUpdateAlert={handleSaveAlert}
            onToggleAlertActive={handleToggleAlertActive}
            onDeleteAlert={handleDeleteAlert}
            onRefreshPrices={handleRefreshPrices}
            onSelectProduct={handleSelectProduct}
          />
        ) : (
          <WarrantyManagementView
            products={products}
            warranties={workspace.warranties}
            region={workspace.region}
            userHandle={workspace.userHandle}
            onAddWarranty={handleAddWarranty}
            onUpdateWarranty={handleUpdateWarranty}
            onDeleteWarranty={handleDeleteWarranty}
            onSelectProduct={handleSelectProduct}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="hidden border-t border-slate-200 py-6 text-xs text-slate-500 md:block dark:border-slate-800 dark:text-slate-400">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <span>
            SiliconIndex · {getRegionConfig(workspace.region).name} ({getRegionConfig(workspace.region).currencyCode}) · Enthusiast Hardware Specifications &amp; Market Data
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setFeedbackModalTab('feature')}
              className="font-medium text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Request a Feature
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setFeedbackModalTab('feedback')}
              className="font-medium text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Provide Feedback
            </button>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Sync Profile {workspace.syncKey}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (56px height; total fixed mobile chrome = 56 + 56 = 112px < 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="glass-nav fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-7 border-t border-b-0 md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id && !selectedProductId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTab(item.id)}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-medium whitespace-nowrap ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {compareModalOpen && (
        <CompareModal
          products={comparedProducts}
          region={workspace.region}
          onClose={() => setCompareModalOpen(false)}
          onRemove={handleToggleCompare}
          onClearAll={() => {
            handleClearCompare();
            setCompareModalOpen(false);
          }}
          onOpenProduct={handleSelectProduct}
        />
      )}

      {syncModalOpen && (
        <CloudSyncModal
          syncKey={workspace.syncKey}
          userHandle={workspace.userHandle}
          lastSyncedAt={workspace.lastSyncedAt}
          syncStatus={syncStatus}
          syncError={syncError}
          alertsCount={workspace.alerts.length}
          buildsCount={workspace.savedBuilds.length}
          warrantiesCount={workspace.warranties.length}
          theme={workspace.theme}
          region={workspace.region}
          onClose={() => setSyncModalOpen(false)}
          onUpdateHandle={(handle) =>
            setWorkspace((prev) => ({ ...prev, userHandle: handle }))
          }
          onPushSync={() => pushWorkspaceToCloud(workspace)}
          onPullSyncKey={handlePullSyncKey}
          onToggleTheme={() =>
            setWorkspace((prev) => ({
              ...prev,
              theme: prev.theme === 'dark' ? 'light' : 'dark',
            }))
          }
          onChangeRegion={handleChangeRegion}
          onOpenWarranties={() => navigateTab('warranties')}
          onExportJson={handleExportJson}
        />
      )}

      {feedbackModalTab && (
        <FeatureRequestAndFeedbackModal
          initialTab={feedbackModalTab}
          userHandle={workspace.userHandle}
          onClose={() => setFeedbackModalTab(null)}
        />
      )}
    </div>
  );
}
