import type {
  BenchmarkEntry,
  BlogCategory,
  BlogPost,
  CloudSyncPayload,
  CommunityBuild,
  CommunityBuildUseCase,
  CommunityCompatibilityReport,
  CompatibilityVerdict,
  PcBuildSelection,
} from '../types/hardware';

export interface ServerCommunityState {
  benchmarks: BenchmarkEntry[];
  benchmarkUpvoteDeltas: Record<string, number>;
  compatibilityReports: CommunityCompatibilityReport[];
  compatibilityVoteDeltas: Record<string, number>;
  communityBuilds?: CommunityBuild[];
  communityBuildUpvoteDeltas?: Record<string, number>;
  blogPosts?: BlogPost[];
  blogLikeDeltas?: Record<string, number>;
  priceOverrides: Record<
    string,
    {
      retailerAdjustments: Record<string, number>;
      updatedAt: string;
    }
  >;
  lastMarketSync: string;
}

const LOCAL_STATE_KEY = 'siliconindex_sovereign_state_v1';
const LOCAL_SYNC_PREFIX = 'siliconindex_sync_profile_v1_';

function readLocalState(): ServerCommunityState {
  try {
    const raw = window.localStorage.getItem(LOCAL_STATE_KEY);
    if (raw) {
      return JSON.parse(raw) as ServerCommunityState;
    }
  } catch {
    // fallback to clean initial state
  }
  return {
    benchmarks: [],
    benchmarkUpvoteDeltas: {},
    compatibilityReports: [],
    compatibilityVoteDeltas: {},
    communityBuilds: [],
    communityBuildUpvoteDeltas: {},
    blogPosts: [],
    blogLikeDeltas: {},
    priceOverrides: {},
    lastMarketSync: new Date().toISOString(),
  };
}

