import { useMemo, useState, type FormEvent } from 'react';
import { ArrowUp, CheckCircle2, Plus } from 'lucide-react';
import type { BenchmarkEntry, HardwareProduct } from '../types/hardware';
import type { CreateBenchmarkPayload } from '../services/api';
import { GpuFpsScatterPlot } from './GpuFpsScatterPlot';

interface BenchmarksViewProps {
  products: HardwareProduct[];
  benchmarks: BenchmarkEntry[];
  defaultProductId?: string;
  userHandle: string;
  onSubmitBenchmark: (payload: CreateBenchmarkPayload) => Promise<void>;
  onUpvote: (id: string) => void;
  onSelectProduct: (id: string) => void;
}

const SUITES: Array<'all' | BenchmarkEntry['suite']> = [
  'all',
  'Cinebench R24 Multi',
  '3DMark Steel Nomad',
  'Geekbench 6 Multi',
  '4K Ultra Avg FPS',
  'LLM Inference (Llama-3 8B tok/s)',
  'AI Image Gen (UL Procyon AI)',
];

export function BenchmarksView({
  products,
  benchmarks,
  defaultProductId,
  userHandle,
  onSubmitBenchmark,
  onUpvote,
  onSelectProduct,
}: BenchmarksViewProps) {
  const [selectedSuite, setSelectedSuite] = useState<'all' | BenchmarkEntry['suite']>('all');
  const [showForm, setShowForm] = useState(Boolean(defaultProductId));
  const [productId, setProductId] = useState(defaultProductId || products[0]?.id || '');
  const [suite, setSuite] = useState<BenchmarkEntry['suite']>('Cinebench R24 Multi');
  const [score, setScore] = useState('');
  const [peakTempC, setPeakTempC] = useState('');
  const [powerDrawW, setPowerDrawW] = useState('');
  const [noiseDba, setNoiseDba] = useState('34');
  const [driverOrBios, setDriverOrBios] = useState('');
  const [configNote, setConfigNote] = useState('');
  const [submittedBy, setSubmittedBy] = useState(userHandle);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const visibleBenchmarks = useMemo(() => {
    const filtered =
      selectedSuite === 'all'
        ? benchmarks
        : benchmarks.filter((b) => b.suite === selectedSuite);
    return [...filtered].sort((a, b) => b.score - a.score);
  }, [benchmarks, selectedSuite]);

  const maxScoreBySuite = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of benchmarks) {
      const prev = map.get(b.suite) ?? 0;
      if (b.score > prev) map.set(b.suite, b.score);
    }
    return map;
  }, [benchmarks]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedScore = Number(score);
    const parsedTemp = Number(peakTempC);
    const parsedPower = Number(powerDrawW);
    const parsedNoise = Number(noiseDba || 0);

    if (!productId) {
      setErrorMsg('Select a hardware device to benchmark.');
      return;
    }
    if (!Number.isFinite(parsedScore) || parsedScore <= 0) {
      setErrorMsg('Enter a valid positive benchmark score.');
      return;
    }
    if (!Number.isFinite(parsedTemp) || parsedTemp < 15 || parsedTemp > 125) {
      setErrorMsg('Enter peak temperature between 15°C and 125°C.');
      return;
    }
    if (!Number.isFinite(parsedPower) || parsedPower < 1 || parsedPower > 2000) {
      setErrorMsg('Enter power draw between 1W and 2000W.');
      return;
    }
    if (!configNote.trim()) {
      setErrorMsg('Describe your cooling, RAM, or power profile configuration.');
      return;
    }
    if (!submittedBy.trim()) {
      setErrorMsg('Enter your contributor handle.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitBenchmark({
        productId,
        suite,
        score: parsedScore,
        peakTempC: parsedTemp,
        powerDrawW: parsedPower,
        noiseDba: parsedNoise,
        configNote: configNote.trim(),
        driverOrBios: driverOrBios.trim() || 'Stock Firmware',
        submittedBy: submittedBy.trim(),
      });
      setScore('');
      setPeakTempC('');
      setPowerDrawW('');
      setConfigNote('');
      setDriverOrBios('');
      setSuccessMsg('Benchmark run recorded and synced to the community leaderboard.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit benchmark.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            Community Performance Benchmarks
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            User-submitted synthetic and real-world runs paired with peak thermals, wall power draw, and acoustic measurements.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Hide Submission Form' : 'Submit Benchmark Run'}
        </button>
      </div>

      {/* Submission Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Log a Hardware Benchmark Run
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="bm-product"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Hardware Device
              </label>
              <select
                id="bm-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bm-suite"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Benchmark Suite
              </label>
              <select
                id="bm-suite"
                value={suite}
                onChange={(e) => setSuite(e.target.value as BenchmarkEntry['suite'])}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="Cinebench R24 Multi">Cinebench R24 Multi (pts)</option>
                <option value="Cinebench R24 Single">Cinebench R24 Single (pts)</option>
                <option value="3DMark Steel Nomad">3DMark Steel Nomad (pts)</option>
                <option value="Geekbench 6 Multi">Geekbench 6 Multi (pts)</option>
                <option value="4K Ultra Avg FPS">4K Ultra Avg FPS (fps)</option>
                <option value="LLM Inference (Llama-3 8B tok/s)">LLM Inference (Llama-3 8B tok/s)</option>
                <option value="AI Image Gen (UL Procyon AI)">AI Image Gen (UL Procyon AI pts)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="bm-score"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Score (
                {suite === '4K Ultra Avg FPS'
                  ? 'FPS'
                  : suite === 'LLM Inference (Llama-3 8B tok/s)'
                  ? 'tok/s'
                  : 'Points'}
                )
              </label>
              <input
                id="bm-score"
                type="number"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder="e.g. 2450"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="bm-temp"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Peak Temperature (°C)
              </label>
              <input
                id="bm-temp"
                type="number"
                value={peakTempC}
                onChange={(e) => setPeakTempC(e.target.value)}
                placeholder="e.g. 78"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="bm-power"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Package Power Draw (W)
              </label>
              <input
                id="bm-power"
                type="number"
                value={powerDrawW}
                onChange={(e) => setPowerDrawW(e.target.value)}
                placeholder="e.g. 185"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="bm-noise"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Acoustic Level (dBA)
              </label>
              <input
                id="bm-noise"
                type="number"
                step="0.1"
                value={noiseDba}
                onChange={(e) => setNoiseDba(e.target.value)}
                placeholder="e.g. 34.5"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="bm-driver"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Driver / BIOS / OS Version
              </label>
              <input
                id="bm-driver"
                type="text"
                value={driverOrBios}
                onChange={(e) => setDriverOrBios(e.target.value)}
                placeholder="e.g. AGESA 1.2.0.3a"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="bm-handle"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Your Handle
              </label>
              <input
                id="bm-handle"
                type="text"
                value={submittedBy}
                onChange={(e) => setSubmittedBy(e.target.value)}
                placeholder="e.g. alex.dev"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="bm-config"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Cooling &amp; Tuning Notes
              </label>
              <input
                id="bm-config"
                type="text"
                value={configNote}
                onChange={(e) => setConfigNote(e.target.value)}
                placeholder="e.g. 360mm AIO, -20mV undervolt, 21°C room"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {successMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {submitting ? 'Publishing...' : 'Publish Benchmark'}
            </button>
          </div>
        </form>
      )}

      {/* Interactive D3 GPU FPS vs Resolution & Power Scatter Plot */}
      <GpuFpsScatterPlot
        benchmarks={benchmarks}
        products={products}
        onSelectProduct={onSelectProduct}
      />

      {/* Suite Filter Tabs */}
      <div
        className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-900"
        role="tablist"
        aria-label="Filter benchmarks by suite"
      >
        {SUITES.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={selectedSuite === s}
            onClick={() => setSelectedSuite(s)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedSuite === s
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {s === 'all' ? 'All Suites' : s}
          </button>
        ))}
      </div>

      {/* Benchmark Leaderboard Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3 font-medium">Hardware &amp; Configuration</th>
                <th className="px-4 py-3 font-medium">Suite</th>
                <th className="px-4 py-3 font-medium">Relative Score</th>
                <th className="px-4 py-3 text-right font-medium">Thermals / Power</th>
                <th className="px-5 py-3 text-right font-medium">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleBenchmarks.map((entry) => {
                const product = productMap.get(entry.productId);
                const maxForSuite = maxScoreBySuite.get(entry.suite) || entry.score;
                const pct = Math.max(8, Math.min(100, Math.round((entry.score / maxForSuite) * 100)));

                return (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(entry.productId)}
                          className="font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {product?.name ?? entry.productId}
                        </button>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {entry.configNote}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                        <span>{entry.driverOrBios}</span>
                        <span aria-hidden="true">·</span>
                        <span>by {entry.submittedBy}</span>
                        {entry.verified && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              Verified Run
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {entry.suite}
                    </td>

                    <td className="w-56 px-4 py-4">
                      <div className="flex items-baseline justify-between font-mono text-xs tabular-nums">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-50">
                          {entry.score.toLocaleString()} {entry.unit}
                        </span>
                        <span className="text-slate-400">{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>

                    <td className="px-4 py-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      <div>
                        {entry.peakTempC}°C · {entry.powerDrawW}W
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {entry.noiseDba > 0 ? `${entry.noiseDba} dBA` : 'Silent / Mobile'}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => onUpvote(entry.id)}
                        aria-label={`Upvote benchmark by ${entry.submittedBy}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-700 tabular-nums hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-blue-400 dark:hover:text-blue-400"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        {entry.upvotes}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
