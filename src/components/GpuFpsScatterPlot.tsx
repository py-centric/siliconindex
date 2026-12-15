import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { BenchmarkEntry, HardwareProduct } from '../types/hardware';
import {
  buildGpuScatterDataset,
  GPU_RESOLUTION_TIERS,
  GpuResolutionTier,
  GpuScatterPoint,
  ORDERED_RESOLUTIONS,
  summarizeGpuEfficiencyLeader,
} from '../utils/gpuBenchmarks';
import {
  Activity,
  ArrowUpRight,
  Cpu,
  Flame,
  Gauge,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';

interface GpuFpsScatterPlotProps {
  benchmarks: BenchmarkEntry[];
  products: HardwareProduct[];
  onSelectProduct: (id: string) => void;
}

type XAxisMode = 'resolution' | 'power';

const GPU_PALETTE: Record<string, { stroke: string; fill: string; glow: string; badgeBg: string }> = {
  'gpu-rtx-5090-fe': {
    stroke: '#38bdf8',
    fill: '#0284c7',
    glow: 'rgba(56, 189, 248, 0.35)',
    badgeBg: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  'gpu-rtx-5080-tuf': {
    stroke: '#34d399',
    fill: '#059669',
    glow: 'rgba(52, 211, 153, 0.35)',
    badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  'gpu-rx-9070-xt': {
    stroke: '#fb923c',
    fill: '#ea580c',
    glow: 'rgba(251, 146, 60, 0.35)',
    badgeBg: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  'laptop-rog-zephyrus-g16-2026': {
    stroke: '#c084fc',
    fill: '#9333ea',
    glow: 'rgba(192, 132, 252, 0.35)',
    badgeBg: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
};

const FALLBACK_COLOR = {
  stroke: '#fbbf24',
  fill: '#d97706',
  glow: 'rgba(251, 191, 36, 0.35)',
  badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

function getProductColor(productId: string) {
  return GPU_PALETTE[productId] || FALLBACK_COLOR;
}

export const GpuFpsScatterPlot: React.FC<GpuFpsScatterPlotProps> = ({
  benchmarks,
  products,
  onSelectProduct,
}) => {
  const [xAxisMode, setXAxisMode] = useState<XAxisMode>('resolution');
  const [resolutionFilter, setResolutionFilter] = useState<'all' | GpuResolutionTier>('all');
  const [brandFilter, setBrandFilter] = useState<'all' | 'NVIDIA' | 'AMD'>('all');
  const [showScalingCurves, setShowScalingCurves] = useState<boolean>(true);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [hoveredPointId, setHoveredPointId] = useState<string | null>(null);

  const allPoints = useMemo(
    () => buildGpuScatterDataset(benchmarks, products),
    [benchmarks, products]
  );

  const filteredPoints = useMemo(
    () =>
      buildGpuScatterDataset(benchmarks, products, {
        resolution: resolutionFilter,
        brand: brandFilter,
      }),
    [benchmarks, products, resolutionFilter, brandFilter]
  );

  const efficiencySummary = useMemo(
    () => summarizeGpuEfficiencyLeader(filteredPoints.length > 0 ? filteredPoints : allPoints),
    [filteredPoints, allPoints]
  );

  // Active point for inspector panel
  const activePoint: GpuScatterPoint | null = useMemo(() => {
    const targetId = hoveredPointId || selectedPointId;
    if (targetId) {
      const found = filteredPoints.find((p) => p.id === targetId) || allPoints.find((p) => p.id === targetId);
      if (found) return found;
    }
    return filteredPoints.find((p) => p.resolution === '4K') || filteredPoints[0] || allPoints[0] || null;
  }, [hoveredPointId, selectedPointId, filteredPoints, allPoints]);

  // SVG Layout dimensions
  const width = 820;
  const height = 410;
  const margin = { top: 32, right: 38, bottom: 58, left: 66 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  // Compute D3 scales
  const { xScaleResolution, xScalePower, yScaleFps, rScaleEfficiency, yTicks, powerTicks } =
    useMemo(() => {
      const resScale = d3
        .scalePoint<GpuResolutionTier>()
        .domain(ORDERED_RESOLUTIONS)
        .range([55, innerWidth - 55]);

      const maxPower = d3.max(allPoints, (d) => d.powerDrawW) || 600;
      const minPower = d3.min(allPoints, (d) => d.powerDrawW) || 100;
      const pwrScale = d3
        .scaleLinear()
        .domain([Math.max(50, minPower - 40), maxPower + 45])
        .range([20, innerWidth - 20])
        .nice();

      const maxFps = d3.max(allPoints, (d) => d.fps) || 340;
      const fpsScale = d3
        .scaleLinear()
        .domain([0, Math.ceil((maxFps + 30) / 50) * 50])
        .range([innerHeight, 0])
        .nice();

      const minEff = d3.min(allPoints, (d) => d.fpsPerWatt) || 0.2;
      const maxEff = d3.max(allPoints, (d) => d.fpsPerWatt) || 1.2;
      const radiusScale = d3.scaleSqrt().domain([minEff, maxEff]).range([7, 15]);

      return {
        xScaleResolution: resScale,
        xScalePower: pwrScale,
        yScaleFps: fpsScale,
        rScaleEfficiency: radiusScale,
        yTicks: fpsScale.ticks(6),
        powerTicks: pwrScale.ticks(6),
      };
    }, [allPoints, innerWidth, innerHeight]);

  // Subtle horizontal deterministic offset in Resolution mode so co-located points remain distinct & clickable
  const productOrder = useMemo(() => {
    const ids = Array.from(new Set(allPoints.map((p) => p.productId)));
    return ids;
  }, [allPoints]);

  const getPointX = (pt: GpuScatterPoint): number => {
    if (xAxisMode === 'power') {
      return xScalePower(pt.powerDrawW);
    }
    const base = xScaleResolution(pt.resolution) ?? innerWidth / 2;
    const idx = productOrder.indexOf(pt.productId);
    const centeredOffset = (idx - (productOrder.length - 1) / 2) * 14;
    return base + centeredOffset;
  };

  const getPointY = (pt: GpuScatterPoint): number => yScaleFps(pt.fps);

  // Group points by productId for D3 resolution scaling curves
  const productSeries = useMemo(() => {
    const grouped = d3.group(filteredPoints, (d) => d.productId);
    const lineGen = d3
      .line<GpuScatterPoint>()
      .x((d) => getPointX(d))
      .y((d) => getPointY(d))
      .curve(d3.curveMonotoneX);

    const series: Array<{
      productId: string;
      shortName: string;
      brand: string;
      pathD: string | null;
      points: GpuScatterPoint[];
    }> = [];

    grouped.forEach((pts, productId) => {
      const sorted = [...pts].sort(
        (a, b) =>
          ORDERED_RESOLUTIONS.indexOf(a.resolution) - ORDERED_RESOLUTIONS.indexOf(b.resolution)
      );
      series.push({
        productId,
        shortName: sorted[0]?.shortName || productId,
        brand: sorted[0]?.brand || 'GPU',
        pathD: sorted.length >= 2 ? lineGen(sorted) : null,
        points: sorted,
      });
    });

    return series;
  }, [filteredPoints, xAxisMode, xScaleResolution, xScalePower, yScaleFps, productOrder]);

  return (
    <div
      data-testid="gpu-fps-scatter-plot"
      className="mb-8 rounded-2xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-xl p-6 shadow-2xl"
    >
      {/* Top Header & Mode Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-400 mb-1">
            <Activity className="w-3.5 h-3.5" />
            D3 Performance Efficiency Telemetry • Multi-Resolution GPU Scaling
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            GPU Frame Rate vs. Resolution &amp; Wattage Scatter Matrix
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Compare raster/DLSS frame pacing across 1080p FHD, 1440p QHD, and 4K UHD. Node radius encodes{' '}
            <span className="text-slate-200 font-medium">FPS per Watt</span> efficiency.
          </p>
        </div>

        {/* Control Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* X-Axis Mode Switcher */}
          <div className="inline-flex rounded-xl bg-slate-950/90 p-1 border border-slate-800">
            <button
              type="button"
              data-testid="scatter-x-resolution"
              onClick={() => setXAxisMode('resolution')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                xAxisMode === 'resolution'
                  ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              FPS vs. Resolution
            </button>
            <button
              type="button"
              data-testid="scatter-x-power"
              onClick={() => setXAxisMode('power')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                xAxisMode === 'power'
                  ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              FPS vs. Power (W)
            </button>
          </div>

          {/* Resolution Filter */}
          <div className="inline-flex rounded-xl bg-slate-950/90 p-1 border border-slate-800">
            {(['all', '1080p', '1440p', '4K'] as const).map((res) => (
              <button
                key={res}
                type="button"
                data-testid={`scatter-filter-res-${res}`}
                onClick={() => setResolutionFilter(res)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-all ${
                  resolutionFilter === res
                    ? 'bg-slate-800 text-sky-400 font-semibold border border-sky-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {res === 'all' ? 'All Tiers' : res}
              </button>
            ))}
          </div>

          {/* Brand Filter */}
          <div className="inline-flex rounded-xl bg-slate-950/90 p-1 border border-slate-800">
            {(['all', 'NVIDIA', 'AMD'] as const).map((brand) => (
              <button
                key={brand}
                type="button"
                data-testid={`scatter-filter-brand-${brand.toLowerCase()}`}
                onClick={() => setBrandFilter(brand)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  brandFilter === brand
                    ? 'bg-slate-800 text-emerald-400 font-semibold border border-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {brand === 'all' ? 'All Vendors' : brand}
              </button>
            ))}
          </div>

          {/* Scaling Curves Toggle */}
          <button
            type="button"
            data-testid="scatter-toggle-curves"
            onClick={() => setShowScalingCurves((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
              showScalingCurves
                ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {showScalingCurves ? 'Curves: ON' : 'Curves: OFF'}
          </button>
        </div>
      </div>

      {/* KPI Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-5">
        <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              4K UHD Apex Throughput
            </div>
            <div className="text-base font-bold text-white mt-0.5">
              {efficiencySummary.top4kFpsLeader?.shortName || 'N/A'}
            </div>
            <div className="text-xs text-sky-400 font-mono tabular-nums mt-0.5">
              {efficiencySummary.top4kFpsLeader
                ? `${efficiencySummary.top4kFpsLeader.fps} FPS @ ${efficiencySummary.top4kFpsLeader.resolution} (${efficiencySummary.top4kFpsLeader.powerDrawW}W)`
                : '-'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
            <Gauge className="w-4 h-4" />
          </div>
        </div>

        <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Peak FPS / Watt Efficiency Leader
            </div>
            <div className="text-base font-bold text-white mt-0.5">
              {efficiencySummary.topEfficiencyLeader?.shortName || 'N/A'}
            </div>
            <div className="text-xs text-emerald-400 font-mono tabular-nums mt-0.5">
              {efficiencySummary.topEfficiencyLeader
                ? `${efficiencySummary.topEfficiencyLeader.fpsPerWatt} FPS/W @ ${efficiencySummary.topEfficiencyLeader.resolution}`
                : '-'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Zap className="w-4 h-4" />
          </div>
        </div>

        <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Best Price-Performance Value
            </div>
            <div className="text-base font-bold text-white mt-0.5">
              {efficiencySummary.topValueLeader?.shortName || 'N/A'}
            </div>
            <div className="text-xs text-amber-400 font-mono tabular-nums mt-0.5">
              {efficiencySummary.topValueLeader
                ? `${efficiencySummary.topValueLeader.fpsPer100Usd} FPS / $100 (${efficiencySummary.topValueLeader.resolution})`
                : '-'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Sparkles className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Main Chart + Active Point Telemetry Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* D3 SVG Scatter Plot Canvas */}
        <div className="lg:col-span-8 rounded-xl bg-slate-950/90 border border-slate-800/90 p-3 overflow-hidden">
          <svg
            data-testid="d3-gpu-scatter-svg"
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label="D3 scatter plot comparing GPU FPS across 1080p, 1440p, and 4K resolutions"
          >
            <defs>
              <linearGradient id="scatterGridBg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            <g transform={`translate(${margin.left}, ${margin.top})`}>
              {/* Plot background fill */}
              <rect
                x={0}
                y={0}
                width={innerWidth}
                height={innerHeight}
                fill="url(#scatterGridBg)"
                rx={8}
              />

              {/* Horizontal FPS Gridlines & Y-Axis Labels */}
              {yTicks.map((tickVal) => {
                const y = yScaleFps(tickVal);
                return (
                  <g key={`y-tick-${tickVal}`} transform={`translate(0, ${y})`}>
                    <line
                      x1={0}
                      x2={innerWidth}
                      y1={0}
                      y2={0}
                      stroke="#1e293b"
                      strokeDasharray={tickVal === 0 ? undefined : '4 4'}
                      strokeWidth={tickVal === 0 ? 1.5 : 1}
                    />
                    <text
                      x={-12}
                      y={4}
                      textAnchor="end"
                      className="fill-slate-400 font-mono text-[11px]"
                    >
                      {tickVal} FPS
                    </text>
                  </g>
                );
              })}

              {/* 60 FPS & 120 FPS Reference Target Bands */}
              {[60, 120].map((targetFps) => {
                const y = yScaleFps(targetFps);
                if (y < 0 || y > innerHeight) return null;
                return (
                  <g key={`target-fps-${targetFps}`} transform={`translate(0, ${y})`}>
                    <line
                      x1={0}
                      x2={innerWidth}
                      y1={0}
                      y2={0}
                      stroke={targetFps === 120 ? '#38bdf8' : '#10b981'}
                      strokeOpacity={0.35}
                      strokeDasharray="2 5"
                      strokeWidth={1}
                    />
                    <text
                      x={innerWidth - 6}
                      y={-5}
                      textAnchor="end"
                      className="fill-slate-500 font-mono text-[9px] uppercase tracking-wider"
                    >
                      {targetFps} Hz Target
                    </text>
                  </g>
                );
              })}

              {/* Vertical X-Axis Guides & Labels */}
              {xAxisMode === 'resolution'
                ? ORDERED_RESOLUTIONS.map((tier) => {
                    const x = xScaleResolution(tier) ?? 0;
                    const meta = GPU_RESOLUTION_TIERS[tier];
                    return (
                      <g key={`x-res-${tier}`} transform={`translate(${x}, 0)`}>
                        <line
                          x1={0}
                          x2={0}
                          y1={0}
                          y2={innerHeight}
                          stroke="#1e293b"
                          strokeDasharray="3 5"
                        />
                        <text
                          x={0}
                          y={innerHeight + 22}
                          textAnchor="middle"
                          className="fill-slate-200 font-mono text-[12px] font-semibold"
                        >
                          {meta.shortLabel}
                        </text>
                        <text
                          x={0}
                          y={innerHeight + 38}
                          textAnchor="middle"
                          className="fill-slate-500 font-mono text-[10px]"
                        >
                          {meta.dimensions} ({meta.megapixels} MP)
                        </text>
                      </g>
                    );
                  })
                : powerTicks.map((wattTick) => {
                    const x = xScalePower(wattTick);
                    return (
                      <g key={`x-pwr-${wattTick}`} transform={`translate(${x}, 0)`}>
                        <line
                          x1={0}
                          x2={0}
                          y1={0}
                          y2={innerHeight}
                          stroke="#1e293b"
                          strokeDasharray="3 5"
                        />
                        <text
                          x={0}
                          y={innerHeight + 24}
                          textAnchor="middle"
                          className="fill-slate-300 font-mono text-[11px]"
                        >
                          {wattTick}W
                        </text>
                      </g>
                    );
                  })}

              {/* X-Axis Caption */}
              {xAxisMode === 'power' && (
                <text
                  x={innerWidth / 2}
                  y={innerHeight + 44}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[11px] uppercase tracking-wider"
                >
                  Sustained Board Power Draw (Watts)
                </text>
              )}

              {/* D3 Resolution Scaling Curves */}
              {showScalingCurves &&
                productSeries.map((series) => {
                  if (!series.pathD) return null;
                  const palette = getProductColor(series.productId);
                  const isHighlighted =
                    activePoint?.productId === series.productId;
                  return (
                    <path
                      key={`curve-${series.productId}`}
                      d={series.pathD}
                      fill="none"
                      stroke={palette.stroke}
                      strokeWidth={isHighlighted ? 2.75 : 1.75}
                      strokeOpacity={isHighlighted ? 0.95 : 0.45}
                      strokeDasharray={xAxisMode === 'power' ? '4 3' : undefined}
                      className="transition-all duration-200"
                    />
                  );
                })}

              {/* Plotted GPU Scatter Nodes */}
              {filteredPoints.map((pt) => {
                const cx = getPointX(pt);
                const cy = getPointY(pt);
                const r = rScaleEfficiency(pt.fpsPerWatt);
                const palette = getProductColor(pt.productId);
                const isSelected = activePoint?.id === pt.id;

                return (
                  <g
                    key={pt.id}
                    data-testid={`scatter-point-${pt.id}`}
                    transform={`translate(${cx}, ${cy})`}
                    onClick={() => setSelectedPointId(pt.id)}
                    onMouseEnter={() => setHoveredPointId(pt.id)}
                    onMouseLeave={() => setHoveredPointId(null)}
                    className="cursor-pointer group"
                  >
                    {/* Outer halo when active */}
                    {isSelected && (
                      <circle
                        r={r + 6}
                        fill="none"
                        stroke={palette.stroke}
                        strokeWidth={2}
                        strokeOpacity={0.75}
                      />
                    )}

                    {/* Main D3 Scatter Bubble */}
                    <circle
                      r={r}
                      fill={palette.fill}
                      fillOpacity={isSelected ? 0.95 : 0.78}
                      stroke={palette.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.75}
                    />

                    {/* Direct FPS label beside node */}
                    <text
                      x={0}
                      y={-r - 6}
                      textAnchor="middle"
                      className={`font-mono text-[10px] transition-opacity ${
                        isSelected
                          ? 'fill-white font-bold opacity-100'
                          : 'fill-slate-300 opacity-85 group-hover:opacity-100'
                      }`}
                    >
                      {pt.fps} fps
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* GPU Series Legend Footer */}
          <div className="mt-2 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 px-2">
            <div className="flex flex-wrap items-center gap-3">
              {productSeries.map((series) => {
                const palette = getProductColor(series.productId);
                const isFocused = activePoint?.productId === series.productId;
                return (
                  <button
                    key={`legend-${series.productId}`}
                    type="button"
                    onClick={() => {
                      const pt4k =
                        series.points.find((p) => p.resolution === '4K') || series.points[0];
                      if (pt4k) setSelectedPointId(pt4k.id);
                    }}
                    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs border transition-all ${
                      isFocused
                        ? 'bg-slate-800/90 text-white border-slate-600'
                        : 'bg-slate-900/50 text-slate-300 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: palette.stroke }}
                    />
                    <span className="font-medium">{series.shortName}</span>
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Bubble size = FPS/Watt Efficiency
            </span>
          </div>
        </div>

        {/* Active Scatter Node Inspector Panel */}
        <div
          data-testid="scatter-point-inspector"
          className="lg:col-span-4 rounded-xl bg-slate-950/90 border border-slate-800/90 p-5 flex flex-col justify-between"
        >
          {activePoint ? (
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono border ${
                    getProductColor(activePoint.productId).badgeBg
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  {activePoint.brand} • {activePoint.resolutionLabel}
                </span>
                <span className="text-xs font-mono text-slate-400">
                  {activePoint.resolutionPixelsMp} MP
                </span>
              </div>

              <h3 className="text-lg font-bold text-white leading-snug">
                {activePoint.productName}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {activePoint.architecture} • {activePoint.formFactorLabel}
              </p>

              {/* Primary FPS + 1% Low Readout */}
              <div className="mt-4 p-4 rounded-xl bg-slate-900/90 border border-slate-800/90 grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    Avg Frame Rate
                  </div>
                  <div
                    data-testid="inspector-fps-value"
                    className="text-2xl font-extrabold font-mono tabular-nums text-sky-400 mt-0.5"
                  >
                    {activePoint.fps} <span className="text-xs font-normal text-slate-400">FPS</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    1% Low Pacing
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-200 mt-0.5">
                    {activePoint.onePercentLowFps}{' '}
                    <span className="text-xs font-normal text-slate-400">FPS</span>
                  </div>
                </div>
              </div>

              {/* Efficiency Metrics Table */}
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    Efficiency (FPS / Watt)
                  </span>
                  <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                    {activePoint.fpsPerWatt} FPS/W
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-sky-400" />
                    Board Power Draw
                  </span>
                  <span className="font-mono font-semibold text-slate-200 tabular-nums">
                    {activePoint.powerDrawW} W
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    Peak Junction Temp
                  </span>
                  <span className="font-mono font-semibold text-slate-200 tabular-nums">
                    {activePoint.peakTempC}°C
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-800/70">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-purple-400" />
                    VRAM Buffer &amp; Price
                  </span>
                  <span className="font-mono font-semibold text-slate-200 tabular-nums">
                    {activePoint.vramGb} GB • ${activePoint.priceUsd.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Value Index (FPS / $100)
                  </span>
                  <span className="font-mono font-semibold text-amber-400 tabular-nums">
                    {activePoint.fpsPer100Usd} FPS/$100
                  </span>
                </div>
              </div>

              {/* Resolution Switcher Pills for Selected GPU */}
              <div className="mt-4 pt-3 border-t border-slate-800/80">
                <div className="text-[11px] font-mono uppercase text-slate-400 mb-2">
                  Inspect Resolution Scaling for {activePoint.shortName}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {ORDERED_RESOLUTIONS.map((tier) => {
                    const sibling = allPoints.find(
                      (p) => p.productId === activePoint.productId && p.resolution === tier
                    );
                    if (!sibling) return null;
                    const isCurrent = sibling.id === activePoint.id;
                    return (
                      <button
                        key={sibling.id}
                        type="button"
                        onClick={() => setSelectedPointId(sibling.id)}
                        className={`p-2 rounded-lg border text-center transition-all ${
                          isCurrent
                            ? 'bg-sky-500/15 border-sky-500/40 text-white'
                            : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <div className="text-[10px] font-mono uppercase">{tier}</div>
                        <div className="text-xs font-bold font-mono tabular-nums text-sky-400">
                          {sibling.fps} FPS
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {activePoint && (
            <button
              type="button"
              data-testid="scatter-inspect-product-btn"
              onClick={() => onSelectProduct(activePoint.productId)}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 text-xs font-semibold transition-all"
            >
              Inspect {activePoint.shortName} Full Datasheet
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
