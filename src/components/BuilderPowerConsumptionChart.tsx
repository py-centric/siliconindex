import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HardwareProduct, PcBuildSelection } from '../types/hardware';
import { OverclockPowerDeltas } from '../utils/compatibility';
import { buildDynamicPowerChartData } from '../utils/powerChartAnd3d';
import { Activity, AlertTriangle, CheckCircle2, Gauge, XCircle, Zap } from 'lucide-react';

interface BuilderPowerConsumptionChartProps {
  activeBuild: PcBuildSelection;
  products: HardwareProduct[];
  overclockDeltas?: OverclockPowerDeltas;
  theme: 'light' | 'dark';
}

type ChartMode = 'cumulative' | 'scenarios';

export const BuilderPowerConsumptionChart: React.FC<BuilderPowerConsumptionChartProps> = ({
  activeBuild,
  products,
  overclockDeltas,
  theme,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('cumulative');

  const report = useMemo(
    () => buildDynamicPowerChartData(activeBuild, products, overclockDeltas),
    [activeBuild, products, overclockDeltas]
  );

  const isDark = theme === 'dark';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';

  const maxChartDomain = useMemo(() => {
    const psu = report.selectedPsuWatts ?? 0;
    const rec = report.recommendedPsuWatts;
    const est = report.totalEstimatedWatts;
    const ceiling = Math.max(psu, rec, est, 400);
    return Math.ceil((ceiling + 100) / 100) * 100;
  }, [report]);

  return (
    <div
      data-testid="builder-power-consumption-chart"
      className="glass-surface rounded-[26px] p-6"
    >
      {/* Header + Mode Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-amber-500" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Dynamic Power Consumption vs. PSU Capacity
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Real-time Recharts telemetry comparing cumulative TDP against PSU ceiling
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/80">
          <button
            type="button"
            data-testid="power-chart-mode-cumulative"
            onClick={() => setChartMode('cumulative')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
              chartMode === 'cumulative'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Component Build-Up
          </button>
          <button
            type="button"
            data-testid="power-chart-mode-scenarios"
            onClick={() => setChartMode('scenarios')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
              chartMode === 'scenarios'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Workload Envelope
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-200/80 bg-white/60 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Est. System Draw
          </div>
          <div
            data-testid="power-chart-est-watts"
            className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white"
          >
            {report.totalEstimatedWatts} W
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white/60 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Selected PSU Cap
          </div>
          <div
            data-testid="power-chart-psu-watts"
            className="mt-0.5 font-mono text-base font-bold tabular-nums text-sky-600 dark:text-sky-400"
          >
            {report.selectedPsuWatts ? `${report.selectedPsuWatts} W` : 'No PSU'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white/60 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Net Headroom
          </div>
          <div
            data-testid="power-chart-headroom-watts"
            className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
              report.status === 'deficit'
                ? 'text-rose-600 dark:text-rose-400'
                : report.status === 'tight'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {report.headroomWatts !== null
              ? `${report.headroomWatts >= 0 ? `+${report.headroomWatts}` : report.headroomWatts} W`
              : `Rec ${report.recommendedPsuWatts}W`}
          </div>
        </div>
      </div>

      {/* Recharts Visualization */}
      <div className="mt-4 h-64 w-full rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800/90 dark:bg-slate-950/80">
        <ResponsiveContainer width="100%" height="100%">
          {chartMode === 'cumulative' ? (
            <ComposedChart
              data={report.cumulativeSteps}
              margin={{ top: 16, right: 16, left: -8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="slotLabel"
                tick={{ fill: axisColor, fontSize: 10 }}
                axisLine={{ stroke: gridColor }}
                tickLine={false}
              />
              <YAxis
                domain={[0, maxChartDomain]}
                tick={{ fill: axisColor, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                unit="W"
              />
              <RechartsTooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-slate-700 bg-slate-900/95 p-3 text-xs text-slate-100 shadow-xl">
                      <div className="font-mono text-[11px] font-semibold text-amber-400">
                        {pt.slotLabel}
                      </div>
                      <div className="mt-0.5 font-medium text-white">{pt.componentName}</div>
                      <div className="mt-2 space-y-1 font-mono text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Component Add:</span>
                          <span className="text-sky-300">+{pt.stepWatts} W</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Cumulative Draw:</span>
                          <span className="font-bold text-white">{pt.cumulativeWatts} W</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">PSU Capacity:</span>
                          <span className="text-emerald-400">
                            {pt.psuCapacityWatts > 0 ? `${pt.psuCapacityWatts} W` : 'None'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />

              {/* Selected PSU Capacity Reference Line */}
              {report.selectedPsuWatts && (
                <ReferenceLine
                  y={report.selectedPsuWatts}
                  stroke="#10b981"
                  strokeDasharray="5 4"
                  strokeWidth={2}
                  label={{
                    value: `PSU Limit (${report.selectedPsuWatts}W)`,
                    position: 'insideTopRight',
                    fill: '#10b981',
                    fontSize: 10,
                  }}
                />
              )}

              {/* Recommended ATX 3.1 +25% Headroom Line */}
              <ReferenceLine
                y={report.recommendedPsuWatts}
                stroke="#f59e0b"
                strokeDasharray="3 3"
                strokeWidth={1.5}
                label={{
                  value: `Rec. +25% (${report.recommendedPsuWatts}W)`,
                  position: 'insideTopLeft',
                  fill: '#f59e0b',
                  fontSize: 10,
                }}
              />

              {/* Step-by-step Cumulative Wattage Bars */}
              <Bar
                dataKey="cumulativeWatts"
                name="Cumulative Draw (W)"
                radius={[6, 6, 0, 0]}
                barSize={32}
              >
                {report.cumulativeSteps.map((entry) => {
                  const exceedsPsu =
                    report.selectedPsuWatts !== null &&
                    entry.cumulativeWatts > report.selectedPsuWatts;
                  const fill = exceedsPsu
                    ? '#f43f5e'
                    : entry.slotKey === 'gpu'
                    ? '#38bdf8'
                    : entry.slotKey === 'cpu'
                    ? '#818cf8'
                    : '#0ea5e9';
                  return <Cell key={entry.slotKey} fill={fill} />;
                })}
              </Bar>

              {/* Individual Component Step Addition Line */}
              <Line
                type="monotone"
                dataKey="stepWatts"
                name="Slot Addition (W)"
                stroke="#fbbf24"
                strokeWidth={2}
                dot={{ r: 4, fill: '#fbbf24', stroke: '#0f172a', strokeWidth: 1.5 }}
              />
            </ComposedChart>
          ) : (
            <ComposedChart
              data={report.loadScenarios}
              margin={{ top: 16, right: 16, left: -8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: axisColor, fontSize: 10 }}
                axisLine={{ stroke: gridColor }}
                tickLine={false}
              />
              <YAxis
                domain={[0, maxChartDomain]}
                tick={{ fill: axisColor, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                unit="W"
              />
              <RechartsTooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload;
                  return (
                    <div className="rounded-xl border border-slate-700 bg-slate-900/95 p-3 text-xs text-slate-100 shadow-xl">
                      <div className="font-semibold text-white">{pt.scenario}</div>
                      <div className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Scenario Load:</span>
                          <span className="font-bold text-amber-400">{pt.estimatedWatts} W</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-400">Selected PSU:</span>
                          <span className="text-emerald-400">
                            {pt.psuCapacityWatts > 0 ? `${pt.psuCapacityWatts} W` : 'None'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              {report.selectedPsuWatts && (
                <ReferenceLine
                  y={report.selectedPsuWatts}
                  stroke="#10b981"
                  strokeDasharray="5 4"
                  strokeWidth={2}
                  label={{
                    value: `PSU Cap (${report.selectedPsuWatts}W)`,
                    position: 'insideTopRight',
                    fill: '#10b981',
                    fontSize: 10,
                  }}
                />
              )}
              <Bar
                dataKey="estimatedWatts"
                name="Scenario Demand (W)"
                radius={[6, 6, 0, 0]}
                barSize={36}
              >
                {report.loadScenarios.map((entry) => {
                  const over =
                    report.selectedPsuWatts !== null &&
                    entry.estimatedWatts > report.selectedPsuWatts;
                  return (
                    <Cell
                      key={entry.shortLabel}
                      fill={over ? '#f43f5e' : '#f59e0b'}
                    />
                  );
                })}
              </Bar>
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Footer Status Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          {report.status === 'optimal' && (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>
                PSU provides healthy 25%+ ATX 3.1 transient margin ({report.utilizationPct}% load)
              </span>
            </>
          )}
          {report.status === 'tight' && (
            <>
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              <span>
                PSU covers sustained TDP ({report.utilizationPct}% load) but below +25% transient ceiling
              </span>
            </>
          )}
          {report.status === 'deficit' && (
            <>
              <XCircle className="h-3.5 w-3.5 text-rose-500" />
              <span>
                Estimated wattage exceeds selected PSU capacity by {Math.abs(report.headroomWatts ?? 0)}W
              </span>
            </>
          )}
          {report.status === 'no-psu' && (
            <>
              <Zap className="h-3.5 w-3.5 text-sky-500" />
              <span>Select a PSU to plot capacity ceiling against cumulative component draw</span>
            </>
          )}
        </div>

        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
          <Gauge className="h-3 w-3" />
          Rec. ATX 3.1: {report.recommendedPsuWatts}W
        </span>
      </div>
    </div>
  );
};
