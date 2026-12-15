import { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fan,
  Flame,
  ShieldAlert,
  Thermometer,
  Wind,
  XCircle,
  Zap,
} from 'lucide-react';
import type { HardwareProduct, PcBuildSelection } from '../types/hardware';
import type { OverclockPowerDeltas, PowerEstimateSummary } from '../utils/compatibility';
import {
  COOLER_PROFILES,
  evaluatePsu85Threshold,
  evaluateThermalWarningSystem,
  PSU_SAFE_UTILIZATION_THRESHOLD_PCT,
  type CoolerProfileId,
} from '../utils/thermalAndPowerWarnings';

interface BuilderThermalAndPowerWarningPanelProps {
  activeBuild: PcBuildSelection;
  products: HardwareProduct[];
  powerEstimate: PowerEstimateSummary;
  coolerProfileId: CoolerProfileId;
  frontRadiatorInstalled: boolean;
  overclockDeltas?: OverclockPowerDeltas;
  onChangeCoolerProfile: (id: CoolerProfileId) => void;
  onChangeBuild: (nextBuild: PcBuildSelection) => void;
}

export function BuilderThermalAndPowerWarningPanel({
  activeBuild,
  products,
  powerEstimate,
  coolerProfileId,
  frontRadiatorInstalled,
  overclockDeltas,
  onChangeCoolerProfile,
  onChangeBuild,
}: BuilderThermalAndPowerWarningPanelProps) {
  const thermalReport = useMemo(
    () =>
      evaluateThermalWarningSystem(activeBuild, products, {
        coolerProfileId,
        overclockDeltas,
        frontRadiatorInstalled,
      }),
    [activeBuild, products, coolerProfileId, overclockDeltas, frontRadiatorInstalled]
  );

  const psu85Eval = useMemo(
    () => evaluatePsu85Threshold(powerEstimate),
    [powerEstimate]
  );

  const cpuBarWidth = Math.min(100, Math.max(6, thermalReport.cpuCoolerUtilizationPct));
  const chassisBarWidth = Math.min(
    100,
    Math.max(6, thermalReport.chassisThermalUtilizationPct)
  );
  const psuBarWidth =
    psu85Eval.utilizationPct !== null
      ? Math.min(100, Math.max(6, psu85Eval.utilizationPct))
      : 0;

  return (
    <section
      aria-label="Thermal Throttling Warning System and PSU 85% Capacity Monitor"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* 1. Thermal Warning System: Case & Cooler Capacity vs CPU & GPU TDP */}
      <div
        data-testid="thermal-warning-system"
        className="glass-surface flex flex-col justify-between rounded-[26px] p-6 lg:col-span-7"
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <Thermometer className="h-4 w-4 text-rose-500" />
                <span>Thermal Warning System · Case &amp; Cooler Dissipation vs. CPU + GPU TDP</span>
              </div>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Cooling Capacity &amp; Thermal Throttling Diagnostics
              </h2>
            </div>

            <div
              data-testid="thermal-status-label"
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                thermalReport.status === 'throttling_risk'
                  ? 'text-rose-600 dark:text-rose-400'
                  : thermalReport.status === 'elevated'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {thermalReport.status === 'throttling_risk' && (
                <>
                  <Flame className="h-4 w-4" />
                  <span>Thermal Throttling Risk (-{thermalReport.estimatedThrottleLossPct}% Clock)</span>
                </>
              )}
              {thermalReport.status === 'elevated' && (
                <>
                  <AlertTriangle className="h-4 w-4" />
                  <span>Elevated Thermal Envelope</span>
                </>
              )}
              {thermalReport.status === 'optimal' && (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Optimal Cooling Headroom</span>
                </>
              )}
              {thermalReport.status === 'incomplete' && (
                <span>Select CPU/GPU</span>
              )}
            </div>
          </div>

          {/* Cooler Profile Selector */}
          <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/65 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="cooler-profile-select"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <Fan className="h-3.5 w-3.5 text-sky-500" />
                Active CPU Cooler Configuration
              </label>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                Rated Dissipation: <strong className="text-slate-900 dark:text-slate-100">{thermalReport.coolerRatedTdpWatts} W TDP</strong> · {thermalReport.coolerProfile.heightMm}mm height
              </span>
            </div>

            <div className="mt-2.5 flex flex-col gap-2">
              <select
                id="cooler-profile-select"
                data-testid="cooler-profile-select"
                value={coolerProfileId}
                onChange={(e) => onChangeCoolerProfile(e.target.value as CoolerProfileId)}
                className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {COOLER_PROFILES.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.name} - Max {cp.maxTdpWatts}W TDP ({cp.fanConfig})
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Quick Thermal Stress Simulation:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="simulate-thermal-throttle-btn"
                    onClick={() => onChangeCoolerProfile('stock-low-profile-95w')}
                    className="rounded-xl border border-rose-300/80 bg-rose-50/80 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap shrink-0 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    Test 95W Cooler Throttle
                  </button>
                  <button
                    type="button"
                    data-testid="restore-optimal-cooler-btn"
                    onClick={() => onChangeCoolerProfile('aio-360mm-360w')}
                    className="rounded-xl border border-emerald-300/80 bg-emerald-50/80 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300"
                  >
                    Set 360mm AIO (360W)
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Thermal Throttling Alert Banner (Triggered when cooler or case capacity is exceeded) */}
          {thermalReport.throttlingRisk ? (
            <div
              data-testid="thermal-throttling-alert"
              role="alert"
              className="mt-4 rounded-2xl border border-rose-400/70 bg-rose-50/90 p-4 text-rose-950 dark:border-rose-700/70 dark:bg-rose-950/60 dark:text-rose-100"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <div className="text-xs font-bold text-rose-900 dark:text-rose-100">
                      {thermalReport.headline}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-rose-800 dark:text-rose-200">
                      {thermalReport.summary}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums text-rose-700 whitespace-nowrap shrink-0 dark:text-rose-300">
                  Est. CPU {thermalReport.estimatedCpuPeakTempC}°C · GPU {thermalReport.estimatedGpuPeakTempC}°C
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rose-200/80 pt-2.5 dark:border-rose-800/60">
                {thermalReport.cpuEffectiveTdpWatts > thermalReport.coolerRatedTdpWatts && (
                  <button
                    type="button"
                    data-testid="fix-thermal-cooler-btn"
                    onClick={() =>
                      onChangeCoolerProfile(
                        activeBuild.caseId === 'case-formd-t1-compact'
                          ? 'aio-240mm-280w'
                          : 'aio-360mm-360w'
                      )
                    }
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
                  >
                    Upgrade Cooler ({activeBuild.caseId === 'case-formd-t1-compact' ? '240mm AIO 280W' : '360mm AIO 360W'})
                  </button>
                )}
                {(thermalReport.combinedHeatLoadWatts > thermalReport.caseExhaustCapacityWatts ||
                  thermalReport.coolerPhysicalConflict !== null) && (
                  <button
                    type="button"
                    data-testid="fix-thermal-case-btn"
                    onClick={() =>
                      onChangeBuild({
                        ...activeBuild,
                        caseId: 'case-fractal-north-xl',
                      })
                    }
                    className="rounded-xl border border-rose-400 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-200"
                  >
                    Switch to High-Airflow North XL Case (920W Cap)
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              data-testid="thermal-safe-banner"
              className={`mt-4 flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
                thermalReport.status === 'elevated'
                  ? 'border-amber-300 bg-amber-50/80 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-emerald-200/90 bg-emerald-50/75 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
              }`}
            >
              {thermalReport.status === 'elevated' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <div className="flex-1">
                <div className="font-semibold">{thermalReport.headline}</div>
                <p className="mt-0.5 opacity-90">{thermalReport.summary}</p>
              </div>
            </div>
          )}

          {/* Dual Thermal Capacity Progress Bars: CPU vs Cooler & Combined TDP vs Case Exhaust */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Meter 1: CPU TDP vs Cooler Dissipation Capacity */}
            <div className="rounded-2xl border border-slate-200/80 bg-white/60 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/45">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  CPU TDP vs. Cooler Rating
                </span>
                <span
                  data-testid="cpu-cooler-watts-readout"
                  className={`font-mono font-bold tabular-nums ${
                    thermalReport.cpuEffectiveTdpWatts > thermalReport.coolerRatedTdpWatts
                      ? 'text-rose-600 dark:text-rose-400'
                      : thermalReport.cpuCoolerUtilizationPct >= 85
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {thermalReport.cpuEffectiveTdpWatts}W / {thermalReport.coolerRatedTdpWatts}W
                </span>
              </div>

              <div
                role="progressbar"
                data-testid="cpu-thermal-progress-bar"
                aria-label="CPU TDP utilization against selected cooler capacity"
                aria-valuenow={Math.min(100, thermalReport.cpuCoolerUtilizationPct)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    thermalReport.cpuEffectiveTdpWatts > thermalReport.coolerRatedTdpWatts
                      ? 'bg-rose-600 dark:bg-rose-500'
                      : thermalReport.cpuCoolerUtilizationPct >= 85
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-emerald-600 dark:bg-emerald-400'
                  }`}
                  style={{ width: `${cpuBarWidth}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                <span>
                  {thermalReport.cpuCoolerUtilizationPct}% cooler load (
                  {thermalReport.cpuThermalMarginWatts >= 0
                    ? `+${thermalReport.cpuThermalMarginWatts}W headroom`
                    : `${thermalReport.cpuThermalMarginWatts}W deficit`}
                  )
                </span>
                <span>Est. {thermalReport.estimatedCpuPeakTempC}°C</span>
              </div>
            </div>

            {/* Meter 2: Combined CPU+GPU TDP vs Case Airflow Exhaust Capacity */}
            <div className="rounded-2xl border border-slate-200/80 bg-white/60 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/45">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                  <Wind className="h-3.5 w-3.5 text-sky-500" />
                  CPU+GPU TDP vs. Case Exhaust
                </span>
                <span
                  data-testid="chassis-exhaust-watts-readout"
                  className={`font-mono font-bold tabular-nums ${
                    thermalReport.combinedHeatLoadWatts > thermalReport.caseExhaustCapacityWatts
                      ? 'text-rose-600 dark:text-rose-400'
                      : thermalReport.chassisThermalUtilizationPct >= 85
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {thermalReport.combinedHeatLoadWatts}W / {thermalReport.caseExhaustCapacityWatts}W
                </span>
              </div>

              <div
                role="progressbar"
                data-testid="chassis-thermal-progress-bar"
                aria-label="Combined CPU and GPU TDP against case thermal exhaust capacity"
                aria-valuenow={Math.min(100, thermalReport.chassisThermalUtilizationPct)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    thermalReport.combinedHeatLoadWatts > thermalReport.caseExhaustCapacityWatts
                      ? 'bg-rose-600 dark:bg-rose-500'
                      : thermalReport.chassisThermalUtilizationPct >= 85
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-sky-500 dark:bg-sky-400'
                  }`}
                  style={{ width: `${chassisBarWidth}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                <span>
                  {thermalReport.chassisThermalUtilizationPct}% exhaust load (
                  {thermalReport.chassisThermalMarginWatts >= 0
                    ? `+${thermalReport.chassisThermalMarginWatts}W headroom`
                    : `${thermalReport.chassisThermalMarginWatts}W deficit`}
                  )
                </span>
                <span>Est. GPU {thermalReport.estimatedGpuPeakTempC}°C</span>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Thermal Findings List */}
        {thermalReport.alerts.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
            {thermalReport.alerts.map((alert) => (
              <div
                key={alert.id}
                data-testid={`thermal-finding-${alert.id}`}
                className="flex items-start justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-2">
                  {alert.severity === 'critical' && (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  {alert.severity === 'warning' && (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  {alert.severity === 'pass' && (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {alert.title}
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {alert.detail}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. PSU Capacity Progress Bar & >85% Threshold Warning System */}
      <div
        data-testid="psu-85-capacity-monitor"
        className="glass-surface flex flex-col justify-between rounded-[26px] p-6 lg:col-span-5"
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <Zap className="h-4 w-4 text-amber-500" />
                <span>Active Build Power vs. PSU 85% Rated Ceiling</span>
              </div>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
                PSU Capacity &amp; 85% Load Threshold
              </h2>
            </div>

            {psu85Eval.utilizationPct !== null && (
              <span
                data-testid="psu-85-utilization-readout"
                className={`font-mono text-sm font-bold tabular-nums ${
                  psu85Eval.exceeds100Pct
                    ? 'text-rose-600 dark:text-rose-400'
                    : psu85Eval.exceeds85Pct
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {psu85Eval.utilizationPct}% Load
              </span>
            )}
          </div>

          {/* 3-Column Wattage Telemetry Summary */}
          <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl border border-slate-200/80 bg-white/65 p-3 font-mono text-xs tabular-nums dark:border-slate-800/80 dark:bg-slate-950/50">
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                Active Build Draw
              </div>
              <div
                data-testid="psu-85-active-watts"
                className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100"
              >
                {psu85Eval.totalConsumptionWatts} W
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                85% PSU Ceiling
              </div>
              <div
                data-testid="psu-85-ceiling-watts"
                className="mt-0.5 text-sm font-bold text-amber-700 dark:text-amber-400"
              >
                {psu85Eval.threshold85Watts !== null
                  ? `${psu85Eval.threshold85Watts} W`
                  : '-'}
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                100% Rated PSU
              </div>
              <div
                data-testid="psu-85-rated-watts"
                className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100"
              >
                {psu85Eval.psuCapacityWatts !== null
                  ? `${psu85Eval.psuCapacityWatts} W`
                  : 'None'}
              </div>
            </div>
          </div>

          {/* Interactive PSU Load Progress Bar with Explicit 85% Threshold Marker */}
          <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/60 p-4 dark:border-slate-800/80 dark:bg-slate-950/45">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Power Consumption vs. PSU Capacity
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                {psu85Eval.psuCapacityWatts !== null
                  ? `${psu85Eval.totalConsumptionWatts}W / ${psu85Eval.psuCapacityWatts}W`
                  : `${psu85Eval.totalConsumptionWatts}W (No PSU)`}
              </span>
            </div>

            <div className="relative mt-3 pt-1">
              <div
                role="progressbar"
                data-testid="psu-85-progress-bar"
                aria-label="Total build power consumption compared against PSU capacity with 85 percent warning threshold"
                aria-valuenow={
                  psu85Eval.utilizationPct !== null
                    ? Math.min(100, psu85Eval.utilizationPct)
                    : 0
                }
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    psu85Eval.exceeds100Pct
                      ? 'bg-rose-600 dark:bg-rose-500'
                      : psu85Eval.exceeds85Pct
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-emerald-600 dark:bg-emerald-400'
                  }`}
                  style={{ width: `${psuBarWidth}%` }}
                />
              </div>

              {/* 85% Rated Capacity Threshold Line Marker */}
              <div
                data-testid="psu-85-marker"
                style={{ left: `${PSU_SAFE_UTILIZATION_THRESHOLD_PCT}%` }}
                className="pointer-events-none absolute -top-0.5 bottom-0 flex flex-col items-center"
              >
                <div className="h-5 w-0.5 bg-slate-900 dark:bg-white" />
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              <span>0%</span>
              <span className="font-bold text-amber-700 dark:text-amber-300">
                85% Threshold (
                {psu85Eval.threshold85Watts !== null
                  ? `${psu85Eval.threshold85Watts}W`
                  : 'Safe Limit'}
                )
              </span>
              <span>100%</span>
            </div>
          </div>

          {/* >85% PSU Capacity Warning Banner OR Safe Status Banner */}
          {psu85Eval.exceeds85Pct ? (
            <div
              data-testid="psu-85-warning-banner"
              role="alert"
              className={`mt-4 rounded-2xl border p-4 text-xs ${
                psu85Eval.exceeds100Pct
                  ? 'border-rose-400/80 bg-rose-50/90 text-rose-950 dark:border-rose-700/80 dark:bg-rose-950/60 dark:text-rose-100'
                  : 'border-amber-400/80 bg-amber-50/90 text-amber-950 dark:border-amber-700/80 dark:bg-amber-950/60 dark:text-amber-100'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {psu85Eval.exceeds100Pct ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                )}
                <div>
                  <div className="font-bold">{psu85Eval.headline}</div>
                  <p className="mt-1 leading-relaxed opacity-90">
                    {psu85Eval.warningMessage}
                  </p>
                </div>
              </div>

              {activeBuild.psuId !== 'psu-corsair-hx1200i-atx31' && (
                <div className="mt-3 border-t border-current/15 pt-2.5">
                  <button
                    type="button"
                    data-testid="upgrade-to-1200w-psu-btn"
                    onClick={() =>
                      onChangeBuild({
                        ...activeBuild,
                        psuId: 'psu-corsair-hx1200i-atx31',
                      })
                    }
                    className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Upgrade to Corsair HX1200i 1200W ATX 3.1 PSU
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div
              data-testid="psu-85-safe-banner"
              className="mt-4 rounded-2xl border border-emerald-200/90 bg-emerald-50/75 p-4 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-100"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <div className="font-bold">{psu85Eval.headline}</div>
                  <p className="mt-1 leading-relaxed opacity-90">
                    {psu85Eval.warningMessage}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Quick PSU Load Stress-Test Switcher */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3.5 text-xs dark:border-slate-800/80">
          <span className="text-slate-500 dark:text-slate-400">
            Quick PSU Capacity Stress Check:
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="simulate-over-85-psu-btn"
              onClick={() =>
                onChangeBuild({
                  ...activeBuild,
                  psuId: 'psu-corsair-rm750e-atx31',
                })
              }
              className="rounded-xl border border-amber-300/80 bg-amber-50/80 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300"
            >
              Test 750W PSU (&gt;85% Load)
            </button>
            <button
              type="button"
              data-testid="restore-1200w-psu-btn"
              onClick={() =>
                onChangeBuild({
                  ...activeBuild,
                  psuId: 'psu-corsair-hx1200i-atx31',
                })
              }
              className="rounded-xl border border-emerald-300/80 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              Set 1200W PSU
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
