import { X } from 'lucide-react';
import type { HardwareProduct, RegionCode } from '../types/hardware';
import { formatCurrency, getBestOffer } from '../utils/pricing';
import { findProductSpecValue } from '../utils/recentHistory';
import { localizeRetailerName } from '../utils/regions';
import {
  evaluateLaptopUpgradability,
  getBrandTrustProfile,
  getRetailerTrustProfile,
  getTrustBadgeToneClass,
} from '../utils/trustAndUpgradability';

interface CompareModalProps {
  products: HardwareProduct[];
  region: RegionCode;
  onClose: () => void;
  onRemove: (id: string) => void;
  onClearAll?: () => void;
  onOpenProduct: (id: string) => void;
}

export function CompareModal({
  products,
  region,
  onClose,
  onRemove,
  onClearAll,
  onOpenProduct,
}: CompareModalProps) {
  if (products.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Hardware Specification Comparison"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Side-by-Side Hardware Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparing {products.length} selected items with live landed pricing and silicon specs
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onClearAll && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison dialog"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-auto p-6">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="w-40 pb-4 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Metric
                </th>
                {products.map((item) => (
                  <th key={item.id} className="pb-4 pr-4 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenProduct(item.id);
                          }}
                          className="text-left text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {item.name}
                        </button>
                        <div className="mt-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                          {item.brand} · {item.releaseQuarter}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        aria-label={`Remove ${item.name} from comparison`}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Best Live Price
                </td>
                {products.map((item) => {
                  const best = getBestOffer(item);
                  return (
                    <td key={item.id} className="py-3 pr-4 font-mono tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(best.totalPrice, region)}
                      </span>
                      <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                        {localizeRetailerName(best.retailer, region)}
                      </span>
                    </td>
                  );
                })}
              </tr>
              <tr data-testid="compare-row-brand-trust">
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Brand Trust Index
                </td>
                {products.map((item) => {
                  const brandTrust = getBrandTrustProfile(item.brand);
                  return (
                    <td key={item.id} className="py-3 pr-4 font-mono text-xs tabular-nums">
                      <span className={`font-semibold ${getTrustBadgeToneClass(brandTrust.trustIndex)}`}>
                        {brandTrust.trustIndex}/100 ({brandTrust.ratingOutOf5}★)
                      </span>
                      <span className="ml-2 font-sans text-[11px] text-slate-500 dark:text-slate-400">
                        {brandTrust.warrantyHonorPct}% RMA honor
                      </span>
                    </td>
                  );
                })}
              </tr>
              <tr data-testid="compare-row-retailer-trust">
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Best Retailer Trust
                </td>
                {products.map((item) => {
                  const best = getBestOffer(item);
                  const storeName = localizeRetailerName(best.retailer, region);
                  const retailerTrust = getRetailerTrustProfile(storeName);
                  return (
                    <td key={item.id} className="py-3 pr-4 font-mono text-xs tabular-nums">
                      <span className={`font-semibold ${getTrustBadgeToneClass(retailerTrust.trustIndex)}`}>
                        {retailerTrust.trustIndex}/100 ({retailerTrust.ratingOutOf5}★)
                      </span>
                      <span className="ml-2 font-sans text-[11px] text-slate-500 dark:text-slate-400">
                        {storeName} · {retailerTrust.returnWindowDays}d return
                      </span>
                    </td>
                  );
                })}
              </tr>
              {products.some((p) => p.category === 'laptop') && (
                <tr data-testid="compare-row-laptop-upgradability">
                  <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Laptop Upgradability
                  </td>
                  {products.map((item) => {
                    const upg = evaluateLaptopUpgradability(item);
                    return (
                      <td key={item.id} className="py-3 pr-4 font-mono text-xs tabular-nums">
                        {upg ? (
                          <div>
                            <span
                              className={`font-semibold ${
                                upg.tone === 'emerald'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : upg.tone === 'amber'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {upg.score}/100 ({upg.scoreOutOf10}/10)
                            </span>
                            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                              {upg.grade} · {upg.shortLabel}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">N/A (Desktop/Device)</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              )}
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  MSRP vs Current
                </td>
                {products.map((item) => {
                  const best = getBestOffer(item);
                  return (
                    <td key={item.id} className="py-3 pr-4 font-mono text-xs tabular-nums">
                      <span className="text-slate-600 dark:text-slate-300">
                        {formatCurrency(item.msrp, region)}
                      </span>
                      <span
                        className={`ml-2 ${
                          best.msrpDelta <= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        ({best.msrpDeltaPct > 0 ? `+${best.msrpDeltaPct}%` : `${best.msrpDeltaPct}%`})
                      </span>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Architecture
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 text-slate-800 dark:text-slate-200">
                    {item.architecture}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Process / Build
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {item.processNode}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Power / TDP
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {item.compatibility.tdpWatts
                      ? `${item.compatibility.tdpWatts} W`
                      : item.compatibility.psuWattage
                      ? `${item.compatibility.psuWattage} W Capacity`
                      : 'N/A'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Memory Standard
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {item.compatibility.memoryType ?? '-'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  GPU
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {findProductSpecValue(item, ['GPU', 'Graphics', 'Integrated GPU', 'GPU Support']) ?? '-'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  NPU / AI Engine
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {findProductSpecValue(item, ['NPU / AI Engine', 'NPU', 'Neural Engine']) ?? '-'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  CPU Profiles
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {findProductSpecValue(item, ['CPU Profiles', 'CPU OC Profiles', 'BIOS / Power Profiles', 'Profiles', 'Operating Profiles']) ?? '-'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Cooling Fans
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {findProductSpecValue(item, ['Cooling Fans', 'Recommended Cooling']) ?? '-'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Key Highlights
                </td>
                {products.map((item) => (
                  <td key={item.id} className="py-3 pr-4 text-xs text-slate-700 dark:text-slate-300">
                    <ul className="space-y-1">
                      {item.keyHighlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
