import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bell, BellOff, BellRing, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { HardwareProduct, PriceAlert, RegionCode } from '../types/hardware';
import {
  evaluatePriceAlerts,
  formatCurrency,
  getBestOffer,
} from '../utils/pricing';
import {
  convertRegionToUsd,
  convertUsdToRegion,
  getRegionConfig,
  localizeRetailerName,
} from '../utils/regions';

interface PriceAlertsViewProps {
  products: HardwareProduct[];
  alerts: PriceAlert[];
  region: RegionCode;
  isRefreshingPrices: boolean;
  onAddOrUpdateAlert: (productId: string, targetPrice: number) => void;
  onToggleAlertActive: (alertId: string) => void;
  onDeleteAlert: (alertId: string) => void;
  onRefreshPrices: () => void;
  onSelectProduct: (productId: string) => void;
}

export function PriceAlertsView({
  products,
  alerts,
  region,
  isRefreshingPrices,
  onAddOrUpdateAlert,
  onToggleAlertActive,
  onDeleteAlert,
  onRefreshPrices,
  onSelectProduct,
}: PriceAlertsViewProps) {
  const regionCfg = getRegionConfig(region);
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id ?? '');
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId]
  );
  const currentForSelected = selectedProduct
    ? getBestOffer(selectedProduct).totalPrice
    : 0;

  const [targetInput, setTargetInput] = useState(
    String(convertUsdToRegion(Math.max(50, Math.round(currentForSelected * 0.93)), region))
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setTargetInput(
      String(convertUsdToRegion(Math.max(50, Math.round(currentForSelected * 0.93)), region))
    );
  }, [region, selectedProductId, currentForSelected]);

  const evaluated = useMemo(
    () => evaluatePriceAlerts(alerts, products),
    [alerts, products]
  );
  const triggeredCount = evaluated.filter((e) => e.isTriggered).length;
  const maxLocalTarget = convertUsdToRegion(25000, region);

  const handleProductChange = (newId: string) => {
    setSelectedProductId(newId);
    const prod = products.find((p) => p.id === newId);
    if (prod) {
      const best = getBestOffer(prod).totalPrice;
      setTargetInput(
        String(convertUsdToRegion(Math.max(50, Math.round(best * 0.93)), region))
      );
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(targetInput);
    if (!selectedProductId || !Number.isFinite(parsed) || parsed <= 0 || parsed > maxLocalTarget) {
      setErrorMsg(`Enter a valid positive target price in ${regionCfg.currencyCode}.`);
      return;
    }
    setErrorMsg(null);
    onAddOrUpdateAlert(selectedProductId, convertRegionToUsd(parsed, region));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            Price Drop Alerts
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Monitor live retailer swings against your target thresholds and sync watchlists across devices.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshPrices}
          disabled={isRefreshingPrices}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
          {isRefreshingPrices ? 'Checking Retailers...' : 'Check Market Drops Now'}
        </button>
      </div>

      {/* Triggered summary banner */}
      {triggeredCount > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-600/30 bg-emerald-50/70 px-5 py-3.5 dark:border-emerald-500/30 dark:bg-emerald-950/30"
          role="status"
        >
          <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-900 dark:text-emerald-200">
            <BellRing className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              {triggeredCount} tracked {triggeredCount === 1 ? 'item has' : 'items have'} reached or dropped below your target price.
            </span>
          </div>
        </div>
      )}

      {/* Add Alert Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Track a Hardware Item
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
          <div>
            <label
              htmlFor="alert-product-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Product (Current Best Landed Price)
            </label>
            <select
              id="alert-product-select"
              value={selectedProductId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatCurrency(getBestOffer(p).totalPrice, region)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="alert-target-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Target Price ({regionCfg.currencyCode})
            </label>
            <input
              id="alert-target-input"
              type="number"
              min={1}
              max={maxLocalTarget}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Alert
          </button>
        </div>

        {errorMsg && (
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
            {errorMsg}
          </p>
        )}
      </form>

      {/* Active Alerts List */}
      {evaluated.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <Bell className="mx-auto h-7 w-7 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No items tracked yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Add a target price above or click Track on any catalogue item to monitor live price drops.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-5 py-3 font-medium">Tracked Hardware</th>
                  <th className="px-4 py-3 text-right font-medium">Current Best</th>
                  <th className="px-4 py-3 text-right font-medium">Your Target</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {evaluated.map((row) => (
                  <tr key={row.alert.id}>
                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(row.product.id)}
                        className="font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {row.product.name}
                      </button>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Best offer at {localizeRetailerName(row.bestRetailer, region)} · MSRP {formatCurrency(row.product.msrp, region)}
                      </div>
                    </td>

                    <td className="px-4 py-4 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {formatCurrency(row.currentBest, region)}
                    </td>

                    <td className="px-4 py-4 text-right font-mono font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                      {formatCurrency(row.alert.targetPrice, region)}
                    </td>

                    <td className="px-4 py-4 text-xs font-medium">
                      {!row.alert.active ? (
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <BellOff className="h-3.5 w-3.5" />
                          Paused
                        </span>
                      ) : row.isTriggered ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                          <BellRing className="h-3.5 w-3.5" />
                          Target Hit ({row.deltaFromTarget === 0 ? 'exact match' : `${formatCurrency(Math.abs(row.deltaFromTarget), region)} under`})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                          <Bell className="h-3.5 w-3.5" />
                          Watching ({formatCurrency(row.deltaFromTarget, region)} away)
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleAlertActive(row.alert.id)}
                          aria-label={
                            row.alert.active
                              ? `Pause alert for ${row.product.name}`
                              : `Resume alert for ${row.product.name}`
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {row.alert.active ? 'Pause' : 'Resume'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAlert(row.alert.id)}
                          aria-label={`Delete alert for ${row.product.name}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-700 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
