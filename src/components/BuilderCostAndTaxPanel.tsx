import React, { useMemo, useState } from 'react';
import {
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import {
  calculateBuildTotalCostWithTax,
  US_STATE_TAX_PROFILES,
  UsTaxProfileId,
} from '../utils/builderCostAndSearch';
import { convertUsdToRegion, formatLocalAmount } from '../utils/regions';
import { StoreLogo } from './StoreLogo';
import {
  Calculator,
  Globe2,
  Receipt,
  TrendingDown,
} from 'lucide-react';

interface BuilderCostAndTaxPanelProps {
  activeBuild: PcBuildSelection;
  products: HardwareProduct[];
  region: RegionCode;
  onChangeRegion?: (region: RegionCode) => void;
}

export const BuilderCostAndTaxPanel: React.FC<BuilderCostAndTaxPanelProps> = ({
  activeBuild,
  products,
  region,
  onChangeRegion,
}) => {
  const [usTaxProfileId, setUsTaxProfileId] = useState<UsTaxProfileId>('US-NY');
  const [showGlobalMatrix, setShowGlobalMatrix] = useState<boolean>(true);

  const report = useMemo(
    () =>
      calculateBuildTotalCostWithTax(
        activeBuild,
        products,
        region,
        usTaxProfileId
      ),
    [activeBuild, products, region, usTaxProfileId]
  );

  const localizedMsrpSavings = useMemo(
    () =>
      formatLocalAmount(
        convertUsdToRegion(report.msrpSavingsUsd, region),
        region
      ),
    [report.msrpSavingsUsd, region]
  );

  const localizedArbitrageSavings = useMemo(
    () =>
      formatLocalAmount(
        convertUsdToRegion(report.retailerArbitrageSavingsUsd, region),
        region
      ),
    [report.retailerArbitrageSavingsUsd, region]
  );

  return (
    <div
      data-testid="builder-cost-and-tax-panel"
      className="glass-surface rounded-[28px] p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Total Build Cost &amp; Regional Sales Tax Calculator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aggregates lowest live retailer offers per component and models regional sales tax / VAT impact
            </p>
          </div>
        </div>

        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {report.installedSlotCount}/6 Components Priced · {report.uniqueRetailers.length} Best Retailers
        </span>
      </div>

      {/* US State Sales Tax Jurisdiction Selector (when US region active or for US comparison) */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label
            htmlFor="us-tax-profile-select"
            className="text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            US State Sales Tax Jurisdiction Profile
          </label>
          <select
            id="us-tax-profile-select"
            data-testid="us-tax-profile-select"
            value={usTaxProfileId}
            onChange={(e) => setUsTaxProfileId(e.target.value as UsTaxProfileId)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {US_STATE_TAX_PROFILES.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.label}
              </option>
            ))}
          </select>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          {
            US_STATE_TAX_PROFILES.find((p) => p.id === usTaxProfileId)
              ?.description
          }
        </p>
      </div>

      {/* Primary Cost + Tax + Grand Total Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
            Lowest-Retailer Pre-Tax
          </div>
          <div
            data-testid="cost-pretax-subtotal"
            className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white"
          >
            {report.preTaxFormatted}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {report.shippingTotalUsd === 0
              ? 'Free shipping across all offers'
              : `Includes $${report.shippingTotalUsd} shipping`}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
            Regional Tax ({report.activeTaxRatePct}%)
          </div>
          <div
            data-testid="cost-estimated-tax"
            className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400"
          >
            {report.activeTaxMode === 'additive' ? '+' : 'Incl. '}
            {report.estimatedTaxFormatted}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {report.activeTaxLabel}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
          <div className="text-[11px] font-mono uppercase text-emerald-700 dark:text-emerald-300">
            Estimated Grand Total
          </div>
          <div
            data-testid="cost-grand-total"
            className="mt-1 font-mono text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300"
          >
            {report.grandTotalFormatted}
          </div>
          <div
            data-testid="cost-total-savings"
            className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
          >
            <TrendingDown className="h-3 w-3 shrink-0" />
            Save {localizedMsrpSavings} vs MSRP ({localizedArbitrageSavings} store spread)
          </div>
        </div>
      </div>

      {/* Per-Component Lowest Retailer Line Items */}
      <div className="mt-5">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Calculator className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
            Component Lowest-Retailer Routing Breakdown
          </span>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Best Offer + Shipping
          </span>
        </div>

        <div className="divide-y divide-slate-200/70 rounded-2xl border border-slate-200/80 bg-white/70 dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-950/60">
          {report.lineItems.map((item) => (
            <div
              key={`${item.slot}-${item.productId}`}
              data-testid={`cost-line-item-${item.slot}`}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono uppercase font-semibold text-blue-600 dark:text-sky-400">
                    {item.slot}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                    <StoreLogo storeName={item.lowestRetailer} size="xs" />
                    {item.lowestRetailer}
                  </span>
                </div>
                <div className="mt-0.5 truncate font-semibold text-slate-900 dark:text-slate-100">
                  {item.productName}
                </div>
              </div>

              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="font-bold text-slate-900 dark:text-white">
                  {item.localizedPriceFormatted}
                </div>
                {item.msrpSavingsUsd > 0 && (
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                    -${item.msrpSavingsUsd} vs MSRP
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Global Regional Sales Tax & VAT Comparison Matrix */}
      <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Globe2 className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
            Regional Sales Tax &amp; VAT Impact Comparison
          </div>
          <button
            type="button"
            data-testid="toggle-regional-tax-matrix"
            onClick={() => setShowGlobalMatrix((prev) => !prev)}
            className="text-xs font-medium text-blue-600 hover:underline dark:text-sky-400"
          >
            {showGlobalMatrix ? 'Hide Matrix' : 'Show Matrix'}
          </button>
        </div>

        {showGlobalMatrix && (
          <div
            data-testid="regional-tax-impact-matrix"
            className="mt-2.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/70 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 text-[11px] font-mono uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-3 py-2">Market Region</th>
                  <th className="px-3 py-2">Tax Rate</th>
                  <th className="px-3 py-2 text-right">Pre-Tax</th>
                  <th className="px-3 py-2 text-right">Tax Impact</th>
                  <th className="px-3 py-2 text-right">Grand Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums dark:divide-slate-800/70">
                {report.regionalTaxImpacts.map((row) => {
                  const isCurrent = row.regionCode === region;
                  return (
                    <tr
                      key={row.regionCode}
                      data-testid={`regional-tax-row-${row.regionCode}`}
                      onClick={() => onChangeRegion?.(row.regionCode)}
                      className={`transition-colors ${
                        onChangeRegion ? 'cursor-pointer' : ''
                      } ${
                        isCurrent
                          ? 'bg-blue-50/80 font-semibold text-slate-900 dark:bg-sky-500/10 dark:text-white'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900/50'
                      }`}
                    >
                      <td className="px-3 py-2 font-sans">
                        <span className="font-medium">{row.regionName}</span>
                      </td>
                      <td className="px-3 py-2 text-[11px] text-amber-600 dark:text-amber-400">
                        {row.effectiveTaxRatePct}% ({row.taxMode})
                      </td>
                      <td className="px-3 py-2 text-right">{row.preTaxLocalFormatted}</td>
                      <td className="px-3 py-2 text-right text-amber-600 dark:text-amber-400">
                        {row.estimatedTaxLocalFormatted}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {row.grandTotalLocalFormatted}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
