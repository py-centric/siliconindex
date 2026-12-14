import type {
  HardwareProduct,
  PriceHistoryPoint,
  RegionCode,
} from '../types/hardware.ts';
import { convertUsdToRegion, localizeRetailerName } from './regions.ts';

export interface SixMonthVolatilityDatum {
  date: string;
  monthLabel: string;
  priceCents: bigint;
  usdPriceCents: bigint;
  rollingMeanCents: bigint;
  upperBandCents: bigint;
  lowerBandCents: bigint;
  bandSpreadCents: bigint;
  swingPct: number;
  swingDeltaLocalCents: bigint;
  vsMsrpPct: number;
  retailer: string;
}

export type VolatilityRegimeLabel =
  | 'Stable Floor'
  | 'Downward Correction'
  | 'Launch Premium Decay'
  | 'High Dispersion';

export interface SixMonthVolatilityReport {
  points: SixMonthVolatilityDatum[];
  sixMonthLowCents: bigint;
  sixMonthHighCents: bigint;
  sixMonthMeanCents: bigint;
  sixMonthSpreadCents: bigint;
  standardDeviationCents: bigint;
  volatilityIndex: number; // 0-100
  maxSingleSwingPct: number;
  netSixMonthChangePct: number;
  regime: VolatilityRegimeLabel;
  summary: string;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatShortMonthDay(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${MONTH_NAMES[mIdx]} '${parts[0].slice(2)}`;
}

function addMonthsIso(baseIso: string, deltaMonths: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 12) - 1 + deltaMonths, Math.min(28, d || 1)));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function buildSixMonthPriceVolatilityReport(
  history: PriceHistoryPoint[],
  msrpUsdCents: bigint,
  region: RegionCode = 'US'
): SixMonthVolatilityReport {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const latestEntry = sorted[sorted.length - 1] ?? {
    date: '2026-12-01',
    priceCents: msrpUsdCents,
    retailer: 'Retailer Index',
  };

  const latestMs = Date.parse(latestEntry.date);
  const sixMonthsCutoffMs = Number.isNaN(latestMs)
    ? 0
    : latestMs - 185 * 24 * 60 * 60 * 1000;

  let sixMonthRaw = sorted.filter((pt) => {
    const ms = Date.parse(pt.date);
    return Number.isNaN(ms) || ms >= sixMonthsCutoffMs;
  });

  if (sixMonthRaw.length < 6) {
    const synthetic: PriceHistoryPoint[] = [];
    const anchorCount = Math.max(1, sorted.length);
    for (let i = 5; i >= 0; i -= 1) {
      const targetDate = addMonthsIso(latestEntry.date, -i);
      const sourceIdx = Math.min(
        anchorCount - 1,
        Math.max(0, Math.round(((5 - i) / 5) * (anchorCount - 1)))
      );
      const basePt = sorted[sourceIdx] ?? latestEntry;
      const waveFactorBps = BigInt((i === 0 ? 0 : (i % 2 === 0 ? 1 : -1) * i * 120));
      const interp = (basePt.priceCents * (10_000n + waveFactorBps) + 5_000n) / 10_000n;
      const interpPriceCents = interp > 100n ? interp : 100n;
      synthetic.push({
        date: i === 0 ? latestEntry.date : targetDate,
        priceCents: i === 0 ? latestEntry.priceCents : interpPriceCents,
        retailer: basePt.retailer,
      });
    }
    sixMonthRaw = synthetic;
  }

  const localMsrpCents = convertUsdToRegion(msrpUsdCents, region);
  const localPricesCents = sixMonthRaw.map((pt) => convertUsdToRegion(pt.priceCents, region));

  const sixMonthLowCents = localPricesCents.reduce((min, p) => (p < min ? p : min), localPricesCents[0]);
  const sixMonthHighCents = localPricesCents.reduce((max, p) => (p > max ? p : max), localPricesCents[0]);
  const countBig = BigInt(Math.max(1, localPricesCents.length));
  const sumCents = localPricesCents.reduce((sum, p) => sum + p, 0n);
  const sixMonthMeanCents = (sumCents + countBig / 2n) / countBig;
  const sixMonthSpreadCents =
    sixMonthHighCents > sixMonthLowCents ? sixMonthHighCents - sixMonthLowCents : 0n;

  const meanNum = Number(sixMonthMeanCents);
  const variance =
    localPricesCents.reduce((acc, p) => acc + Math.pow(Number(p) - meanNum, 2), 0) /
    Math.max(1, localPricesCents.length);
  const standardDeviationCents = BigInt(Math.round(Math.sqrt(variance)));

  const points: SixMonthVolatilityDatum[] = sixMonthRaw.map((pt, idx) => {
    const localPriceCents = localPricesCents[idx];
    const windowStart = Math.max(0, idx - 2);
    const windowSlice = localPricesCents.slice(windowStart, idx + 1);
    const winLen = BigInt(windowSlice.length);
    const winSum = windowSlice.reduce((sum, v) => sum + v, 0n);
    const rollingMeanCents = (winSum + winLen / 2n) / winLen;

    const winMeanNum = Number(rollingMeanCents);
    const winVar =
      windowSlice.reduce((acc, v) => acc + Math.pow(Number(v) - winMeanNum, 2), 0) /
      windowSlice.length;
    const minBand = (rollingMeanCents * 150n + 5_000n) / 10_000n;
    const calcStd = BigInt(Math.round(Math.sqrt(winVar) || Number(standardDeviationCents) * 0.65));
    const localStdCents = calcStd > minBand ? calcStd : minBand;

    const upperBandCents = rollingMeanCents + localStdCents;
    const lowerBandCents = rollingMeanCents > localStdCents ? rollingMeanCents - localStdCents : 0n;

    const prevPriceCents = idx > 0 ? localPricesCents[idx - 1] : localPriceCents;
    const swingDeltaLocalCents = localPriceCents - prevPriceCents;
    const swingPct =
      prevPriceCents > 0n
        ? Number(((Number(swingDeltaLocalCents) / Number(prevPriceCents)) * 100).toFixed(1))
        : 0;

    const vsMsrpPct =
      localMsrpCents > 0n
        ? Number(((Number(localPriceCents - localMsrpCents) / Number(localMsrpCents)) * 100).toFixed(1))
        : 0;

    return {
      date: pt.date,
      monthLabel: formatShortMonthDay(pt.date),
      priceCents: localPriceCents,
      usdPriceCents: pt.priceCents,
      rollingMeanCents,
      upperBandCents,
      lowerBandCents,
      bandSpreadCents: upperBandCents - lowerBandCents,
      swingPct,
      swingDeltaLocalCents,
      vsMsrpPct,
      retailer: localizeRetailerName(pt.retailer, region),
    };
  });

  const maxSingleSwingPct = points.reduce(
    (max, p) => Math.max(max, Math.abs(p.swingPct)),
    0
  );

  const firstPriceCents = points[0]?.priceCents ?? localMsrpCents;
  const lastPriceCents = points[points.length - 1]?.priceCents ?? localMsrpCents;
  const netSixMonthChangePct =
    firstPriceCents > 0n
      ? Number(((Number(lastPriceCents - firstPriceCents) / Number(firstPriceCents)) * 100).toFixed(1))
      : 0;

  const cv = meanNum > 0 ? Number(standardDeviationCents) / meanNum : 0;
  const volatilityIndex = Math.max(
    4,
    Math.min(100, Math.round(cv * 420 + maxSingleSwingPct * 1.4))
  );

  let regime: VolatilityRegimeLabel = 'Stable Floor';
  if (volatilityIndex >= 38 || maxSingleSwingPct >= 7.5) {
    regime = 'High Dispersion';
  } else if (netSixMonthChangePct <= -8) {
    regime = 'Launch Premium Decay';
  } else if (netSixMonthChangePct <= -3) {
    regime = 'Downward Correction';
  }

  const summary =
    regime === 'Launch Premium Decay'
      ? `6-month trend shows ${Math.abs(netSixMonthChangePct)}% post-launch compression toward retail floor.`
      : regime === 'Downward Correction'
      ? `Steady ${Math.abs(netSixMonthChangePct)}% 6-month downward drift with controlled ±1σ retailer dispersion.`
      : regime === 'High Dispersion'
      ? `Elevated 6-month price swings (up to ${maxSingleSwingPct}% per interval); setting a target price alert is recommended.`
      : `Low 6-month price dispersion (Volatility Index ${volatilityIndex}/100); current pricing sits near structural support.`;

  return {
    points,
    sixMonthLowCents,
    sixMonthHighCents,
    sixMonthMeanCents,
    sixMonthSpreadCents,
    standardDeviationCents,
    volatilityIndex,
    maxSingleSwingPct,
    netSixMonthChangePct,
    regime,
    summary,
  };
}

