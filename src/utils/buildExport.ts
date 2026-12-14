import type {
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware.ts';
import type { BuildAnalysis } from './compatibility.ts';
import { formatCurrency, getBestOffer } from './pricing.ts';
import { getRegionConfig, localizeRetailerName } from './regions.ts';

export interface BuildExportRow {
  slotLabel: string;
  productName: string;
  keySpec: string;
  retailer: string;
  priceCents: bigint;
  formattedPrice: string;
}

const EXPORT_SLOTS: Array<{
  field: keyof Omit<PcBuildSelection, 'name' | 'storageId'>;
  label: string;
}> = [
  { field: 'cpuId', label: 'CPU' },
  { field: 'motherboardId', label: 'Motherboard' },
  { field: 'gpuId', label: 'GPU' },
  { field: 'ramId', label: 'Memory (RAM)' },
  { field: 'psuId', label: 'Power Supply' },
  { field: 'caseId', label: 'Chassis' },
];

export function collectBuildExportRows(
  build: PcBuildSelection,
  products: HardwareProduct[],
  region: RegionCode = 'US'
): BuildExportRow[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows: BuildExportRow[] = [];

  for (const slot of EXPORT_SLOTS) {
    const partId = build[slot.field];
    const part = partId ? byId.get(partId) : undefined;
    if (!part) {
      rows.push({
        slotLabel: slot.label,
        productName: 'Not selected',
        keySpec: '--',
        retailer: '--',
        priceCents: 0n,
        formattedPrice: '--',
      });
      continue;
    }

    const best = getBestOffer(part);
    const localRetailer = localizeRetailerName(best.retailer, region);
    const keySpec =
      part.keyHighlights[0] ??
      part.compatibility.socket ??
      (part.compatibility.psuWattage ? `${part.compatibility.psuWattage}W` : part.architecture);

    rows.push({
      slotLabel: slot.label,
      productName: part.name,
      keySpec,
      retailer: localRetailer,
      priceCents: best.totalPriceCents,
      formattedPrice: formatCurrency(best.totalPriceCents, region),
    });
  }

  return rows;
}

export function getCompatibilityVerdictLabel(status: BuildAnalysis['status']): string {
  switch (status) {
    case 'compatible':
      return 'All Checks Passed';
    case 'warning':
      return 'Clearance / Power Warning';
    case 'incompatible':
      return 'Incompatible Parts';
    default:
      return 'Incomplete Build';
  }
}

export function generateBuildMarkdown(
  build: PcBuildSelection,
  products: HardwareProduct[],
  analysis: BuildAnalysis,
  region: RegionCode = 'US',
  shareUrl?: string
): string {
  const regionCfg = getRegionConfig(region);
  const rows = collectBuildExportRows(build, products, region);
  const verdict = getCompatibilityVerdictLabel(analysis.status);
  const buildTitle = build.name.trim() || 'Custom SiliconIndex Build';
  const totalFormatted = formatCurrency(analysis.totalPriceCents, region);
  const combinedMsrpFormatted = formatCurrency(analysis.combinedMsrpCents, region);
  const tierLabel = analysis.tierInfo.isFinished
    ? `${analysis.tierInfo.tier} Tier (Combined MSRP ${combinedMsrpFormatted})`
    : `Incomplete (${analysis.tierInfo.selectedCoreSlots}/${analysis.tierInfo.totalCoreSlots} core parts)`;

  const lines: string[] = [
    `## ${buildTitle} -- SiliconIndex PC Build`,
    '',
    `- **Build Tier:** ${tierLabel}`,
    `- **Market Cost Tier:** ${analysis.marketCostTier.tier} (${totalFormatted})`,
    `- **Compatibility:** ${verdict} (${analysis.compatibilityScore.score}/100 · ${analysis.compatibilityScore.grade})`,
    `- **Market Region:** ${regionCfg.name} (${regionCfg.currencyCode} · ${regionCfg.taxNote})`,
    `- **Power Budget:** ${analysis.estimatedWatts}W est. peak · ${analysis.recommendedPsuWatts}W recommended PSU${
      analysis.selectedPsuWatts ? ` · ${analysis.selectedPsuWatts}W selected` : ''
    }`,
    `- **Estimated Total:** **${totalFormatted}**`,
    ...(shareUrl ? [`- **Import Build Link:** ${shareUrl}`] : []),
    '',
    '| Component | Selected Hardware | Key Spec | Best Retailer | Landed Price |',
    '| :--- | :--- | :--- | :--- | ---: |',
  ];

  for (const row of rows) {
    lines.push(
      `| ${row.slotLabel} | ${row.productName} | ${row.keySpec} | ${row.retailer} | ${row.formattedPrice} |`
    );
  }

  lines.push(`| **Total** | | | **${regionCfg.currencyCode}** | **${totalFormatted}** |`);

  if (analysis.findings.length > 0) {
    lines.push('', '### Compatibility Checks');
    for (const finding of analysis.findings) {
      const tag =
        finding.severity === 'pass'
          ? '[PASS]'
          : finding.severity === 'warning'
          ? '[WARN]'
          : '[ERR]';
      lines.push(`- ${tag} **${finding.title}** -- ${finding.detail}`);
    }
  }

  if (analysis.upgradeGuidance.length > 0) {
    lines.push('', '### Platform Notes');
    for (const tip of analysis.upgradeGuidance) {
      lines.push(`- ${tip}`);
    }
  }

  lines.push('', '_Generated with SiliconIndex Hardware Catalogue & PC Compatibility Lab_');
  return lines.join('\n');
}

export function slugifyBuildFilename(name: string, ext: string): string {
  const slug = (name || 'siliconindex-build')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'siliconindex-build'}.${ext}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export function renderBuildSummaryCard(
  canvas: HTMLCanvasElement,
  build: PcBuildSelection,
  products: HardwareProduct[],
  analysis: BuildAnalysis,
  region: RegionCode = 'US',
  cardTheme: 'dark' | 'light' = 'dark'
): void {
  const width = 1200;
  const height = 760;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = cardTheme === 'dark';
  const palette = {
    bg: isDark ? '#0B0F17' : '#F8FAFC',
    surface: isDark ? '#111827' : '#FFFFFF',
    surfaceAlt: isDark ? '#0F1623' : '#F1F5F9',
    border: isDark ? '#1F2937' : '#E2E8F0',
    divider: isDark ? '#1E293B' : '#E2E8F0',
    textPrimary: isDark ? '#F8FAFC' : '#0F172A',
    textSecondary: isDark ? '#94A3B8' : '#475569',
    textMuted: isDark ? '#64748B' : '#64748B',
    accent: isDark ? '#3B82F6' : '#2563EB',
    pass: isDark ? '#34D399' : '#059669',
    warn: isDark ? '#FBBF24' : '#D97706',
    error: isDark ? '#FB7185' : '#E11D48',
  };

  const regionCfg = getRegionConfig(region);
  const rows = collectBuildExportRows(build, products, region);
  const verdict = getCompatibilityVerdictLabel(analysis.status);
  const verdictColor =
    analysis.status === 'compatible'
      ? palette.pass
      : analysis.status === 'warning'
      ? palette.warn
      : analysis.status === 'incompatible'
      ? palette.error
      : palette.textSecondary;

  // Canvas background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle precision grid backdrop
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.04)' : 'rgba(15,23,42,0.035)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < width; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 40; gy < height; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Main card container
  const pad = 40;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 18);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top header row
  const innerX = cardX + 44;
  const innerRight = cardX + cardW - 44;

  ctx.fillStyle = palette.accent;
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SiliconIndex', innerX, cardY + 54);

  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${regionCfg.name} · ${regionCfg.currencyCode} · ${new Date().toISOString().slice(0, 10)}`,
    innerRight,
    cardY + 54
  );

  // Build title & verdict + tier
  const buildTitle = build.name.trim() || 'Custom SiliconIndex Rig';
  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(truncateText(ctx, buildTitle, 650), innerX, cardY + 104);

  ctx.fillStyle = verdictColor;
  ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  const tierSuffix = analysis.tierInfo.isFinished ? `${analysis.tierInfo.tier} Tier · ` : '';
  ctx.fillText(`${tierSuffix}${verdict}`, innerRight, cardY + 100);

  // Divider under header
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, cardY + 128);
  ctx.lineTo(innerRight, cardY + 128);
  ctx.stroke();

  // Table column headers
  const headerY = cardY + 162;
  const colSlotX = innerX;
  const colPartX = innerX + 150;
  const colRetailerX = innerRight - 270;
  const colPriceX = innerRight;

  ctx.fillStyle = palette.textMuted;
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Component', colSlotX, headerY);
  ctx.fillText('Selected Hardware & Spec', colPartX, headerY);
  ctx.fillText('Best Retailer', colRetailerX, headerY);
  ctx.textAlign = 'right';
  ctx.fillText('Landed Price', colPriceX, headerY);

  // Component rows
  let rowY = cardY + 184;
  const rowH = 62;
  rows.forEach((row, index) => {
    if (index % 2 === 0) {
      drawRoundedRect(ctx, innerX - 12, rowY, cardW - 64, rowH - 6, 8);
      ctx.fillStyle = palette.surfaceAlt;
      ctx.fill();
    }

    const midY = rowY + 25;
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.textSecondary;
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(row.slotLabel, colSlotX, midY + 4);

    ctx.fillStyle = row.priceCents > 0n ? palette.textPrimary : palette.textMuted;
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, row.productName, 450), colPartX, midY - 2);

    ctx.fillStyle = palette.textMuted;
    ctx.font = '400 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(truncateText(ctx, row.keySpec, 450), colPartX, midY + 18);

    ctx.fillStyle = palette.textSecondary;
    ctx.font = '500 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, row.retailer, 150), colRetailerX, midY + 4);

    ctx.textAlign = 'right';
    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 16px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(row.formattedPrice, colPriceX, midY + 4);

    rowY += rowH;
  });

  // Footer summary strip
  const footerTop = cardY + cardH - 116;
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, footerTop);
  ctx.lineTo(innerRight, footerTop);
  ctx.stroke();

  // Metrics on left
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Est. Peak Draw', innerX, footerTop + 32);
  ctx.fillText('Recommended PSU', innerX + 165, footerTop + 32);
  ctx.fillText('Pricing Basis', innerX + 360, footerTop + 32);

  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${analysis.estimatedWatts} W`, innerX, footerTop + 60);
  ctx.fillText(`${analysis.recommendedPsuWatts} W`, innerX + 165, footerTop + 60);

  ctx.fillStyle = palette.textSecondary;
  ctx.font = '500 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(regionCfg.taxNote, innerX + 360, footerTop + 58);

  // Total price on right
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Estimated Total (${regionCfg.currencyCode})`, innerRight, footerTop + 30);

  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 32px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(formatCurrency(analysis.totalPriceCents, region), innerRight, footerTop + 66);

  // Subtle bottom caption
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.textMuted;
  ctx.font = '400 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'SiliconIndex PC Compatibility Lab · Shareable Hardware Build Sheet',
    innerX,
    cardY + cardH - 18
  );
}
