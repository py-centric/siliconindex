import { useMemo } from 'react';
import {
  AlertTriangle,
  Flame,
  Gauge,
  Info,
  RotateCcw,
  Thermometer,
  Zap,
} from 'lucide-react';
import type { HardwareProduct } from '../types/hardware';
import {
  calculateOverclockTelemetry,
  getOverclockBounds,
  getOverclockPreset,
  isOverclockableProduct,
  type OverclockPresetId,
  type OverclockSettings,
} from '../utils/overclocking';
import { Tooltip } from './Tooltip';

interface OverclockingPanelProps {
  product: HardwareProduct;
  settings: OverclockSettings;
  onChange: (next: OverclockSettings) => void;
}

const PRESET_OPTIONS: Array<{ id: OverclockPresetId; label: string; tip: string }> = [
  { id: 'eco', label: 'Eco Undervolt', tip: 'Drops voltage & power limit for cooler, quieter efficiency' },
  { id: 'stock', label: 'Factory Stock', tip: 'Manufacturer reference clocks, voltage, and TDP' },
  { id: 'performance', label: 'Performance OC', tip: 'Balanced daily overclock with mild power headroom bump' },
  { id: 'extreme', label: 'Extreme Tuning', tip: 'Maximum sustained clocks & power draw - requires strong cooling' },
];