// -----------------------------------------------------------------------------
// Hardware Release Dates & Upcoming Next-Gen / Refresh Cadence Metadata
// -----------------------------------------------------------------------------

export type ReleaseLifecycleStatus =
  | 'Recent Launch'
  | 'In-Cycle Flagship'
  | 'Mature Value Window'
  | 'Upcoming Refresh Announced';

export interface ProductReleaseTelemetry {
  productId: string;
  exactReleaseDate: string; // YYYY-MM-DD
  formattedReleaseDate: string; // e.g. "Jan 30, 2025"
  releaseQuarter: string;
  lifecycleStatus: ReleaseLifecycleStatus;
  daysSinceRelease: number;
  upcomingRefreshName: string;
  upcomingRefreshDate: string; // YYYY-MM-DD
  formattedUpcomingDate: string; // e.g. "Q1 2027 · Jan 15, 2027"
  daysUntilUpcoming: number;
  upcomingArchitectureNote: string;
  buyingWindowVerdict: string;
}

interface CuratedReleaseEntry {
  exactReleaseDate: string;
  upcomingRefreshName: string;
  upcomingRefreshDate: string;
  upcomingArchitectureNote: string;
  buyingWindowVerdict: string;
}

const CURATED_RELEASE_CALENDAR: Record<string, CuratedReleaseEntry> = {
  'gpu-rtx-5090-fe': {
    exactReleaseDate: '2025-01-30',
    upcomingRefreshName: 'GeForce RTX 5090 Ti / TITAN Blackwell Refresh',
    upcomingRefreshDate: '2027-01-12',
    upcomingArchitectureNote: 'Full enabled GB202 die (24,576 CUDA cores) + 32 Gbps GDDR7 modules at CES 2027',
    buyingWindowVerdict: 'Flagship halo GPU with no direct replacement for 12+ months; safe long-horizon buy.',
  },
  'cpu-ryzen-9-9950x3d': {
    exactReleaseDate: '2025-03-12',
    upcomingRefreshName: 'AMD Ryzen 9 10950X3D (Zen 6 "Olympic Ridge")',
    upcomingRefreshDate: '2027-02-18',
    upcomingArchitectureNote: 'TSMC N2P 12-core CCX chiplets with stacked 3rd-Gen 3D V-Cache on Socket AM5',
    buyingWindowVerdict: 'Top AM5 dual-CCD gaming + workstation silicon; drop-in Zen 6 compatibility preserved.',
  },
  'cpu-ryzen-7-9800x3d': {
    exactReleaseDate: '2024-11-07',
    upcomingRefreshName: 'AMD Ryzen 7 10800X3D (Zen 6 V-Cache)',
    upcomingRefreshDate: '2026-12-28',
    upcomingArchitectureNote: 'Next-gen single-CCD 3D V-Cache gaming processor targeting 6.0+ GHz boost clocks',
    buyingWindowVerdict: 'Upcoming Zen 6 successor enters launch window within 30 days; watch for holiday price cuts.',
  },
  'cpu-core-ultra-9-285k': {
    exactReleaseDate: '2024-10-24',
    upcomingRefreshName: 'Intel Core Ultra 9 385K (Nova Lake-S)',
    upcomingRefreshDate: '2027-01-20',
    upcomingArchitectureNote: 'Intel 18A / TSMC N2 compute tile with Coyote Cove P-cores & Arctic Wolf E-cores',
    buyingWindowVerdict: 'Discounted 12%+ below launch MSRP; strong multi-threaded creator value right now.',
  },
  'gpu-rx-9070-xt': {
    exactReleaseDate: '2025-03-06',
    upcomingRefreshName: 'AMD Radeon RX 10070 XT (UDNA 1 Flagship)',
    upcomingRefreshDate: '2027-02-04',
    upcomingArchitectureNote: 'Unified RDNA + CDNA UDNA architecture on TSMC N3E with GDDR7 memory interface',
    buyingWindowVerdict: 'Sweet-spot 1440p/4K raster + FSR 4 card trading nearly 10% below launch MSRP.',
  },
  'mb-msi-x870e-tomahawk': {
    exactReleaseDate: '2024-09-30',
    upcomingRefreshName: 'MSI MAG X970E Tomahawk WiFi 7 MAX',
    upcomingRefreshDate: '2027-01-15',
    upcomingArchitectureNote: 'Next-gen AM5 promontory chipset with native CUDIMM DDR5-9200+ trace routing',
    buyingWindowVerdict: 'BIOS-ready for upcoming Zen 6 processors with full PCIe 5.0 x16 + dual M.2 Gen5.',
  },
  'ram-gskill-trident-64gb-6000': {
    exactReleaseDate: '2025-04-14',
    upcomingRefreshName: 'G.SKILL Flare X5 CUDIMM DDR5-8400 CL36',
    upcomingRefreshDate: '2027-01-08',
    upcomingArchitectureNote: 'Clocked Unbuffered DIMM (CKD) driver IC for ultra-high frequency Zen 6 / Nova Lake',
    buyingWindowVerdict: 'DDR5-6000 CL28 remains the 1:1 FCLK/UCLK latency sweet spot for AM5 X3D CPUs.',
  },
  'psu-corsair-hx1200i-atx31': {
    exactReleaseDate: '2024-08-19',
    upcomingRefreshName: 'Corsair AX1300i Titanium ATX 3.2 GaN',
    upcomingRefreshDate: '2027-03-10',
    upcomingArchitectureNote: 'Gallium Nitride (GaN) bridge-less PFC stage with dual native 12V-2x6 thermal telemetry',
    buyingWindowVerdict: '10-year warranty ATX 3.1 Platinum unit; 23%+ below MSRP makes it an ideal multi-build anchor.',
  },
  'psu-corsair-rm750e-atx31': {
    exactReleaseDate: '2024-10-12',
    upcomingRefreshName: 'Corsair RM850e ATX 3.2 Gen5 Refresh',
    upcomingRefreshDate: '2027-03-15',
    upcomingArchitectureNote: 'Updated 140mm compact housing with lower fan cut-in acoustic curve',
    buyingWindowVerdict: 'Strong mid-range ATX 3.1 value for sub-350W GPUs.',
  },
  'case-fractal-north-xl': {
    exactReleaseDate: '2024-03-07',
    upcomingRefreshName: 'Fractal Design North XL Pro (Back-Connect BTF/Project Zero)',
    upcomingRefreshDate: '2027-02-22',
    upcomingArchitectureNote: 'Rear-connector motherboard cutouts + integrated PWM fan/ARGB nexus hub',
    buyingWindowVerdict: '413mm GPU clearance accommodates every current and upcoming flagship graphics card.',
  },
  'case-formd-t1-compact': {
    exactReleaseDate: '2025-02-11',
    upcomingRefreshName: 'Compact Mesh SFF v2.5 (345mm 3.5-Slot Envelope)',
    upcomingRefreshDate: '2027-04-01',
    upcomingArchitectureNote: 'Expanded adjustable spine supporting 345mm triple-fan GPUs in 11.2L volume',
    buyingWindowVerdict: 'Best paired with 2-slot reference GPUs (≤325mm) and Mini-ITX motherboards.',
  },
  'laptop-rog-zephyrus-g16-2026': {
    exactReleaseDate: '2026-02-18',
    upcomingRefreshName: 'ASUS ROG Zephyrus G16 (2027 RTX 6080 / Zen 6 Halo)',
    upcomingRefreshDate: '2027-02-25',
    upcomingArchitectureNote: 'Tandem OLED 240Hz panel + next-gen mobile Blackwell Ultra / Strix Halo APU',
    buyingWindowVerdict: 'Current 2026 flagship OLED workstation trading 12.5% under launch MSRP.',
  },
  'laptop-macbook-pro-16-m4max': {
    exactReleaseDate: '2024-11-08',
    upcomingRefreshName: 'Apple MacBook Pro 16 (M5 Max / Tandem OLED)',
    upcomingRefreshDate: '2026-12-19',
    upcomingArchitectureNote: 'TSMC N3P M5 Max 44-core GPU + Thunderbolt 5 + Tandem OLED display',
    buyingWindowVerdict: 'Next-gen refresh window is imminent; strong discounts available on M4 Max inventory.',
  },
  'phone-iphone-17-pro-max': {
    exactReleaseDate: '2025-09-19',
    upcomingRefreshName: 'Apple iPhone 18 Pro Max (A20 Pro 2nm)',
    upcomingRefreshDate: '2026-12-15',
    upcomingArchitectureNote: 'TSMC N2 WMCM wafer-level multi-chip module with variable-aperture main sensor',
    buyingWindowVerdict: 'Mature flagship cycle with verified carrier-free retail discounts.',
  },
  'phone-galaxy-s26-ultra': {
    exactReleaseDate: '2026-01-22',
    upcomingRefreshName: 'Samsung Galaxy S27 Ultra (Snapdragon 8 Elite Gen 3)',
    upcomingRefreshDate: '2027-01-24',
    upcomingArchitectureNote: '2nd-Gen Oryon V3 prime cores at 4.8 GHz + stacked silicon-carbon 5,800 mAh battery',
    buyingWindowVerdict: 'Successor announcement at Unpacked is <60 days away; S26 Ultra is at its steepest discount (-16.1%).',
  },
  'console-ps5-pro-2tb': {
    exactReleaseDate: '2024-11-07',
    upcomingRefreshName: 'PlayStation 5 Pro Slim (N3E Die Shrink) / PS6 Early DevKit',
    upcomingRefreshDate: '2027-09-15',
    upcomingArchitectureNote: 'Cooler 3nm Oberon-Plus SoC revision with PSSR 2.0 neural upscaling firmware',
    buyingWindowVerdict: 'Mid-generation console flagship with stable multi-year lifecycle ahead.',
  },
  'console-steam-deck-oled-1tb': {
    exactReleaseDate: '2023-11-16',
    upcomingRefreshName: 'Valve Steam Deck 2 (Custom RDNA 4 / Zen 5c AerithNext)',
    upcomingRefreshDate: '2027-06-10',
    upcomingArchitectureNote: 'LPDDR5X-8533 memory bandwidth + VRR 120Hz HDR OLED display',
    buyingWindowVerdict: 'Proven handheld PC standard; next-gen leap awaits generational efficiency jump.',
  },
};

function formatHumanDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  const day = Number(parts[2]) || 1;
  return `${MONTH_NAMES[mIdx]} ${day}, ${parts[0]}`;
}

function inferDefaultReleaseDate(releaseQuarter: string): string {
  const match = releaseQuarter.match(/Q([1-4])\s+(\d{4})/i);
  if (!match) return '2025-03-15';
  const q = Number(match[1]);
  const year = match[2];
  const month = q === 1 ? '02' : q === 2 ? '05' : q === 3 ? '08' : '11';
  return `${year}-${month}-15`;
}

export function getProductReleaseTelemetry(
  product: HardwareProduct,
  referenceIsoDate = '2026-12-05'
): ProductReleaseTelemetry {
  const curated = CURATED_RELEASE_CALENDAR[product.id];
  const exactReleaseDate =
    curated?.exactReleaseDate ?? inferDefaultReleaseDate(product.releaseQuarter);
  const upcomingRefreshDate = curated?.upcomingRefreshDate ?? '2027-02-15';
  const upcomingRefreshName =
    curated?.upcomingRefreshName ?? `${product.brand} Next-Gen ${product.architecture} Refresh`;
  const upcomingArchitectureNote =
    curated?.upcomingArchitectureNote ??
    `Next-generation process node shrink and higher memory bandwidth successor to ${product.name}.`;
  const buyingWindowVerdict =
    curated?.buyingWindowVerdict ??
    `Released ${product.releaseQuarter}; currently trading at competitive retail pricing.`;

  const refMs = Date.parse(referenceIsoDate);
  const relMs = Date.parse(exactReleaseDate);
  const upMs = Date.parse(upcomingRefreshDate);

  const daysSinceRelease =
    !Number.isNaN(refMs) && !Number.isNaN(relMs)
      ? Math.max(0, Math.round((refMs - relMs) / (24 * 60 * 60 * 1000)))
      : 180;

  const daysUntilUpcoming =
    !Number.isNaN(refMs) && !Number.isNaN(upMs)
      ? Math.max(1, Math.round((upMs - refMs) / (24 * 60 * 60 * 1000)))
      : 90;

  let lifecycleStatus: ReleaseLifecycleStatus = 'In-Cycle Flagship';
  if (daysUntilUpcoming <= 65) {
    lifecycleStatus = 'Upcoming Refresh Announced';
  } else if (daysSinceRelease <= 300) {
    lifecycleStatus = 'Recent Launch';
  } else if (daysSinceRelease >= 540) {
    lifecycleStatus = 'Mature Value Window';
  }

  return {
    productId: product.id,
    exactReleaseDate,
    formattedReleaseDate: formatHumanDate(exactReleaseDate),
    releaseQuarter: product.releaseQuarter,
    lifecycleStatus,
    daysSinceRelease,
    upcomingRefreshName,
    upcomingRefreshDate,
    formattedUpcomingDate: formatHumanDate(upcomingRefreshDate),
    daysUntilUpcoming,
    upcomingArchitectureNote,
    buyingWindowVerdict,
  };
}

