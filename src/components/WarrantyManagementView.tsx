import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Edit3,
  FileDown,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type {
  HardwareProduct,
  HardwareWarrantyRecord,
  RegionCode,
  WarrantyStatus,
} from '../types/hardware';
import {
  calculateTotalWarrantyMonths,
  computeWarrantyExpirationDate,
  evaluateWarrantyRecord,
  formatReadableDate,
  getProductCategoryBadgeLabel,
  getRecommendedWarrantyMonths,
  getStoresForRegion,
  getStoreWarrantyOptions,
  getTodayIsoDate,
  MANUFACTURER_STANDARD_PLAN,
  summarizeWarranties,
  validateWarrantyInput,
  WARRANTY_TERM_OPTIONS,
} from '../utils/warranty';
import { downloadActiveWarrantiesPdf } from '../utils/warrantyPdf';
import { getBestOffer } from '../utils/pricing';
import { localizeRetailerName } from '../utils/regions';
import { StoreLogo } from './StoreLogo';
import { Tooltip } from './Tooltip';

interface WarrantyManagementViewProps {
  products: HardwareProduct[];
  warranties: HardwareWarrantyRecord[];
  region: RegionCode;
  userHandle: string;
  preselectedProductId?: string;
  onAddWarranty: (record: Omit<HardwareWarrantyRecord, 'id' | 'createdAt'>) => void;
  onUpdateWarranty: (id: string, updates: Omit<HardwareWarrantyRecord, 'id' | 'createdAt'>) => void;
  onDeleteWarranty: (id: string) => void;
  onSelectProduct: (productId: string) => void;
}

type StatusFilter = 'all' | WarrantyStatus;
type SortMode = 'expiring_soonest' | 'newest_purchase' | 'name_asc';

const CUSTOM_PRODUCT_VALUE = '__custom__';
const OTHER_STORE_VALUE = '__other_store__';

