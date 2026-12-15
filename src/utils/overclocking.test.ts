import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue';
import {
  calculateOverclockTelemetry,
  getOverclockPreset,
  isOverclockableProduct,
} from './overclocking';

describe('overclocking engine', () => {
  const cpu = INITIAL_CATALOGUE.find((p) => p.id === 'cpu-ryzen-9-9950x3d')!;
  const gpu = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5090-fe')!;
  const laptop = INITIAL_CATALOGUE.find((p) => p.id === 'laptop-rog-zephyrus-g16-2026')!;

  it('identifies desktop CPUs and GPUs as overclockable and excludes laptops', () => {
    assert.equal(isOverclockableProduct(cpu), true);
    assert.equal(isOverclockableProduct(gpu), true);
    assert.equal(isOverclockableProduct(laptop), false);
  });

  it('returns exact factory spec baselines on stock preset', () => {
    const stock = calculateOverclockTelemetry(cpu, getOverclockPreset('cpu', 'stock'));
    assert.equal(stock.estimatedPowerWatts, cpu.compatibility.tdpWatts);
    assert.equal(stock.powerDeltaWatts, 0);
    assert.equal(stock.estimatedPerfGainPct, 0);
    assert.equal(stock.riskLabel, 'Factory Spec');
  });

  it('increases clock speed, power draw, temperature, and benchmark score on Extreme OC', () => {
    const stock = calculateOverclockTelemetry(gpu, getOverclockPreset('gpu', 'stock'));
    const extreme = calculateOverclockTelemetry(gpu, getOverclockPreset('gpu', 'extreme'));
    assert.ok(extreme.effectiveBoostGhz > stock.effectiveBoostGhz);
    assert.ok(extreme.estimatedPowerWatts > stock.estimatedPowerWatts);
    assert.ok(extreme.estimatedPerfGainPct > 5);
    assert.ok(extreme.projectedBenchmarkIndex > stock.projectedBenchmarkIndex);
    assert.ok(extreme.estimatedTempC > stock.estimatedTempC);
    assert.equal(extreme.riskLevel, 'extreme');
  });

  it('reduces power draw and improves efficiency on Eco / Undervolt preset', () => {
    const eco = calculateOverclockTelemetry(cpu, getOverclockPreset('cpu', 'eco'));
    assert.ok(eco.powerDeltaWatts < 0);
    assert.ok(eco.efficiencyDeltaPct > 0);
    assert.equal(eco.riskLevel, 'efficient');
  });
});