export function OverclockingPanel({
  product,
  settings,
  onChange,
}: OverclockingPanelProps) {
  const supported = isOverclockableProduct(product);
  const kind: 'cpu' | 'gpu' = product.componentType === 'cpu' ? 'cpu' : 'gpu';
  const bounds = useMemo(() => getOverclockBounds(kind), [kind]);
  const telemetry = useMemo(
    () => calculateOverclockTelemetry(product, settings),
    [product, settings]
  );

  if (!supported) return null;

  const updateField = (patch: Partial<OverclockSettings>) => {
    onChange({
      ...settings,
      ...patch,
    });
  };

  const riskAccent =
    telemetry.riskLevel === 'extreme'
      ? 'text-rose-600 dark:text-rose-400'
      : telemetry.riskLevel === 'warm'
      ? 'text-amber-600 dark:text-amber-400'
      : telemetry.riskLevel === 'efficient'
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-blue-600 dark:text-blue-400';

  return (
    <section
      data-testid="overclocking-panel"
      className="glass-surface rounded-[26px] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <Gauge className="h-3.5 w-3.5" />
            <span>{kind === 'cpu' ? 'CPU' : 'GPU'} Overclocking &amp; Power Lab</span>
          </div>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Clock, Voltage &amp; Power Draw Simulator
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Simulate frequency offsets, voltage curves, and power limits to inspect projected wattage, thermal load, and benchmark scaling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Overclocking presets"
            className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-slate-200/70 p-1 backdrop-blur-md dark:bg-slate-800/80"
          >
            {PRESET_OPTIONS.map((opt) => {
              const active = settings.preset === opt.id;
              return (
                <Tooltip key={opt.id} content={opt.tip}>
                  <button
                    type="button"
                    data-testid={`oc-preset-${opt.id}`}
                    onClick={() => onChange(getOverclockPreset(kind, opt.id))}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-50'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                </Tooltip>
              );
            })}
          </div>

          <Tooltip content="Reset all tuning sliders to factory spec">
            <button
              type="button"
              onClick={() => onChange(getOverclockPreset(kind, 'stock'))}
              aria-label="Reset overclock to stock"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Real-Time Telemetry Strip */}
      <dl
        data-testid="overclock-telemetry-strip"
        className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-200/80 py-4 lg:grid-cols-4 dark:border-slate-800/80"
      >
        <div>
          <dt className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Effective Boost Clock</span>
          </dt>
          <dd
            data-testid="oc-effective-clock"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-50"
          >
            {telemetry.effectiveBoostGhz.toFixed(2)} GHz
          </dd>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            Stock {telemetry.stockBoostGhz.toFixed(2)} GHz ({telemetry.clockDeltaMhz >= 0 ? `+${telemetry.clockDeltaMhz}` : telemetry.clockDeltaMhz} MHz)
          </p>
        </div>

        <div>
          <dt className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            <span>Est. Power Draw</span>
          </dt>
          <dd
            data-testid="oc-power-draw"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-50"
          >
            {telemetry.estimatedPowerWatts} W
          </dd>
          <p
            className={`mt-0.5 font-mono text-[11px] font-medium tabular-nums ${
              telemetry.powerDeltaWatts > 0
                ? 'text-amber-600 dark:text-amber-400'
                : telemetry.powerDeltaWatts < 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {telemetry.powerDeltaWatts === 0
              ? `Factory ${telemetry.stockPowerWatts}W TDP`
              : `${telemetry.powerDeltaWatts > 0 ? '+' : ''}${telemetry.powerDeltaWatts}W (${telemetry.powerDeltaPct > 0 ? '+' : ''}${telemetry.powerDeltaPct}%)`}
          </p>
        </div>

        <div>
          <dt className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Flame className="h-3.5 w-3.5 text-blue-500" />
            <span>Projected Performance</span>
          </dt>
          <dd
            data-testid="oc-perf-gain"
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              telemetry.estimatedPerfGainPct > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : telemetry.estimatedPerfGainPct < 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {telemetry.estimatedPerfGainPct > 0
              ? `+${telemetry.estimatedPerfGainPct}%`
              : `${telemetry.estimatedPerfGainPct}%`}
          </dd>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            Index {telemetry.projectedBenchmarkIndex} · Perf/W {telemetry.efficiencyDeltaPct >= 0 ? `+${telemetry.efficiencyDeltaPct}%` : `${telemetry.efficiencyDeltaPct}%`}
          </p>
        </div>

        <div>
          <dt className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Thermometer className="h-3.5 w-3.5 text-rose-500" />
            <span>Est. Peak Load Temp</span>
          </dt>
          <dd
            data-testid="oc-temp-c"
            className="mt-1 flex items-baseline gap-2 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-50"
          >
            <span>{telemetry.estimatedTempC}°C</span>
            <span className={`font-sans text-xs font-semibold ${riskAccent}`}>
              {telemetry.riskLabel}
            </span>
          </dd>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {telemetry.riskLevel === 'extreme' ? 'Check PSU & loop headroom' : 'Sustained multi-thread / gaming'}
          </p>
        </div>
      </dl>

      {/* Sliders Grid */}
      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="oc-core-clock-slider"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <span>{kind === 'cpu' ? 'CPU Boost Clock Offset' : 'GPU Core Clock Offset'}</span>
              <Tooltip content="Adjusts peak target boost frequency in MHz relative to factory silicon bins.">
                <Info className="h-3.5 w-3.5 text-slate-400" />
              </Tooltip>
            </label>
            <span className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {settings.coreOffsetMhz >= 0 ? `+${settings.coreOffsetMhz}` : settings.coreOffsetMhz} MHz
            </span>
          </div>
          <input
            id="oc-core-clock-slider"
            data-testid="oc-core-clock-slider"
            type="range"
            min={bounds.minCoreMhz}
            max={bounds.maxCoreMhz}
            step={15}
            value={settings.coreOffsetMhz}
            onChange={(e) => updateField({ coreOffsetMhz: Number(e.target.value) })}
            className="w-full accent-blue-600"
          />
          <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
            <span>{bounds.minCoreMhz} MHz</span>
            <span>0 MHz</span>
            <span>+{bounds.maxCoreMhz} MHz</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="oc-power-limit-slider"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <span>Power Limit Target (PPT / TGP)</span>
              <Tooltip content="Caps maximum sustained board or socket power draw as a percentage of stock TDP.">
                <Info className="h-3.5 w-3.5 text-slate-400" />
              </Tooltip>
            </label>
            <span className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {settings.powerLimitPct}%
            </span>
          </div>
          <input
            id="oc-power-limit-slider"
            data-testid="oc-power-limit-slider"
            type="range"
            min={bounds.minPowerPct}
            max={bounds.maxPowerPct}
            step={1}
            value={settings.powerLimitPct}
            onChange={(e) => updateField({ powerLimitPct: Number(e.target.value) })}
            className="w-full accent-blue-600"
          />
          <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
            <span>{bounds.minPowerPct}%</span>
            <span>100% Stock</span>
            <span>{bounds.maxPowerPct}%</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="oc-voltage-slider"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <span>{kind === 'cpu' ? 'Vcore / Curve Optimizer Offset' : 'Core Voltage Offset'}</span>
              <Tooltip content="Negative mV undervolts reduce heat and power draw; positive mV stabilizes higher clocks at quadratic power cost.">
                <Info className="h-3.5 w-3.5 text-slate-400" />
              </Tooltip>
            </label>
            <span className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
              {settings.voltageOffsetMv >= 0 ? `+${settings.voltageOffsetMv}` : settings.voltageOffsetMv} mV
            </span>
          </div>
          <input
            id="oc-voltage-slider"
            data-testid="oc-voltage-slider"
            type="range"
            min={bounds.minVoltageMv}
            max={bounds.maxVoltageMv}
            step={5}
            value={settings.voltageOffsetMv}
            onChange={(e) => updateField({ voltageOffsetMv: Number(e.target.value) })}
            className="w-full accent-blue-600"
          />
          <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
            <span>{bounds.minVoltageMv} mV (Undervolt)</span>
            <span>0 mV</span>
            <span>+{bounds.maxVoltageMv} mV</span>
          </div>
        </div>

        {kind === 'gpu' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="oc-vram-slider"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <span>VRAM Memory Clock Offset</span>
                <Tooltip content="Increases GDDR6/GDDR7 memory bandwidth for higher 4K frame rates with minimal extra TDP.">
                  <Info className="h-3.5 w-3.5 text-slate-400" />
                </Tooltip>
              </label>
              <span className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100">
                +{settings.memoryOffsetMhz} MHz
              </span>
            </div>
            <input
              id="oc-vram-slider"
              data-testid="oc-vram-slider"
              type="range"
              min={bounds.minMemoryMhz}
              max={bounds.maxMemoryMhz}
              step={50}
              value={settings.memoryOffsetMhz}
              onChange={(e) => updateField({ memoryOffsetMhz: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>0 MHz</span>
              <span>+750 MHz</span>
              <span>+{bounds.maxMemoryMhz} MHz</span>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200/70 bg-white/55 p-3.5 text-xs dark:border-slate-800/80 dark:bg-slate-950/40">
            <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${riskAccent}`} />
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Thermal &amp; Cooling Guidance
              </div>
              <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-400">
                {telemetry.coolingAdvice}
              </p>
            </div>
          </div>
        )}
      </div>

      {kind === 'gpu' && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-slate-200/70 bg-white/55 p-3.5 text-xs dark:border-slate-800/80 dark:bg-slate-950/40">
          <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${riskAccent}`} />
          <p className="leading-relaxed text-slate-700 dark:text-slate-300">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Cooling &amp; Power Note:
            </strong>{' '}
            {telemetry.coolingAdvice}
          </p>
        </div>
      )}
    </section>
  );
}
