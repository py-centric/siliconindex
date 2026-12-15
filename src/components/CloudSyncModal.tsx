import { useState, type FormEvent } from 'react';
import { Check, Cloud, Copy, Download, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { RegionCode } from '../types/hardware';
import { SUPPORTED_REGIONS } from '../utils/regions';

interface CloudSyncModalProps {
  syncKey: string;
  userHandle: string;
  lastSyncedAt: string | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  alertsCount: number;
  buildsCount: number;
  warrantiesCount: number;
  theme: 'light' | 'dark';
  region: RegionCode;
  onClose: () => void;
  onUpdateHandle: (handle: string) => void;
  onPushSync: () => Promise<void>;
  onPullSyncKey: (newKey: string) => Promise<void>;
  onToggleTheme: () => void;
  onChangeRegion: (region: RegionCode) => void;
  onOpenWarranties: () => void;
  onExportJson: () => void;
}

export function CloudSyncModal({
  syncKey,
  userHandle,
  lastSyncedAt,
  syncStatus,
  syncError,
  alertsCount,
  buildsCount,
  warrantiesCount,
  theme,
  region,
  onClose,
  onUpdateHandle,
  onPushSync,
  onPullSyncKey,
  onToggleTheme,
  onChangeRegion,
  onOpenWarranties,
  onExportJson,
}: CloudSyncModalProps) {
  const [copied, setCopied] = useState(false);
  const [linkKeyInput, setLinkKeyInput] = useState('');
  const [handleInput, setHandleInput] = useState(userHandle);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(syncKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveHandle = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = handleInput.trim();
    if (!trimmed) {
      setLocalError('Please enter a non-empty enthusiast handle.');
      return;
    }
    setLocalError(null);
    onUpdateHandle(trimmed);
    setLocalSuccess('Handle updated and queued for cloud sync.');
  };

  const handleLinkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = linkKeyInput.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,32}$/.test(cleaned)) {
      setLocalError('Enter a valid Sync ID (4-32 letters, numbers, or hyphens).');
      return;
    }
    setLocalError(null);
    setLocalSuccess(null);
    try {
      await onPullSyncKey(cleaned);
      setLinkKeyInput('');
      setLocalSuccess(`Pulled cloud profile ${cleaned} successfully.`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to link Sync ID.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Cloud Synchronization and Preferences"
    >
      <div className="glass-popover w-full max-w-lg overflow-hidden rounded-[28px]">
        <div className="flex items-center justify-between border-b border-slate-200/70 px-6 py-4 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Cloud Sync &amp; Workspace
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cloud sync dialog"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Active Sync Key */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Portable Cross-Platform Sync ID
              </span>
              <span
                data-testid="sync-workspace-counts"
                className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400"
              >
                {alertsCount} alerts · {buildsCount} builds · {warrantiesCount} warranties
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-semibold tracking-wider text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                {syncKey}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy ID'}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {syncStatus === 'syncing'
                  ? 'Syncing workspace...'
                  : lastSyncedAt
                  ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
                  : 'Ready to sync across desktop and mobile'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onPushSync()}
                  disabled={syncStatus === 'syncing'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
                <button
                  type="button"
                  onClick={onExportJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
              </div>
            </div>
          </div>

          {/* Link Existing Sync Key */}
          <form onSubmit={handleLinkSubmit} className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
            <label
              htmlFor="link-sync-key"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Restore from Another Device (Enter Sync ID)
            </label>
            <div className="flex gap-2">
              <input
                id="link-sync-key"
                type="text"
                value={linkKeyInput}
                onChange={(e) => setLinkKeyInput(e.target.value)}
                placeholder="e.g. SI-8K4M-29PX"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Pull Profile
              </button>
            </div>
          </form>

          {/* Enthusiast Handle & Theme */}
          <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            <form onSubmit={handleSaveHandle} className="space-y-2">
              <label
                htmlFor="user-handle-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Contributor Handle (Benchmarks &amp; Compatibility Checks)
              </label>
              <div className="flex gap-2">
                <input
                  id="user-handle-input"
                  type="text"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Save Handle
                </button>
              </div>
            </form>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div>
                <label
                  htmlFor="sync-region-select"
                  className="text-sm font-medium text-slate-900 dark:text-slate-100"
                >
                  Market Region &amp; Retailers
                </label>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Localizes currency, VAT/import estimates, and retailers
                </div>
              </div>
              <select
                id="sync-region-select"
                value={region}
                onChange={(e) => onChangeRegion(e.target.value as RegionCode)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                {SUPPORTED_REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Hardware Warranty Vault
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Monitor purchase dates and expiration statuses ({warrantiesCount} tracked)
                </div>
              </div>
              <button
                type="button"
                data-testid="sync-open-warranties-btn"
                onClick={() => {
                  onClose();
                  onOpenWarranties();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/85 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Manage Warranties
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Interface Appearance
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Synced across all devices linked to your profile
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="rounded-full border border-slate-200 bg-white/85 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
              </button>
            </div>
          </div>

          {(localError || syncError) && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {localError || syncError}
            </p>
          )}
          {localSuccess && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {localSuccess}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