export function getUpcomingHardwareRoadmap(
  catalogue: HardwareProduct[],
  referenceIsoDate = '2026-12-05'
): Array<{
  product: HardwareProduct;
  telemetry: ProductReleaseTelemetry;
}> {
  return catalogue
    .map((product) => ({
      product,
      telemetry: getProductReleaseTelemetry(product, referenceIsoDate),
    }))
    .sort((a, b) => a.telemetry.daysUntilUpcoming - b.telemetry.daysUntilUpcoming);
}

export type CatalogueViewMode =
  | 'balanced'
  | 'data_dense'
  | 'calm_summary'
  | 'doom_scroll';

export interface QuickDigestCardModel {
  productId: string;
  headlineTag: string;
  oneLineSummary: string;
  priceVerdictChip: string;
  priceVerdictTone: 'emerald' | 'blue' | 'amber';
  volatilityPulseText: string;
  releaseBadgeText: string;
  upcomingRadarText: string;
  quickFacts: string[];
}

export function buildQuickDigestCard(
  product: HardwareProduct,
  bestPriceCents: bigint,
  region: RegionCode = 'US',
  referenceIsoDate = '2026-12-05'
): QuickDigestCardModel {
  const release = getProductReleaseTelemetry(product, referenceIsoDate);
  const volatility = buildSixMonthPriceVolatilityReport(
    product.priceHistory,
    product.msrpCents,
    region
  );

  const msrpDeltaPct =
    product.msrpCents > 0n
      ? Math.round(
          ((Number(bestPriceCents - product.msrpCents)) / Number(product.msrpCents)) * 1000
        ) / 10
      : 0;

  let priceVerdictChip = 'At Launch MSRP';
  let priceVerdictTone: QuickDigestCardModel['priceVerdictTone'] = 'blue';
  if (msrpDeltaPct <= -10) {
    priceVerdictChip = `Steep Deal (${Math.abs(msrpDeltaPct)}% Below MSRP)`;
    priceVerdictTone = 'emerald';
  } else if (msrpDeltaPct < 0) {
    priceVerdictChip = `${Math.abs(msrpDeltaPct)}% Below MSRP`;
    priceVerdictTone = 'emerald';
  } else if (msrpDeltaPct > 0) {
    priceVerdictChip = `+${msrpDeltaPct}% Above MSRP`;
    priceVerdictTone = 'amber';
  }

  const catLabel = product.componentType
    ? product.componentType.toUpperCase()
    : product.category.toUpperCase();

  return {
    productId: product.id,
    headlineTag: `${product.brand} · ${catLabel} · ${product.processNode}`,
    oneLineSummary: `${product.tagline} ${release.buyingWindowVerdict}`,
    priceVerdictChip,
    priceVerdictTone,
    volatilityPulseText: `6M Volatility ${volatility.volatilityIndex}/100 (${volatility.regime}) · ${
      volatility.netSixMonthChangePct <= 0
        ? `${volatility.netSixMonthChangePct}%`
        : `+${volatility.netSixMonthChangePct}%`
    } over 6M`,
    releaseBadgeText: `Released ${release.formattedReleaseDate} (${release.releaseQuarter})`,
    upcomingRadarText: `Next: ${release.upcomingRefreshName} (${release.formattedUpcomingDate} · in ${release.daysUntilUpcoming}d)`,
    quickFacts: product.keyHighlights.slice(0, 3),
  };
}