function writeLocalState(next: ServerCommunityState): void {
  try {
    window.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export async function fetchServerState(): Promise<ServerCommunityState | null> {
  return readLocalState();
}

export async function refreshLivePrices(
  _productIds: string[],
  _trackedProductIds: string[]
): Promise<{
  priceOverrides: ServerCommunityState['priceOverrides'];
  lastMarketSync: string;
}> {
  const state = readLocalState();
  const lastMarketSync = new Date().toISOString();
  state.lastMarketSync = lastMarketSync;
  writeLocalState(state);
  return {
    priceOverrides: state.priceOverrides,
    lastMarketSync,
  };
}

export interface CreateBenchmarkPayload {
  productId: string;
  suite: BenchmarkEntry['suite'];
  score: number;
  peakTempC: number;
  powerDrawW: number;
  noiseDba: number;
  configNote: string;
  driverOrBios: string;
  submittedBy: string;
}

export async function postBenchmark(
  payload: CreateBenchmarkPayload
): Promise<BenchmarkEntry> {
  const state = readLocalState();
  const entry: BenchmarkEntry = {
    id: `bench-${Date.now().toString(36)}`,
    productId: payload.productId,
    suite: payload.suite,
    score: payload.score,
    unit: payload.suite.includes('FPS') ? 'fps' : payload.suite.includes('tok/s') ? 'tok/s' : 'pts',
    peakTempC: payload.peakTempC,
    powerDrawW: payload.powerDrawW,
    noiseDba: payload.noiseDba,
    configNote: payload.configNote,
    driverOrBios: payload.driverOrBios,
    submittedBy: payload.submittedBy || 'Local Operator',
    verified: false,
    upvotes: 1,
    submittedAt: new Date().toISOString().slice(0, 10),
  };
  state.benchmarks = [entry, ...state.benchmarks].slice(0, 80);
  writeLocalState(state);
  return entry;
}

export async function upvoteBenchmarkApi(id: string): Promise<void> {
  const state = readLocalState();
  state.benchmarkUpvoteDeltas[id] = (state.benchmarkUpvoteDeltas[id] ?? 0) + 1;
  writeLocalState(state);
}

export interface CreateCompatibilityPayload {
  partIds: string[];
  partSummary: string;
  verdict: CompatibilityVerdict;
  biosOrFirmwareNote: string;
  notes: string;
  submittedBy: string;
}

export async function postCompatibilityReport(
  payload: CreateCompatibilityPayload
): Promise<CommunityCompatibilityReport> {
  const state = readLocalState();
  const entry: CommunityCompatibilityReport = {
    id: `compat-${Date.now().toString(36)}`,
    partIds: payload.partIds,
    partSummary: payload.partSummary,
    verdict: payload.verdict,
    biosOrFirmwareNote: payload.biosOrFirmwareNote,
    notes: payload.notes,
    submittedBy: payload.submittedBy || 'Local Operator',
    helpfulVotes: 1,
    submittedAt: new Date().toISOString().slice(0, 10),
  };
  state.compatibilityReports = [entry, ...state.compatibilityReports].slice(0, 80);
  writeLocalState(state);
  return entry;
}

export async function voteCompatibilityHelpfulApi(id: string): Promise<void> {
  const state = readLocalState();
  state.compatibilityVoteDeltas[id] = (state.compatibilityVoteDeltas[id] ?? 0) + 1;
  writeLocalState(state);
}

export interface CreateCommunityBuildPayload {
  title: string;
  author: string;
  useCase: CommunityBuildUseCase;
  summary: string;
  build: PcBuildSelection;
}

export async function postCommunityBuild(
  payload: CreateCommunityBuildPayload
): Promise<CommunityBuild> {
  const state = readLocalState();
  const entry: CommunityBuild = {
    id: `build-${Date.now().toString(36)}`,
    title: payload.title,
    author: payload.author || 'Local Operator',
    useCase: payload.useCase,
    summary: payload.summary,
    build: payload.build,
    upvotes: 1,
    createdAt: new Date().toISOString().slice(0, 10),
    verified: false,
  };
  state.communityBuilds = [entry, ...(state.communityBuilds ?? [])].slice(0, 80);
  writeLocalState(state);
  return entry;
}

export async function upvoteCommunityBuildApi(id: string): Promise<void> {
  const state = readLocalState();
  const deltas = state.communityBuildUpvoteDeltas ?? {};
  deltas[id] = (deltas[id] ?? 0) + 1;
  state.communityBuildUpvoteDeltas = deltas;
  writeLocalState(state);
}

export interface CreateBlogPostPayload {
  title: string;
  subtitle: string;
  category: BlogCategory;
  author: string;
  authorRole?: string;
  pullQuote?: string;
  coverImage?: string;
  body: string[];
  relatedProductIds: string[];
}

export async function postBlogPost(payload: CreateBlogPostPayload): Promise<BlogPost> {
  const state = readLocalState();
  const wordCount = payload.body.join(' ').trim().split(/\s+/).filter(Boolean).length;
  const entry: BlogPost = {
    id: `blog-${Date.now().toString(36)}`,
    title: payload.title,
    subtitle: payload.subtitle,
    category: payload.category,
    author: payload.author || 'Local Operator',
    authorRole: payload.authorRole ?? 'Hardware Analyst',
    publishedAt: new Date().toISOString().slice(0, 10),
    readTimeMinutes: Math.max(1, Math.round(wordCount / 180)),
    coverImage: payload.coverImage ?? './src/assets/images/hw_gpu_flagship_1796471141040.jpg',
    excerpt: payload.subtitle || (payload.body[0] ?? '').slice(0, 140),
    markdownContent: payload.body.join('\n\n'),
    pullQuote: payload.pullQuote,
    likes: 1,
    body: payload.body,
    relatedProductIds: payload.relatedProductIds,
  };
  state.blogPosts = [entry, ...(state.blogPosts ?? [])].slice(0, 40);
  writeLocalState(state);
  return entry;
}

export async function likeBlogPostApi(id: string): Promise<void> {
  const state = readLocalState();
  const deltas = state.blogLikeDeltas ?? {};
  deltas[id] = (deltas[id] ?? 0) + 1;
  state.blogLikeDeltas = deltas;
  writeLocalState(state);
}

export async function pushCloudSync(
  payload: CloudSyncPayload
): Promise<CloudSyncPayload> {
  const saved: CloudSyncPayload = {
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(
      `${LOCAL_SYNC_PREFIX}${encodeURIComponent(payload.syncKey)}`,
      JSON.stringify(saved)
    );
  } catch {
    // ignore storage errors
  }
  return saved;
}

export async function pullCloudSync(syncKey: string): Promise<CloudSyncPayload> {
  try {
    const raw = window.localStorage.getItem(
      `${LOCAL_SYNC_PREFIX}${encodeURIComponent(syncKey)}`
    );
    if (raw) {
      return JSON.parse(raw) as CloudSyncPayload;
    }
  } catch {
    // fallback error
  }
  throw new Error(`No local sync profile saved yet for key "${syncKey}". Push your profile first.`);
}
