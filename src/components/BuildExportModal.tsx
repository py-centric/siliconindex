import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Link2,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import type {
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware';
import type { BuildAnalysis } from '../utils/compatibility';
import {
  generateBuildMarkdown,
  renderBuildSummaryCard,
  slugifyBuildFilename,
} from '../utils/buildExport';
import { buildShareableBuildUrl } from '../utils/buildShare';
import {
  buildShareableTextSnippet,
  generateBuildQrDataUrl,
} from '../utils/qrCodeUtils';
import { Tooltip } from './Tooltip';

interface BuildExportModalProps {
  build: PcBuildSelection;
  products: HardwareProduct[];
  analysis: BuildAnalysis;
  region: RegionCode;
  defaultCardTheme: 'light' | 'dark';
  onClose: () => void;
}

type ExportTab = 'qr' | 'markdown' | 'card';

async function copyTextWithFallback(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}

export function BuildExportModal({
  build,
  products,
  analysis,
  region,
  defaultCardTheme,
  onClose,
}: BuildExportModalProps) {
  const [activeTab, setActiveTab] = useState<ExportTab>('qr');
  const [cardTheme, setCardTheme] = useState<'dark' | 'light'>(defaultCardTheme);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrFeedback, setQrFeedback] = useState<string | null>(null);
  const [imageFeedback, setImageFeedback] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const shareUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://siliconindex.app/';
    return buildShareableBuildUrl(base, build, region);
  }, [build, region]);

  const textSnippet = useMemo(
    () => buildShareableTextSnippet(build, products, region, shareUrl),
    [build, products, region, shareUrl]
  );

  const markdown = useMemo(
    () => generateBuildMarkdown(build, products, analysis, region, shareUrl),
    [build, products, analysis, region, shareUrl]
  );

  useEffect(() => {
    let cancelled = false;
    void generateBuildQrDataUrl(shareUrl, cardTheme === 'dark')
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shareUrl, cardTheme]);

  useEffect(() => {
    if (activeTab !== 'card' || !canvasRef.current) return;
    renderBuildSummaryCard(
      canvasRef.current,
      build,
      products,
      analysis,
      region,
      cardTheme
    );
  }, [activeTab, build, products, analysis, region, cardTheme]);

  const handleCopyShareUrl = async () => {
    await copyTextWithFallback(shareUrl);
    setCopiedShareUrl(true);
    window.setTimeout(() => setCopiedShareUrl(false), 2000);
  };

  const handleCopySnippet = async () => {
    await copyTextWithFallback(textSnippet);
    setCopiedSnippet(true);
    window.setTimeout(() => setCopiedSnippet(false), 2000);
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = slugifyBuildFilename(`${build.name || 'pc-build'}-qr`, 'png');
    link.click();
    setQrFeedback('Downloaded scannable & re-importable QR PNG.');
    window.setTimeout(() => setQrFeedback(null), 2600);
  };

  const handleCopyMarkdown = async () => {
    await copyTextWithFallback(markdown);
    setCopiedMarkdown(true);
    window.setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = slugifyBuildFilename(build.name, 'md');
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCardPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = slugifyBuildFilename(build.name, 'png');
    link.click();
    setImageFeedback('Downloaded 1200×760 summary card PNG.');
    window.setTimeout(() => setImageFeedback(null), 2600);
  };

  const handleCopyCardImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
        setImageFeedback('Clipboard image copy is unavailable in this browser - use Download PNG.');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setImageFeedback('Summary card image copied to clipboard.');
      window.setTimeout(() => setImageFeedback(null), 2400);
    } catch {
      setImageFeedback('Clipboard image permission blocked - use Download PNG instead.');
    }
  };

  return (
    <div
      data-testid="build-export-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Export PC Build Configuration"
    >
      <div className="glass-popover flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/70 px-6 py-4 dark:border-slate-800/80">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Export &amp; Share PC Build
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Share via scannable QR code, copyable link &amp; text snippet, forum Markdown table, or PNG spec sheet.
            </p>
          </div>
          <Tooltip content="Close export dialog" position="bottom">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close export build dialog"
              className="rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </Tooltip>
        </div>

        {/* Shareable Build URL Bar */}
        <div className="border-b border-slate-200/70 bg-white/40 px-6 py-3 dark:border-slate-800/80 dark:bg-slate-950/35">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label
              htmlFor="shareable-build-url"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0 dark:text-slate-400"
            >
              <Link2 className="h-3.5 w-3.5" />
              Shareable Build Link
            </label>
            <input
              id="shareable-build-url"
              data-testid="shareable-build-url-input"
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-white/85 px-3 py-1.5 font-mono text-xs text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-300"
            />
            <Tooltip content="Copy deep link encoding all selected parts" position="top">
              <button
                type="button"
                data-testid="copy-build-url-btn"
                onClick={() => void handleCopyShareUrl()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200/90 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copiedShareUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Copied URL
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </>
                )}
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 bg-white/30 px-6 py-3 dark:border-slate-800/80 dark:bg-slate-950/25">
          <div
            className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 p-1 dark:bg-slate-800/80"
            role="tablist"
            aria-label="Export format"
          >
            <button
              type="button"
              role="tab"
              data-testid="export-tab-qr"
              aria-selected={activeTab === 'qr'}
              onClick={() => setActiveTab('qr')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'qr'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              QR Code &amp; Link
            </button>
            <button
              type="button"
              role="tab"
              data-testid="export-tab-markdown"
              aria-selected={activeTab === 'markdown'}
              onClick={() => setActiveTab('markdown')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'markdown'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Markdown Text
            </button>
            <button
              type="button"
              role="tab"
              data-testid="export-tab-card"
              aria-selected={activeTab === 'card'}
              onClick={() => setActiveTab('card')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'card'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Summary Card
            </button>
          </div>

          {activeTab === 'card' && (
            <div
              className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 p-1 dark:bg-slate-800/80"
              role="group"
              aria-label="Summary card theme"
            >
              <button
                type="button"
                onClick={() => setCardTheme('dark')}
                className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                  cardTheme === 'dark'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Dark Card
              </button>
              <button
                type="button"
                onClick={() => setCardTheme('light')}
                className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                  cardTheme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Light Card
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-6">
          {activeTab === 'qr' ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
              {/* Scannable QR Code Card */}
              <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white/60 p-5 text-center md:col-span-5 dark:border-slate-800/80 dark:bg-slate-950/50">
                <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      data-testid="build-qr-image"
                      alt={`QR code for ${build.name || 'PC Build'}`}
                      className="h-52 w-52 object-contain"
                    />
                  ) : (
                    <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-500">
                      Generating QR...
                    </div>
                  )}
                </div>

                <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Scan or Upload QR PNG
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Scan with any mobile camera to open this build immediately, or download the QR PNG to re-import via Import Link / QR.
                </p>

                <Tooltip content="Download PNG with embedded build link metadata" position="top">
                  <button
                    type="button"
                    data-testid="download-qr-png-btn"
                    disabled={!qrDataUrl}
                    onClick={handleDownloadQrPng}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download QR PNG
                  </button>
                </Tooltip>

                {qrFeedback && (
                  <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {qrFeedback}
                  </p>
                )}
              </div>

              {/* Shareable Text Snippet */}
              <div className="flex flex-col space-y-3 md:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Community Shareable Text Snippet
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ready to paste into Discord, WhatsApp, or Reddit. Friends can paste this entire snippet directly into Import Link / QR.
                    </p>
                  </div>
                </div>

                <textarea
                  aria-label="Shareable PC build text snippet"
                  data-testid="shareable-text-snippet"
                  readOnly
                  value={textSnippet}
                  rows={10}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full rounded-2xl border border-slate-200/80 bg-white/75 p-4 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/75 dark:text-slate-200"
                />

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Tooltip content="Copy concise parts summary plus deep link" position="top">
                    <button
                      type="button"
                      data-testid="copy-text-snippet-btn"
                      onClick={() => void handleCopySnippet()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                    >
                      {copiedSnippet ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied Snippet
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3.5 w-3.5" />
                          Copy Text Snippet
                        </>
                      )}
                    </button>
                  </Tooltip>
                </div>
              </div>
            </div>
          ) : activeTab === 'markdown' ? (
            <div className="space-y-4">
              <textarea
                aria-label="Formatted Markdown PC build summary"
                readOnly
                value={markdown}
                rows={15}
                className="w-full rounded-2xl border border-slate-200/80 bg-white/75 p-4 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/75 dark:text-slate-200"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Ready for Reddit, GitHub, Discord, and enthusiast hardware forums.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyMarkdown()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    {copiedMarkdown ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400 dark:text-white" />
                        Copied Markdown
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Markdown
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900/85 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download .md
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                <canvas
                  ref={canvasRef}
                  data-testid="build-export-canvas"
                  aria-label={`PC build summary card preview for ${build.name}`}
                  className="block h-auto w-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {imageFeedback ?? 'Exported as crisp 1200×760 PNG spec sheet card.'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadCardPng}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PNG Card
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCardImage()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-white whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900/85 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Card Image
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
