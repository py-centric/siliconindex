import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Flame,
  Gauge,
  Ruler,
  ShieldCheck,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import type { HardwareProduct, PcBuildSelection } from '../types/hardware';
import {
  calculateBuildHealth,
  type BuildHealthPillarMetric,
  type HealthPillarId,
  type HealthPillarStatus,
  type OverallBuildHealthGrade,
} from '../utils/buildHealth';
import type { OverclockPowerDeltas } from '../utils/compatibility';

interface BuilderHealthGaugeCardProps {
  activeBuild: PcBuildSelection;
  products: HardwareProduct[];
  frontRadiatorInstalled: boolean;
  overclockDeltas?: OverclockPowerDeltas;
  onToggleFrontRadiator?: (installed: boolean) => void;
}

function getGradePalette(grade: OverallBuildHealthGrade): {
  stroke: string;
  glow: string;
  badge: string;
  text: string;
  ringBg: string;
} {
  switch (grade) {
    case 'Peak Health':
      return {
        stroke: '#10b981', // emerald-500
        glow: 'rgba(16, 185, 129, 0.25)',
        badge:
          'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300',
        text: 'text-emerald-600 dark:text-emerald-400',
        ringBg: 'from-emerald-500/10 via-teal-500/5 to-transparent',
      };
    case 'Healthy':
      return {
        stroke: '#3b82f6', // blue-500
        glow: 'rgba(59, 130, 246, 0.25)',
        badge:
          'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-300',
        text: 'text-blue-600 dark:text-blue-400',
        ringBg: 'from-blue-500/10 via-indigo-500/5 to-transparent',
      };
    case 'Needs Attention':
      return {
        stroke: '#f59e0b', // amber-500
        glow: 'rgba(245, 158, 11, 0.25)',
        badge:
          'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300',
        text: 'text-amber-600 dark:text-amber-400',
        ringBg: 'from-amber-500/10 via-orange-500/5 to-transparent',
      };
    case 'Critical Conflict':
      return {
        stroke: '#f43f5e', // rose-500
        glow: 'rgba(244, 63, 94, 0.28)',
        badge:
          'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300',
        text: 'text-rose-600 dark:text-rose-400',
        ringBg: 'from-rose-500/12 via-red-500/5 to-transparent',
      };
    default:
      return {
        stroke: '#64748b', // slate-500
        glow: 'rgba(100, 116, 139, 0.18)',
        badge:
          'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        text: 'text-slate-600 dark:text-slate-400',
        ringBg: 'from-slate-500/10 to-transparent',
      };
  }
}