export function WarrantyManagementView({
  products,
  warranties,
  region,
  userHandle,
  preselectedProductId,
  onAddWarranty,
  onUpdateWarranty,
  onDeleteWarranty,
  onSelectProduct,
}: WarrantyManagementViewProps) {
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const availableStores = useMemo(() => getStoresForRegion(region), [region]);

  const resolveInitialStore = (rawStore: string): { option: string; custom: string } => {
    if (availableStores.includes(rawStore)) {
      return { option: rawStore, custom: '' };
    }
    return { option: availableStores[0] ?? OTHER_STORE_VALUE, custom: rawStore };
  };

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    preselectedProductId || products[0]?.id || CUSTOM_PRODUCT_VALUE
  );
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('Hardware');
  const [purchaseDate, setPurchaseDate] = useState(todayIso);
  const [baseWarrantyMonths, setBaseWarrantyMonths] = useState<number>(() => {
    const initialProd = products.find((p) => p.id === (preselectedProductId || products[0]?.id));
    return getRecommendedWarrantyMonths(initialProd);
  });

  const initialRetailerName = (() => {
    const initialProd = products.find((p) => p.id === (preselectedProductId || products[0]?.id));
    if (!initialProd) return availableStores[0] ?? '';
    return localizeRetailerName(getBestOffer(initialProd).retailer, region);
  })();

  const [selectedStoreOption, setSelectedStoreOption] = useState<string>(
    () => resolveInitialStore(initialRetailerName).option
  );
  const [customRetailer, setCustomRetailer] = useState<string>(
    () => resolveInitialStore(initialRetailerName).custom
  );
  const [selectedStorePlanId, setSelectedStorePlanId] = useState<string>(
    MANUFACTURER_STANDARD_PLAN.id
  );
  const [serialNumber, setSerialNumber] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  // Filter & sort state
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('expiring_soonest');

  const effectiveRetailer =
    selectedStoreOption === OTHER_STORE_VALUE ? customRetailer.trim() : selectedStoreOption;

  const storePlans = useMemo(
    () => getStoreWarrantyOptions(effectiveRetailer),
    [effectiveRetailer]
  );

  const activeStorePlan = useMemo(
    () => storePlans.find((p) => p.id === selectedStorePlanId) ?? storePlans[0],
    [storePlans, selectedStorePlanId]
  );

  const totalWarrantyMonths = useMemo(
    () => calculateTotalWarrantyMonths(baseWarrantyMonths, activeStorePlan.extraMonths),
    [baseWarrantyMonths, activeStorePlan.extraMonths]
  );

  useEffect(() => {
    if (!preselectedProductId || editingId) return;
    const prod = products.find((p) => p.id === preselectedProductId);
    if (!prod) return;
    setSelectedProductId(prod.id);
    setBaseWarrantyMonths(getRecommendedWarrantyMonths(prod));
    const localizedStore = localizeRetailerName(getBestOffer(prod).retailer, region);
    if (availableStores.includes(localizedStore)) {
      setSelectedStoreOption(localizedStore);
      setCustomRetailer('');
    } else {
      setSelectedStoreOption(OTHER_STORE_VALUE);
      setCustomRetailer(localizedStore);
    }
    setSelectedStorePlanId(MANUFACTURER_STANDARD_PLAN.id);
  }, [preselectedProductId, products, region, editingId, availableStores]);

  const evaluated = useMemo(
    () => warranties.map((record) => evaluateWarrantyRecord(record, todayIso)),
    [warranties, todayIso]
  );

  const summary = useMemo(() => summarizeWarranties(evaluated), [evaluated]);
  const activeOrExpiringCount = summary.active + summary.expiringSoon;

  const filteredWarranties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = evaluated.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.record.hardwareName.toLowerCase().includes(q) ||
        item.record.retailer.toLowerCase().includes(q) ||
        (item.record.storePlanName?.toLowerCase().includes(q) ?? false) ||
        (item.record.serialNumber?.toLowerCase().includes(q) ?? false) ||
        item.record.categoryLabel.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest_purchase') {
        return b.record.purchaseDate.localeCompare(a.record.purchaseDate);
      }
      if (sortBy === 'name_asc') {
        return a.record.hardwareName.localeCompare(b.record.hardwareName);
      }
      // expiring_soonest: non-expired soonest first, then most recently expired
      const aExpired = a.daysRemaining < 0 ? 1 : 0;
      const bExpired = b.daysRemaining < 0 ? 1 : 0;
      if (aExpired !== bExpired) return aExpired - bExpired;
      if (aExpired === 0) return a.daysRemaining - b.daysRemaining;
      return b.daysRemaining - a.daysRemaining;
    });
  }, [evaluated, statusFilter, searchQuery, sortBy]);

  const previewExpiration = useMemo(
    () => computeWarrantyExpirationDate(purchaseDate, totalWarrantyMonths),
    [purchaseDate, totalWarrantyMonths]
  );

  const handleProductSelection = (value: string) => {
    setSelectedProductId(value);
    setFormError(null);
    if (value === CUSTOM_PRODUCT_VALUE) {
      setBaseWarrantyMonths(24);
      return;
    }
    const prod = products.find((p) => p.id === value);
    if (prod) {
      setBaseWarrantyMonths(getRecommendedWarrantyMonths(prod));
      const localizedStore = localizeRetailerName(getBestOffer(prod).retailer, region);
      if (availableStores.includes(localizedStore)) {
        setSelectedStoreOption(localizedStore);
        setCustomRetailer('');
      } else {
        setSelectedStoreOption(OTHER_STORE_VALUE);
        setCustomRetailer(localizedStore);
      }
      setSelectedStorePlanId(MANUFACTURER_STANDARD_PLAN.id);
    }
  };

  const handleStoreChange = (nextStore: string) => {
    setSelectedStoreOption(nextStore);
    const nextPlans = getStoreWarrantyOptions(
      nextStore === OTHER_STORE_VALUE ? customRetailer : nextStore
    );
    if (!nextPlans.some((p) => p.id === selectedStorePlanId)) {
      setSelectedStorePlanId(MANUFACTURER_STANDARD_PLAN.id);
    }
  };

  const resetForm = () => {
    const defaultProd = products[0];
    setEditingId(null);
    setSelectedProductId(defaultProd?.id ?? CUSTOM_PRODUCT_VALUE);
    setCustomName('');
    setCustomCategory('Hardware');
    setPurchaseDate(todayIso);
    setBaseWarrantyMonths(getRecommendedWarrantyMonths(defaultProd));
    const defaultStore = defaultProd
      ? localizeRetailerName(getBestOffer(defaultProd).retailer, region)
      : availableStores[0] ?? '';
    if (availableStores.includes(defaultStore)) {
      setSelectedStoreOption(defaultStore);
      setCustomRetailer('');
    } else {
      setSelectedStoreOption(OTHER_STORE_VALUE);
      setCustomRetailer(defaultStore);
    }
    setSelectedStorePlanId(MANUFACTURER_STANDARD_PLAN.id);
    setSerialNumber('');
    setReceiptNote('');
    setFormError(null);
  };

  const handleStartEdit = (record: HardwareWarrantyRecord) => {
    setEditingId(record.id);
    if (record.productId && products.some((p) => p.id === record.productId)) {
      setSelectedProductId(record.productId);
      setCustomName('');
    } else {
      setSelectedProductId(CUSTOM_PRODUCT_VALUE);
      setCustomName(record.hardwareName);
      setCustomCategory(record.categoryLabel);
    }
    setPurchaseDate(record.purchaseDate);
    const extMonths = record.storeExtensionMonths ?? 0;
    const restoredBase = Math.max(6, record.warrantyMonths - extMonths);
    setBaseWarrantyMonths(restoredBase);

    if (availableStores.includes(record.retailer)) {
      setSelectedStoreOption(record.retailer);
      setCustomRetailer('');
    } else {
      setSelectedStoreOption(OTHER_STORE_VALUE);
      setCustomRetailer(record.retailer);
    }

    const plansForStore = getStoreWarrantyOptions(record.retailer);
    const matchedPlan = plansForStore.find((p) => p.id === record.storePlanId);
    setSelectedStorePlanId(matchedPlan?.id ?? MANUFACTURER_STANDARD_PLAN.id);

    setSerialNumber(record.serialNumber ?? '');
    setReceiptNote(record.receiptNote ?? '');
    setFormError(null);
    setFormSuccess(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportPdf = () => {
    const { filename, activeCount } = downloadActiveWarrantiesPdf(evaluated, {
      userHandle,
      region,
      generatedDateIso: todayIso,
    });
    setPdfFeedback(
      activeCount > 0
        ? `Exported ${filename} (${activeCount} active ${activeCount === 1 ? 'warranty' : 'warranties'}).`
        : `Exported ${filename} (no active warranties currently tracked).`
    );
    window.setTimeout(() => {
      setPdfFeedback(null);
    }, 4500);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormSuccess(null);

    const linkedProduct =
      selectedProductId !== CUSTOM_PRODUCT_VALUE
        ? products.find((p) => p.id === selectedProductId)
        : undefined;

    const hardwareName = linkedProduct ? linkedProduct.name : customName.trim();
    const categoryLabel = linkedProduct
      ? getProductCategoryBadgeLabel(linkedProduct)
      : customCategory.trim() || 'Hardware';

    const validationError = validateWarrantyInput({
      hardwareName,
      purchaseDate,
      warrantyMonths: totalWarrantyMonths,
      retailer: effectiveRetailer,
    });

    if (validationError) {
      setFormError(validationError);
      return;
    }

    const payload: Omit<HardwareWarrantyRecord, 'id' | 'createdAt'> = {
      productId: linkedProduct?.id,
      hardwareName,
      categoryLabel,
      retailer: effectiveRetailer,
      purchaseDate,
      warrantyMonths: totalWarrantyMonths,
      storePlanId: activeStorePlan.id,
      storePlanName: activeStorePlan.name,
      storeExtensionMonths: activeStorePlan.extraMonths,
      serialNumber: serialNumber.trim() || undefined,
      receiptNote: receiptNote.trim() || undefined,
    };

    setFormError(null);
    if (editingId) {
      onUpdateWarranty(editingId, payload);
      setFormSuccess(`Updated warranty coverage for ${hardwareName}.`);
      resetForm();
    } else {
      onAddWarranty(payload);
      setFormSuccess(`Added ${hardwareName} to your warranty vault.`);
      resetForm();
    }
  };

  const filterTabs: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: summary.total },
    { id: 'active', label: 'Active', count: summary.active },
    { id: 'expiring_soon', label: 'Expiring Soon', count: summary.expiringSoon },
    { id: 'expired', label: 'Expired', count: summary.expired },
  ];

  return (
    <div className="space-y-6" data-testid="warranty-management-view">
      {/* Header */}
      <div className="glass-surface flex flex-col justify-between gap-4 rounded-[28px] p-6 lg:flex-row lg:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <ShieldCheck className="h-4 w-4" />
            <span>User Workspace · Coverage Vault</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
            Hardware Warranty Management
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Log purchase dates, attach store protection plans, and export active coverage summaries before RMA windows close.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {summary.nextExpiring && (
            <div
              data-testid="next-expiring-callout"
              className="rounded-2xl border border-slate-200/80 bg-white/70 px-4 py-2.5 text-xs dark:border-slate-800/80 dark:bg-slate-950/55"
            >
              <div className="font-medium text-slate-500 dark:text-slate-400">
                Next Renewal / Expiry
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <StoreLogo
                  storeName={summary.nextExpiring.record.retailer}
                  size="xs"
                  testId="next-expiring-store-logo"
                />
                <span>{summary.nextExpiring.record.hardwareName}</span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-amber-700 dark:text-amber-400">
                {summary.nextExpiring.record.retailer} · {summary.nextExpiring.remainingLabel} ·{' '}
                {formatReadableDate(summary.nextExpiring.expirationDate)}
              </div>
            </div>
          )}

          <Tooltip
            content={`Download printable PDF summary of ${activeOrExpiringCount} active ${
              activeOrExpiringCount === 1 ? 'warranty' : 'warranties'
            }`}
            position="bottom"
            align="end"
          >
            <button
              type="button"
              data-testid="export-warranties-pdf-btn"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <FileDown className="h-4 w-4" />
              Export PDF ({activeOrExpiringCount})
            </button>
          </Tooltip>
        </div>
      </div>

      {pdfFeedback && (
        <div
          data-testid="pdf-export-feedback"
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          {pdfFeedback}
        </div>
      )}

      {/* 4-Metric KPI Strip */}
      <section
        aria-label="Warranty coverage overview"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        <div className="glass-surface rounded-[22px] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tracked Hardware
          </div>
          <div
            data-testid="warranty-kpi-total"
            className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50"
          >
            {summary.total}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Synced across your workspace
          </div>
        </div>

        <div className="glass-surface rounded-[22px] p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Active Coverage</span>
          </div>
          <div
            data-testid="warranty-kpi-active"
            className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400"
          >
            {summary.active}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            More than 60 days remaining
          </div>
        </div>

        <div className="glass-surface rounded-[22px] p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Expiring Soon</span>
          </div>
          <div
            data-testid="warranty-kpi-expiring"
            className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400"
          >
            {summary.expiringSoon}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Within 60-day RMA check window
          </div>
        </div>

        <div className="glass-surface rounded-[22px] p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
            <ShieldOff className="h-3.5 w-3.5" />
            <span>Expired</span>
          </div>
          <div
            data-testid="warranty-kpi-expired"
            className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-400"
          >
            {summary.expired}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Manufacturer coverage ended
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Add/Edit Form + Monitored List */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Registration / Edit Form */}
        <form
          onSubmit={handleSubmit}
          data-testid="warranty-form"
          className="glass-surface space-y-4 rounded-[26px] p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingId ? 'Edit Hardware Warranty' : 'Register Hardware Warranty'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {editingId
                  ? 'Update purchase date, store protection plan, or serial metadata.'
                  : 'Select an indexed device, store protection option, and purchase date.'}
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="warranty-product-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Hardware Item
            </label>
            <select
              id="warranty-product-select"
              value={selectedProductId}
              onChange={(e) => handleProductSelection(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
            >
              <option value={CUSTOM_PRODUCT_VALUE}>- Custom Hardware Item -</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({getProductCategoryBadgeLabel(p)})
                </option>
              ))}
            </select>
          </div>

          {selectedProductId === CUSTOM_PRODUCT_VALUE && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="warranty-custom-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Device Name
                </label>
                <input
                  id="warranty-custom-name"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. LG UltraGear 32 OLED"
                  className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="warranty-custom-category"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Type
                </label>
                <input
                  id="warranty-custom-category"
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Monitor"
                  className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="warranty-purchase-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Purchase Date
              </label>
              <input
                id="warranty-purchase-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="warranty-duration-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Base OEM Warranty
              </label>
              <select
                id="warranty-duration-select"
                value={
                  WARRANTY_TERM_OPTIONS.some((o) => o.months === baseWarrantyMonths)
                    ? String(baseWarrantyMonths)
                    : '36'
                }
                onChange={(e) => setBaseWarrantyMonths(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
              >
                {WARRANTY_TERM_OPTIONS.map((opt) => (
                  <option key={opt.months} value={opt.months}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Store & Store-Specific Warranty Options */}
          <div className="space-y-3 rounded-2xl border border-slate-200/75 bg-white/55 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/45">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Store className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>Retailer &amp; Store Warranty Option</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <StoreLogo
                  storeName={effectiveRetailer || 'Retailer'}
                  size="sm"
                  showLabel
                  testId="form-active-store-logo"
                />
              </div>
            </div>

            {/* Quick-Pick Visual Store Selector with Store Logos */}
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Quick select retailer"
            >
              {availableStores.slice(0, 6).map((storeName) => {
                const isSelected = selectedStoreOption === storeName;
                return (
                  <button
                    key={storeName}
                    type="button"
                    data-testid={`quick-store-${storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    aria-pressed={isSelected}
                    onClick={() => handleStoreChange(storeName)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/90 text-blue-900 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-100'
                        : 'border-slate-200/90 bg-white/80 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-900'
                    }`}
                  >
                    <StoreLogo storeName={storeName} size="xs" />
                    <span>{storeName}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="warranty-store-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Store / Retailer
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <StoreLogo
                    storeName={effectiveRetailer || 'Retailer'}
                    size="sm"
                    testId="select-store-logo"
                  />
                  <select
                    id="warranty-store-select"
                    value={selectedStoreOption}
                    onChange={(e) => handleStoreChange(e.target.value)}
                    className="w-full min-w-0 rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
                  >
                    {availableStores.map((storeName) => (
                      <option key={storeName} value={storeName}>
                        {storeName}
                      </option>
                    ))}
                    <option value={OTHER_STORE_VALUE}>- Other Store / Direct -</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="warranty-store-plan-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Store Protection Plan
                </label>
                <select
                  id="warranty-store-plan-select"
                  value={activeStorePlan.id}
                  onChange={(e) => setSelectedStorePlanId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
                >
                  {storePlans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.extraMonths > 0
                        ? `${plan.name} (+${plan.extraMonths} mos)`
                        : plan.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedStoreOption === OTHER_STORE_VALUE && (
              <div>
                <label
                  htmlFor="warranty-retailer-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Custom Store Name
                </label>
                <input
                  id="warranty-retailer-input"
                  type="text"
                  value={customRetailer}
                  onChange={(e) => setCustomRetailer(e.target.value)}
                  placeholder="e.g. Local Boutique, Direct OEM"
                  className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
                />
              </div>
            )}

            <p
              data-testid="store-plan-summary"
              className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400"
            >
              {activeStorePlan.coverageSummary}
            </p>
          </div>

          {/* Live Calculated Expiration Preview */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-slate-200/75 bg-white/60 px-3.5 py-2.5 text-xs dark:border-slate-800/80 dark:bg-slate-950/50">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              {activeStorePlan.extraMonths > 0
                ? `Total Coverage (${baseWarrantyMonths} + ${activeStorePlan.extraMonths} = ${totalWarrantyMonths} mos)`
                : 'Calculated Expiration'}
            </span>
            <span
              data-testid="warranty-preview-expiry"
              className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100"
            >
              {formatReadableDate(previewExpiration)} ({previewExpiration})
            </span>
          </div>

          <div>
            <label
              htmlFor="warranty-serial-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Serial Number (Optional)
            </label>
            <input
              id="warranty-serial-input"
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="e.g. SN-9950X3D-8841"
              className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="warranty-note-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Invoice / RMA Notes (Optional)
            </label>
            <textarea
              id="warranty-note-input"
              rows={2}
              value={receiptNote}
              onChange={(e) => setReceiptNote(e.target.value)}
              placeholder="Order ID, protection policy number, or RMA portal notes..."
              className="mt-1 w-full rounded-xl border border-slate-200/90 bg-white/90 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {formError}
            </p>
          )}
          {formSuccess && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
              {formSuccess}
            </p>
          )}

          <button
            type="submit"
            data-testid="warranty-submit-btn"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Save Warranty Changes' : 'Add to Warranty Vault'}
          </button>
        </form>

        {/* Monitored Hardware Warranties Panel */}
        <div className="glass-surface space-y-5 rounded-[26px] p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl bg-slate-200/70 p-1 sm:rounded-full dark:bg-slate-800/80"
              role="tablist"
              aria-label="Filter warranties by status"
            >
              {filterTabs.map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`warranty-filter-${tab.id}`}
                    aria-selected={isActive}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-full px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors sm:px-3 ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className="font-mono text-[11px] opacity-75">({tab.count})</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[140px] flex-1 sm:w-44">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label="Search tracked warranties"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search device or S/N..."
                  className="w-full rounded-full border border-slate-200/90 bg-white/85 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-100"
                />
              </div>

              <select
                aria-label="Sort warranties"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                className="rounded-full border border-slate-200/90 bg-white/85 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-200"
              >
                <option value="expiring_soonest">Expiring Soonest</option>
                <option value="newest_purchase">Newest Purchase</option>
                <option value="name_asc">Name (A-Z)</option>
              </select>
            </div>
          </div>

          {filteredWarranties.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300/80 bg-white/45 p-10 text-center dark:border-slate-700/80 dark:bg-slate-950/40">
              <ShieldAlert className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No matching warranty records
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Register a hardware purchase date on the left or switch the status filter above.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5" data-testid="warranty-list">
              {filteredWarranties.map((item) => {
                const { record, status, statusLabel, expirationDate, remainingLabel, percentElapsed } =
                  item;

                const statusColor =
                  status === 'active'
                    ? {
                        text: 'text-emerald-700 dark:text-emerald-400',
                        bar: 'bg-emerald-600 dark:bg-emerald-400',
                        icon: CheckCircle2,
                      }
                    : status === 'expiring_soon'
                    ? {
                        text: 'text-amber-700 dark:text-amber-400',
                        bar: 'bg-amber-500 dark:bg-amber-400',
                        icon: AlertTriangle,
                      }
                    : {
                        text: 'text-rose-700 dark:text-rose-400',
                        bar: 'bg-rose-600 dark:bg-rose-500',
                        icon: ShieldOff,
                      };

                const StatusIcon = statusColor.icon;
                const hasExtendedStorePlan =
                  Boolean(record.storePlanName) && (record.storeExtensionMonths ?? 0) > 0;

                return (
                  <article
                    key={record.id}
                    data-testid={`warranty-card-${record.id}`}
                    className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 transition-colors hover:bg-white/90 dark:border-slate-800/80 dark:bg-slate-950/55 dark:hover:bg-slate-900/75"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <StoreLogo
                            storeName={record.retailer}
                            size="xs"
                            showLabel
                            testId={`warranty-store-logo-${record.id}`}
                          />
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                            {record.categoryLabel}
                          </span>
                          {record.serialNumber && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">S/N {record.serialNumber}</span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {record.productId ? (
                            <button
                              type="button"
                              onClick={() => onSelectProduct(record.productId!)}
                              className="text-left hover:text-blue-600 dark:hover:text-blue-400"
                            >
                              {record.hardwareName}
                            </button>
                          ) : (
                            record.hardwareName
                          )}
                        </h3>

                        {hasExtendedStorePlan && (
                          <div
                            data-testid={`warranty-store-plan-${record.id}`}
                            className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {record.storePlanName} (+{record.storeExtensionMonths} mos)
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          data-testid={`warranty-status-${record.id}`}
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${statusColor.text}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {statusLabel}
                        </span>

                        <Tooltip content="Edit purchase date or store warranty plan" position="top" align="end">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(record)}
                            aria-label={`Edit warranty for ${record.hardwareName}`}
                            className="rounded-full border border-slate-200/90 bg-white/80 p-1.5 text-slate-600 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-blue-400"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>

                        <Tooltip content="Remove warranty record" position="top" align="end">
                          <button
                            type="button"
                            onClick={() => {
                              if (editingId === record.id) resetForm();
                              onDeleteWarranty(record.id);
                            }}
                            aria-label={`Remove warranty for ${record.hardwareName}`}
                            className="rounded-full border border-slate-200/90 bg-white/80 p-1.5 text-slate-500 hover:border-rose-400 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>
                      </div>
                    </div>

                    {/* Dates & Countdown Strip */}
                    <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-200/60 pt-3 font-mono text-xs tabular-nums sm:grid-cols-4 dark:border-slate-800/70">
                      <div>
                        <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                          Purchased
                        </div>
                        <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                          {record.purchaseDate}
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                          Expires
                        </div>
                        <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                          {expirationDate}
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                          Coverage Term
                        </div>
                        <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                          {record.warrantyMonths >= 12 && record.warrantyMonths % 12 === 0
                            ? `${record.warrantyMonths / 12} ${record.warrantyMonths === 12 ? 'Year' : 'Years'}`
                            : `${record.warrantyMonths} mos`}
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                          Status Window
                        </div>
                        <div className={`mt-0.5 font-semibold ${statusColor.text}`}>
                          {remainingLabel}
                        </div>
                      </div>
                    </div>

                    {/* Coverage Lifecycle Progress Bar */}
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Warranty Lifecycle Elapsed</span>
                        <span className="font-mono tabular-nums">{percentElapsed}% used</span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={`Warranty lifecycle elapsed for ${record.hardwareName}`}
                        aria-valuenow={percentElapsed}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${statusColor.bar}`}
                          style={{ width: `${percentElapsed}%` }}
                        />
                      </div>
                    </div>

                    {record.receiptNote && (
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {record.receiptNote}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
