import { useMemo, useState } from 'react';
import { Check, Copy, Link2, Share2, X } from 'lucide-react';
import type { HardwareProduct, RegionCode } from '../types/hardware';
import { formatCurrency, getBestOffer, type MarketStatistics } from '../utils/pricing';
import {
  buildProductDeepLink,
  generateSocialSnippet,
  type SocialSnippetFormat,
} from '../utils/productShare';
import { getRegionConfig, localizeRetailerName } from '../utils/regions';

interface ProductShareModalProps {
  product: HardwareProduct;
  stats: MarketStatistics;
  region: RegionCode;
  onClose: () => void;
}

const SNIPPET_FORMATS: Array<{ id: SocialSnippetFormat; label: string }> = [
  { id: 'x', label: 'X / Short Post' },
  { id: 'reddit', label: 'Reddit Markdown' },
  { id: 'discord', label: 'Discord Spec Block' },
];

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  }
}

export function ProductShareModal({
  product,
  stats,
  region,
  onClose,
}: ProductShareModalProps) {
  const [format, setFormat] = useState<SocialSnippetFormat>('x');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const best = getBestOffer(product);
  const regionCfg = getRegionConfig(region);
  const localRetailer = localizeRetailerName(best.retailer, region);

  const deepLink = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://siliconindex.app/';
    return buildProductDeepLink(base, product.id, region);
  }, [product.id, region]);

  const snippet = useMemo(
    () => generateSocialSnippet(format, product, stats, region, deepLink),
    [format, product, stats, region, deepLink]
  );

  const handleCopyLink = async () => {
    const ok = await copyTextSafe(deepLink);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopySnippet = async () => {
    const ok = await copyTextSafe(snippet);
    if (ok) {
      setCopiedSnippet(true);
      window.setTimeout(() => setCopiedSnippet(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${product.name}`}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <Share2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                Share {product.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatCurrency(best.totalPrice, region)} at {localRetailer} · {regionCfg.name} ({regionCfg.currencyCode})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share product dialog"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-6 overflow-auto p-6">
          {/* Deep Link Section */}
          <div className="space-y-2">
            <label
              htmlFor="product-deep-link"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <Link2 className="h-3.5 w-3.5 text-slate-500" />
              Direct Deep Link (Opens Product in {regionCfg.name})
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="product-deep-link"
                type="text"
                readOnly
                value={deepLink}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-white" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Deep Link
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Social Snippet Section */}
          <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Social Media &amp; Forum Snippet
              </span>
              <div
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
                role="tablist"
                aria-label="Social snippet format"
              >
                {SNIPPET_FORMATS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={format === item.id}
                    onClick={() => {
                      setFormat(item.id);
                      setCopiedSnippet(false);
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      format === item.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              aria-label="Generated social media snippet"
              readOnly
              rows={7}
              value={snippet}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {snippet.length} characters · includes live price, ATL, volatility &amp; deep link
              </span>
              <button
                type="button"
                onClick={() => void handleCopySnippet()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedSnippet ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Copied Snippet
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Snippet
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
