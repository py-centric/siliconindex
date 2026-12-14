import { useEffect, useMemo, useState } from 'react';
import { INITIAL_BENCHMARKS, INITIAL_CATALOGUE } from './data/catalogue.ts';
import type { HardwareProduct, PcBuildSelection, ProductCategory, RegionCode } from './types/hardware.ts';
import { calculateBuildHealth } from './utils/buildHealth.ts';
import { formatRegionalCurrency } from './utils/regions.ts';
import { trackCookielessEvent } from './utils/pcAnalytics.ts';

type ThemeMode = 'light' | 'dark' | 'contrast';
const REGIONS: RegionCode[] = ['ZA', 'US', 'GB', 'EU', 'AU'];
const CATEGORIES: Array<{ id: 'all' | ProductCategory; label: string }> = [
  { id: 'all', label: 'All Hardware' },
  { id: 'component', label: 'PC Components' },
  { id: 'laptop', label: 'Workstations' },
  { id: 'phone', label: 'Flagship Phones' },
  { id: 'console', label: 'Handhelds' },
];

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [calmMode, setCalmMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('pycentric_calm_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [region, setRegion] = useState<RegionCode>('ZA');
  const [category, setCategory] = useState<'all' | ProductCategory>('all');
  const [query, setQuery] = useState('');
  const [frontRadiator, setFrontRadiator] = useState(false);

  const defaultSelection = useMemo<PcBuildSelection>(() => {
    const findByType = (t: string) =>
      INITIAL_CATALOGUE.find((p) => p.componentType === t)?.id;
    return {
      name: 'PyCentric Sovereign Workstation',
      cpuId: findByType('CPU'),
      gpuId: findByType('GPU'),
      motherboardId: findByType('Motherboard'),
      ramId: findByType('RAM'),
      psuId: findByType('PSU'),
      caseId: findByType('Case'),
    };
  }, []);

  const [selection, setSelection] = useState<PcBuildSelection>(defaultSelection);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.calm = calmMode ? 'true' : 'false';
    try {
      window.localStorage.setItem('pycentric_calm_mode', String(calmMode));
    } catch {
      // ignore storage errors
    }
  }, [calmMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INITIAL_CATALOGUE.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.architecture.toLowerCase().includes(q) ||
        (item.componentType?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [category, query]);

  const buildHealth = useMemo(
    () => calculateBuildHealth(selection, INITIAL_CATALOGUE, { frontRadiatorInstalled: frontRadiator }),
    [selection, frontRadiator],
  );

  const selectedParts = useMemo(() => {
    const ids = [
      selection.cpuId,
      selection.gpuId,
      selection.motherboardId,
      selection.ramId,
      selection.psuId,
      selection.caseId,
      selection.storageId,
    ].filter((v): v is string => Boolean(v));
    return ids
      .map((id) => INITIAL_CATALOGUE.find((p) => p.id === id))
      .filter((p): p is HardwareProduct => Boolean(p));
  }, [selection]);

  const totalUsdCents = useMemo(
    () => selectedParts.reduce((sum, p) => sum + p.msrpCents, 0n),
    [selectedParts],
  );

  const assignToSlot = (item: HardwareProduct) => {
    const map: Record<string, keyof Omit<PcBuildSelection, 'name'>> = {
      CPU: 'cpuId',
      GPU: 'gpuId',
      Motherboard: 'motherboardId',
      RAM: 'ramId',
      PSU: 'psuId',
      Case: 'caseId',
      Storage: 'storageId',
    };
    const slot = item.componentType ? map[item.componentType] : undefined;
    if (!slot) return;
    setSelection((prev) => ({ ...prev, [slot]: item.id }));
    trackCookielessEvent('siliconindex', 'select_component');
  };

  return (
    <>
      <header className="si-header">
        <div className="si-header-inner">
          <div className="si-brand">
            <div className="si-logo" aria-hidden="true">SI</div>
            <div>
              <h1 className="si-title">SiliconIndex</h1>
              <p className="si-subtitle">Hardware Compatibility, Thermal Ceiling &amp; Multi-Region BigInt Pricing</p>
            </div>
          </div>
          <div className="si-controls">
            <label>
              <span className="sr-only">Region</span>
              <select
                aria-label="Pricing region"
                className="si-select"
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>Region: {r}</option>
                ))}
              </select>
            </label>
            <select
              aria-label="Theme mode"
              className="si-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
            >
              <option value="light">Light Theme</option>
              <option value="dark">Dark Theme</option>
              <option value="contrast">High-Glare Contrast</option>
            </select>
            <button
              type="button"
              className="si-select"
              style={{ cursor: 'pointer', fontWeight: 600 }}
              onClick={() => setCalmMode((prev) => !prev)}
              aria-pressed={calmMode}
            >
              {calmMode ? 'Calm: On' : 'Calm'}
            </button>
          </div>
        </div>
      </header>

      <main className="si-main">
        <section className="si-kpis" aria-label="Build summary metrics">
          <div className="card">
            <div className="kpi-label">Build Health Grade</div>
            <div className="kpi-val">{buildHealth.grade} ({buildHealth.overallScore}/100)</div>
            <div className="kpi-sub">{buildHealth.headline}</div>
          </div>
          <div className="card">
            <div className="kpi-label">Estimated Build Total ({region})</div>
            <div className="kpi-val">{formatRegionalCurrency(totalUsdCents, region)}</div>
            <div className="kpi-sub">{selectedParts.length} components selected (bigint cents)</div>
          </div>
          <div className="card">
            <div className="kpi-label">Estimated Wall Draw</div>
            <div className="kpi-val">
              {buildHealth.estimatedWallDrawWatts != null ? `${buildHealth.estimatedWallDrawWatts} W` : 'N/A'}
            </div>
            <div className="kpi-sub">
              PSU efficiency: {buildHealth.estimatedPsuEfficiencyPct != null ? `${buildHealth.estimatedPsuEfficiencyPct}%` : 'Pending PSU'}
            </div>
          </div>
          <div className="card">
            <div className="kpi-label">Catalogue &amp; Benchmarks</div>
            <div className="kpi-val">{INITIAL_CATALOGUE.length} SKUs</div>
            <div className="kpi-sub">{INITIAL_BENCHMARKS.length} verified benchmark runs</div>
          </div>
        </section>

        <section className="si-grid">
          <div className="card">
            <div className="si-tabs" role="group" aria-label="Hardware categories">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="si-tab"
                  aria-pressed={category === c.id}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div style={{ marginBottom: '1rem' }}>
              <input
                type="search"
                className="si-input"
                style={{ width: '100%' }}
                placeholder="Search by model, brand, architecture, or component type..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search hardware catalogue"
              />
            </div>
            <div className="si-list">
              {filtered.map((item) => (
                <article key={item.id} className="si-item">
                  <div>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                      <span className="si-badge">{item.componentType ?? item.category}</span>
                      <span className="si-meta">{item.brand} | {item.releaseQuarter}</span>
                    </div>
                    <h3>{item.name}</h3>
                    <div className="si-meta">{item.architecture} ({item.processNode}) - {item.tagline}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
                    <div className="si-price">{formatRegionalCurrency(item.msrpCents, region)}</div>
                    {item.componentType ? (
                      <button type="button" className="si-btn" onClick={() => assignToSlot(item)}>
                        Add to Build
                      </button>
                    ) : (
                      <span className="si-meta">Score {item.baselineScore}/1000</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>

          <aside className="card">
            <h2 style={{ marginTop: 0 }}>PC Build Compatibility &amp; Thermal Audit</h2>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <input
                type="checkbox"
                checked={frontRadiator}
                onChange={(e) => setFrontRadiator(e.target.checked)}
              />
              <span>Front AIO radiator installed (-30mm GPU clearance)</span>
            </label>

            <div>
              {selectedParts.map((part) => (
                <div key={part.id} className="si-slot-row">
                  <div>
                    <strong>{part.componentType}</strong>: {part.name}
                    <div className="si-meta">
                      {part.compatibility.tdpWatts ? `TDP ${part.compatibility.tdpWatts}W` : ''}
                      {part.compatibility.psuWattage ? `Rated ${part.compatibility.psuWattage}W` : ''}
                      {part.compatibility.gpuLengthMm ? ` | Length ${part.compatibility.gpuLengthMm}mm` : ''}
                    </div>
                  </div>
                  <div className="si-price">{formatRegionalCurrency(part.msrpCents, region)}</div>
                </div>
              ))}
            </div>

            <h3 style={{ marginTop: '1.25rem' }}>Health Pillars</h3>
            <div className="si-list">
              <div className="si-item">
                <span>Compatibility</span>
                <span className="si-pill-ok">{buildHealth.pillars.compatibility.score}/100 ({buildHealth.pillars.compatibility.status})</span>
              </div>
              <div className="si-item">
                <span>Thermal &amp; Clearance</span>
                <span className="si-pill-warn">{buildHealth.pillars.thermalClearance.score}/100 ({buildHealth.pillars.thermalClearance.status})</span>
              </div>
              <div className="si-item">
                <span>Power Efficiency</span>
                <span className="si-pill-ok">{buildHealth.pillars.powerEfficiency.score}/100 ({buildHealth.pillars.powerEfficiency.status})</span>
              </div>
            </div>

            {buildHealth.recommendations.length > 0 && (
              <>
                <h3 style={{ marginTop: '1.25rem' }}>Engineering Notes</h3>
                <ul>
                  {buildHealth.recommendations.map((rec, idx) => (
                    <li key={idx} className="si-meta" style={{ marginBottom: '0.35rem' }}>{rec}</li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </section>
      </main>
    </>
  );
}