function getPillarPalette(
  id: HealthPillarId,
  status: HealthPillarStatus
): {
  stroke: string;
  barClass: string;
  badgeClass: string;
  textClass: string;
} {
  if (status === 'Critical') {
    return {
      stroke: '#f43f5e',
      barClass: 'bg-rose-500 dark:bg-rose-400',
      badgeClass:
        'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      textClass: 'text-rose-600 dark:text-rose-400',
    };
  }
  if (status === 'Caution') {
    return {
      stroke: '#f59e0b',
      barClass: 'bg-amber-500 dark:bg-amber-400',
      badgeClass:
        'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
      textClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (status === 'Incomplete') {
    return {
      stroke: '#94a3b8',
      barClass: 'bg-slate-400 dark:bg-slate-600',
      badgeClass:
        'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
      textClass: 'text-slate-500 dark:text-slate-400',
    };
  }

  switch (id) {
    case 'compatibility':
      return {
        stroke: '#10b981', // emerald
        barClass: 'bg-emerald-500 dark:bg-emerald-400',
        badgeClass:
          'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        textClass: 'text-emerald-600 dark:text-emerald-400',
      };
    case 'thermalClearance':
      return {
        stroke: '#0ea5e9', // sky
        barClass: 'bg-sky-500 dark:bg-sky-400',
        badgeClass:
          'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
        textClass: 'text-sky-600 dark:text-sky-400',
      };
    case 'powerEfficiency':
      return {
        stroke: '#6366f1', // indigo
        barClass: 'bg-indigo-500 dark:bg-indigo-400',
        badgeClass:
          'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
        textClass: 'text-indigo-600 dark:text-indigo-400',
      };
  }
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    start.x.toFixed(2),
    start.y.toFixed(2),
    'A',
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x.toFixed(2),
    end.y.toFixed(2),
  ].join(' ');
}

export function BuilderHealthGaugeCard({
  activeBuild,
  products,
  frontRadiatorInstalled,
  overclockDeltas,
  onToggleFrontRadiator,
}: BuilderHealthGaugeCardProps) {
  const [focusedPillar, setFocusedPillar] = useState<HealthPillarId | 'all'>('all');

  const health = useMemo(
    () =>
      calculateBuildHealth(activeBuild, products, {
        frontRadiatorInstalled,
        overclockDeltas,
      }),
    [activeBuild, products, frontRadiatorInstalled, overclockDeltas]
  );

  const gradePalette = getGradePalette(health.grade);
  const pillarList: BuildHealthPillarMetric[] = [
    health.pillars.compatibility,
    health.pillars.thermalClearance,
    health.pillars.powerEfficiency,
  ];

  const activeSinglePillar =
    focusedPillar === 'all'
      ? null
      : health.pillars[focusedPillar];

  const gaugeDisplayScore = activeSinglePillar
    ? activeSinglePillar.score
    : health.overallScore;
  const gaugeDisplayLabel = activeSinglePillar
    ? activeSinglePillar.shortLabel
    : 'Build Health';
  const gaugeDisplayStatus = activeSinglePillar
    ? activeSinglePillar.status
    : health.grade;

  // Radial gauge geometry: 240-degree sweep from -120 deg to +120 deg
  const cx = 130;
  const cy = 132;
  const startAngle = -120;
  const endAngle = 120;
  const sweep = endAngle - startAngle; // 240 deg

  const outerRadius = 104;
  const compatRadius = 86;
  const thermalRadius = 72;
  const powerRadius = 58;

  const overallEndAngle =
    startAngle + (Math.max(2, gaugeDisplayScore) / 100) * sweep;
  const compatEndAngle =
    startAngle + (Math.max(2, health.pillars.compatibility.score) / 100) * sweep;
  const thermalEndAngle =
    startAngle + (Math.max(2, health.pillars.thermalClearance.score) / 100) * sweep;
  const powerEndAngle =
    startAngle + (Math.max(2, health.pillars.powerEfficiency.score) / 100) * sweep;

  const needleAngle = startAngle + (gaugeDisplayScore / 100) * sweep;
  const needleTip = polarToCartesian(cx, cy, outerRadius - 4, needleAngle);

  const compatPalette = getPillarPalette(
    'compatibility',
    health.pillars.compatibility.status
  );
  const thermalPalette = getPillarPalette(
    'thermalClearance',
    health.pillars.thermalClearance.status
  );
  const powerPalette = getPillarPalette(
    'powerEfficiency',
    health.pillars.powerEfficiency.status
  );

  return (
    <section
      data-testid="builder-health-indicator"
      aria-label="Build Health Indicator and Visual Gauge"
      className="glass-surface relative overflow-hidden rounded-[28px] p-6 sm:p-7"
    >
      {/* Subtle Ambient Status Gradient */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-gradient-to-br ${gradePalette.ringBg} blur-2xl`}
      />

      {/* Header Row */}
      <div className="relative flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-center dark:border-slate-800/80">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Activity className="h-3.5 w-3.5" />
              Real-Time Rig Telemetry · Build Health Index
            </span>
            <span
              data-testid="build-health-grade-badge"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${gradePalette.badge}`}
            >
              {health.grade === 'Peak Health' && <Sparkles className="h-3 w-3" />}
              {health.grade === 'Healthy' && <CheckCircle2 className="h-3 w-3" />}
              {health.grade === 'Needs Attention' && <AlertTriangle className="h-3 w-3" />}
              {health.grade === 'Critical Conflict' && <XCircle className="h-3 w-3" />}
              {health.grade}
            </span>
          </div>
          <h2 className="mt-1.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-slate-50">
            {health.headline}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {health.subheadline}
          </p>
        </div>

        {/* Pillar Filter & Front Radiator Simulation Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Inspect Build Health Pillar"
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/90 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900/80"
          >
            <button
              type="button"
              data-testid="health-pillar-tab-all"
              aria-pressed={focusedPillar === 'all'}
              onClick={() => setFocusedPillar('all')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                focusedPillar === 'all'
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Composite ({health.overallScore})
            </button>
            {pillarList.map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`health-pillar-tab-${p.id}`}
                aria-pressed={focusedPillar === p.id}
                onClick={() => setFocusedPillar(p.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  focusedPillar === p.id
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {p.shortLabel} ({p.score})
              </button>
            ))}
          </div>

          {onToggleFrontRadiator && (
            <button
              type="button"
              data-testid="health-toggle-radiator-btn"
              aria-pressed={frontRadiatorInstalled}
              onClick={() => onToggleFrontRadiator(!frontRadiatorInstalled)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                frontRadiatorInstalled
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-300'
                  : 'border-slate-200/90 bg-white/80 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Flame className="h-3.5 w-3.5 text-sky-500" />
              {frontRadiatorInstalled ? 'Front 360mm AIO: Active' : 'Simulate Front 360mm AIO'}
            </button>
          )}
        </div>
      </div>

      {/* Main Content Grid: Left Multi-Ring Visual Gauge + Right 3-Pillar Cards */}
      <div className="relative mt-6 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        {/* Visual Multi-Arc Gauge Column */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white/60 p-5 lg:col-span-5 dark:border-slate-800/80 dark:bg-slate-950/50">
          <div className="relative flex flex-col items-center">
            <svg
              data-testid="build-health-visual-gauge"
              role="img"
              aria-label={`Build Health visual gauge showing ${gaugeDisplayLabel} score of ${gaugeDisplayScore} out of 100 (${gaugeDisplayStatus})`}
              viewBox="0 0 260 215"
              className="h-52 w-64 select-none overflow-visible"
            >
              <defs>
                <filter id="healthGaugeGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow
                    dx="0"
                    dy="2"
                    stdDeviation="4"
                    floodColor={gradePalette.stroke}
                    floodOpacity="0.35"
                  />
                </filter>
              </defs>

              {/* Outer Track Background (-120 to +120 deg) */}
              <path
                d={describeArc(cx, cy, outerRadius, startAngle, endAngle)}
                fill="none"
                stroke="currentColor"
                strokeWidth="12"
                strokeLinecap="round"
                className="text-slate-200/90 dark:text-slate-800"
              />

              {/* Outer Active Score Arc */}
              <path
                data-testid="gauge-outer-arc"
                d={describeArc(cx, cy, outerRadius, startAngle, overallEndAngle)}
                fill="none"
                stroke={
                  activeSinglePillar
                    ? getPillarPalette(activeSinglePillar.id, activeSinglePillar.status).stroke
                    : gradePalette.stroke
                }
                strokeWidth="12"
                strokeLinecap="round"
                filter="url(#healthGaugeGlow)"
                className="transition-all duration-500"
              />

              {/* Concentric Inner Ring 1: Compatibility */}
              <path
                d={describeArc(cx, cy, compatRadius, startAngle, endAngle)}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                className="text-slate-200/70 dark:text-slate-800/80"
              />
              <path
                data-testid="gauge-pillar-arc-compatibility"
                d={describeArc(cx, cy, compatRadius, startAngle, compatEndAngle)}
                fill="none"
                stroke={compatPalette.stroke}
                strokeWidth={focusedPillar === 'compatibility' ? '8' : '6'}
                strokeLinecap="round"
                opacity={
                  focusedPillar === 'all' || focusedPillar === 'compatibility' ? 1 : 0.3
                }
                className="transition-all duration-500"
              />

              {/* Concentric Inner Ring 2: Thermal Clearance */}
              <path
                d={describeArc(cx, cy, thermalRadius, startAngle, endAngle)}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                className="text-slate-200/70 dark:text-slate-800/80"
              />
              <path
                data-testid="gauge-pillar-arc-thermalClearance"
                d={describeArc(cx, cy, thermalRadius, startAngle, thermalEndAngle)}
                fill="none"
                stroke={thermalPalette.stroke}
                strokeWidth={focusedPillar === 'thermalClearance' ? '8' : '6'}
                strokeLinecap="round"
                opacity={
                  focusedPillar === 'all' || focusedPillar === 'thermalClearance' ? 1 : 0.3
                }
                className="transition-all duration-500"
              />

              {/* Concentric Inner Ring 3: Power Efficiency */}
              <path
                d={describeArc(cx, cy, powerRadius, startAngle, endAngle)}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                className="text-slate-200/70 dark:text-slate-800/80"
              />
              <path
                data-testid="gauge-pillar-arc-powerEfficiency"
                d={describeArc(cx, cy, powerRadius, startAngle, powerEndAngle)}
                fill="none"
                stroke={powerPalette.stroke}
                strokeWidth={focusedPillar === 'powerEfficiency' ? '8' : '6'}
                strokeLinecap="round"
                opacity={
                  focusedPillar === 'all' || focusedPillar === 'powerEfficiency' ? 1 : 0.3
                }
                className="transition-all duration-500"
              />

              {/* Scale Tick Marks around outer perimeter (0, 25, 50, 75, 100) */}
              {[0, 25, 50, 75, 100].map((mark) => {
                const angle = startAngle + (mark / 100) * sweep;
                const innerPt = polarToCartesian(cx, cy, outerRadius + 10, angle);
                const outerPt = polarToCartesian(cx, cy, outerRadius + 15, angle);
                const labelPt = polarToCartesian(cx, cy, outerRadius + 24, angle);
                return (
                  <g key={mark}>
                    <line
                      x1={innerPt.x}
                      y1={innerPt.y}
                      x2={outerPt.x}
                      y2={outerPt.y}
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className="text-slate-400 dark:text-slate-600"
                    />
                    <text
                      x={labelPt.x}
                      y={labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-slate-400 font-mono text-[9px] font-semibold dark:fill-slate-500"
                    >
                      {mark}
                    </text>
                  </g>
                );
              })}

              {/* Indicator Marker Dot on Outer Arc Tip */}
              <circle
                cx={needleTip.x}
                cy={needleTip.y}
                r="4.5"
                fill="#ffffff"
                stroke={
                  activeSinglePillar
                    ? getPillarPalette(activeSinglePillar.id, activeSinglePillar.status).stroke
                    : gradePalette.stroke
                }
                strokeWidth="3"
              />

              {/* Center Readout Inside Gauge */}
              <text
                x={cx}
                y={cy - 8}
                textAnchor="middle"
                data-testid="build-health-overall-score"
                className="fill-slate-900 font-mono text-3xl font-extrabold tracking-tight dark:fill-slate-50"
              >
                {gaugeDisplayScore}
              </text>
              <text
                x={cx}
                y={cy + 12}
                textAnchor="middle"
                className="fill-slate-500 font-sans text-[10px] font-semibold uppercase tracking-wider dark:fill-slate-400"
              >
                {gaugeDisplayLabel}
              </text>
              <text
                x={cx}
                y={cy + 28}
                textAnchor="middle"
                className="fill-slate-700 font-mono text-[11px] font-bold dark:fill-slate-300"
              >
                {gaugeDisplayStatus}
              </text>
            </svg>

            {/* Concentric Ring Legend */}
            <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  setFocusedPillar(
                    focusedPillar === 'compatibility' ? 'all' : 'compatibility'
                  )
                }
                className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: compatPalette.stroke }}
                />
                Compat: <strong className="font-mono">{health.pillars.compatibility.score}</strong>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFocusedPillar(
                    focusedPillar === 'thermalClearance' ? 'all' : 'thermalClearance'
                  )
                }
                className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: thermalPalette.stroke }}
                />
                Thermal: <strong className="font-mono">{health.pillars.thermalClearance.score}</strong>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFocusedPillar(
                    focusedPillar === 'powerEfficiency' ? 'all' : 'powerEfficiency'
                  )
                }
                className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: powerPalette.stroke }}
                />
                Power: <strong className="font-mono">{health.pillars.powerEfficiency.score}</strong>
              </button>
            </div>
          </div>

          {/* AC Wall Draw & Thermal Waste Footer Chip */}
          <div className="mt-4 grid w-full grid-cols-3 gap-2 border-t border-slate-200/80 pt-3.5 text-center font-mono text-xs tabular-nums dark:border-slate-800/80">
            <div>
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                PSU Conversion
              </div>
              <div
                data-testid="health-psu-efficiency-pct"
                className="mt-0.5 font-bold text-slate-900 dark:text-slate-100"
              >
                {health.estimatedPsuEfficiencyPct !== null
                  ? `${health.estimatedPsuEfficiencyPct}%`
                  : '-'}
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                Est. AC Wall Draw
              </div>
              <div
                data-testid="health-wall-draw-watts"
                className="mt-0.5 font-bold text-slate-900 dark:text-slate-100"
              >
                {health.estimatedWallDrawWatts !== null
                  ? `${health.estimatedWallDrawWatts} W`
                  : '-'}
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                PSU Heat Loss
              </div>
              <div className="mt-0.5 font-bold text-slate-700 dark:text-slate-300">
                {health.psuThermalWasteWatts !== null
                  ? `${health.psuThermalWasteWatts} W`
                  : '-'}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Three Pillar Breakdown Cards */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 lg:col-span-7">
          {pillarList.map((pillar) => {
            const palette = getPillarPalette(pillar.id, pillar.status);
            const isSelected = focusedPillar === pillar.id;
            const PillarIcon =
              pillar.id === 'compatibility'
                ? ShieldCheck
                : pillar.id === 'thermalClearance'
                ? Ruler
                : Zap;

            return (
              <div
                key={pillar.id}
                data-testid={`health-pillar-card-${pillar.id}`}
                onClick={() =>
                  setFocusedPillar(focusedPillar === pillar.id ? 'all' : pillar.id)
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFocusedPillar(focusedPillar === pillar.id ? 'all' : pillar.id);
                  }
                }}
                aria-label={`${pillar.label}: score ${pillar.score} out of 100, status ${pillar.status}`}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-blue-500/60 bg-white/95 shadow-md ring-2 ring-blue-500/20 dark:border-blue-400/60 dark:bg-slate-900/95'
                    : 'border-slate-200/80 bg-white/65 hover:border-slate-300 hover:bg-white/90 dark:border-slate-800/80 dark:bg-slate-950/50 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <PillarIcon className={`h-4 w-4 shrink-0 ${palette.textClass}`} />
                      {pillar.shortLabel}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${palette.badgeClass}`}
                    >
                      {pillar.status}
                    </span>
                  </div>

                  {/* Score + Mini Gauge Bar */}
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <div className="font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
                      <span data-testid={`health-pillar-score-${pillar.id}`}>
                        {pillar.score}
                      </span>
                      <span className="text-xs font-normal text-slate-400">/100</span>
                    </div>
                    <span className="truncate font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {pillar.primaryMetric}
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label={`${pillar.label} score`}
                    aria-valuenow={pillar.score}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${palette.barClass}`}
                      style={{ width: `${pillar.score}%` }}
                    />
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {pillar.secondaryMetric}
                  </p>

                  {/* Sub-Factors Breakdown */}
                  <div className="mt-3 space-y-1.5 border-t border-slate-200/70 pt-2.5 dark:border-slate-800/70">
                    {pillar.factors.map((factor) => (
                      <div
                        key={factor.label}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="truncate text-slate-500 dark:text-slate-400">
                          {factor.label}
                        </span>
                        <span
                          className={`shrink-0 font-mono font-semibold ${
                            factor.tone === 'pass'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : factor.tone === 'warning'
                              ? 'text-amber-700 dark:text-amber-400'
                              : factor.tone === 'error'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {factor.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 border-t border-slate-100 pt-2 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800/60 dark:text-slate-400">
                  {pillar.summary}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actionable Build Health Diagnostic Banner */}
      <div
        data-testid="build-health-recommendations"
        className="relative mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center dark:border-slate-800/80 dark:bg-slate-900/60"
      >
        <div className="flex items-start gap-2.5 text-xs">
          <Gauge className={`mt-0.5 h-4 w-4 shrink-0 ${gradePalette.text}`} />
          <div className="space-y-0.5">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Diagnostic Health Guidance:{' '}
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              {health.recommendations.join(' • ')}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-slate-500 dark:text-slate-400">
          <Cpu className="h-3.5 w-3.5" />
          <span>
            {health.selectedSlotCount}/{health.totalSlotCount} Modules Active
          </span>
        </div>
      </div>
    </section>
  );
}
