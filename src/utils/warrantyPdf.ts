import type { RegionCode } from '../types/hardware.ts';
import { getRegionConfig } from './regions.ts';
import { formatReadableDate, getTodayIsoDate, URGENT_EXPIRY_ALERT_DAYS, type EvaluatedWarranty } from './warranty.ts';

export interface WarrantyPdfOptions {
  userHandle: string;
  region: RegionCode;
  generatedDateIso?: string;
}

export interface GeneratedWarrantyPdf {
  filename: string;
  activeCount: number;
  pageCount: number;
  pdfBytes: Uint8Array;
  pdfArrayBuffer: ArrayBuffer;
}

export interface WarrantyPdfPort {
  buildActiveWarrantiesPdf(
    evaluated: EvaluatedWarranty[],
    options: WarrantyPdfOptions
  ): GeneratedWarrantyPdf;
}

interface PdfLine {
  text: string;
  bold?: boolean;
  size?: number;
  spaceAfter?: number;
}

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (line.length + 1 + word.length <= maxChars) {
      line += ` ${word}`;
    } else {
      out.push(line);
      line = word;
    }
  }
  if (line) out.push(line);
  return out.length > 0 ? out : [text];
}

function encodePdf14Document(
  title: string,
  subtitle: string,
  footerPrefix: string,
  lines: PdfLine[]
): { bytes: Uint8Array; pageCount: number } {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 40;
  const topY = 800;
  const bottomY = 54;

  const pages: string[][] = [[]];
  let cursorY = topY;

  const pushHeader = (ops: string[]) => {
    ops.push('0.059 0.090 0.165 rg');
    ops.push(`${marginX} ${topY - 58} ${pageWidth - marginX * 2} 58 re f`);
    ops.push('BT /F2 15 Tf 1 1 1 rg');
    ops.push(`1 0 0 1 ${marginX + 14} ${topY - 24} Tm (${escapePdfText(title)}) Tj ET`);
    ops.push('BT /F1 9 Tf 0.796 0.835 0.882 rg');
    ops.push(`1 0 0 1 ${marginX + 14} ${topY - 44} Tm (${escapePdfText(subtitle)}) Tj ET`);
    cursorY = topY - 78;
  };

  pushHeader(pages[0]);

  for (const item of lines) {
    const size = item.size ?? 9;
    const step = Math.round(size * 1.45);
    const maxChars = Math.max(36, Math.floor((pageWidth - marginX * 2) / (size * 0.52)));
    const wrapped = wrapText(item.text, maxChars);

    for (const part of wrapped) {
      if (cursorY - step < bottomY) {
        const nextPage: string[] = [];
        pages.push(nextPage);
        pushHeader(nextPage);
      }
      const font = item.bold ? '/F2' : '/F1';
      pages[pages.length - 1].push(
        `BT ${font} ${size} Tf 0.059 0.090 0.165 rg 1 0 0 1 ${marginX} ${cursorY} Tm (${escapePdfText(part)}) Tj ET`
      );
      cursorY -= step;
    }
    cursorY -= item.spaceAfter ?? 2;
  }

  const pageCount = pages.length;
  for (let p = 0; p < pageCount; p += 1) {
    const footer = `${footerPrefix} | Page ${p + 1} of ${pageCount}`;
    pages[p].push(
      `BT /F1 8 Tf 0.580 0.639 0.722 rg 1 0 0 1 ${marginX} 26 Tm (${escapePdfText(footer)}) Tj ET`
    );
  }

  // Objects: 1=Catalog, 2=Pages, 3=F1 Helvetica, 4=F2 Helvetica-Bold, then (Page, Content) pairs
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];

  const pageRefs: string[] = [];
  for (let p = 0; p < pageCount; p += 1) {
    const pageObjId = 5 + p * 2;
    const contentObjId = pageObjId + 1;
    pageRefs.push(`${pageObjId} 0 R`);
    const stream = pages[p].join('\n');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }
  objects[1] = `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageCount} >>`;

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [encoder.encode('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
  let byteOffset = chunks[0].length;
  const offsets: number[] = [];

  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(byteOffset);
    const body = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    const encoded = encoder.encode(body);
    chunks.push(encoded);
    byteOffset += encoded.length;
  }

  const xrefOffset = byteOffset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    xref += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(encoder.encode(xref + trailer));

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const bytes = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    bytes.set(c, pos);
    pos += c.length;
  }
  return { bytes, pageCount };
}

/**
 * Pure TypeScript, zero-dependency implementation of WarrantyPdfPort producing
 * a standards-compliant PDF 1.4 binary without requiring jspdf at runtime.
 */
export function createPureWarrantyPdfAdapter(): WarrantyPdfPort {
  return {
    buildActiveWarrantiesPdf(
      evaluated: EvaluatedWarranty[],
      options: WarrantyPdfOptions
    ): GeneratedWarrantyPdf {
      const generatedDateIso = options.generatedDateIso ?? getTodayIsoDate();
      const regionCfg = getRegionConfig(options.region);

      const activeItems = evaluated
        .filter((item) => item.status !== 'expired')
        .sort((a, b) => a.daysRemaining - b.daysRemaining);

      const urgentCount = activeItems.filter(
        (item) => item.daysRemaining <= URGENT_EXPIRY_ALERT_DAYS
      ).length;
      const expiringSoonCount = activeItems.filter(
        (item) => item.status === 'expiring_soon'
      ).length;
      const expiredExcludedCount = evaluated.length - activeItems.length;

      const lines: PdfLine[] = [
        {
          text: `Summary: Active=${activeItems.length} | Expiring <=30d=${urgentCount} | 60-Day RMA Window=${expiringSoonCount} | Expired Excluded=${expiredExcludedCount}`,
          bold: true,
          size: 10,
          spaceAfter: 8,
        },
        {
          text: 'HARDWARE PRODUCT & S/N | STORE & PLAN | COVERAGE DATES | STATUS',
          bold: true,
          size: 8.5,
          spaceAfter: 6,
        },
      ];

      if (activeItems.length === 0) {
        lines.push({
          text: 'No Active Warranties Found -- all tracked warranties have expired or none are registered.',
          size: 9.5,
          spaceAfter: 6,
        });
      } else {
        for (const item of activeItems) {
          const { record, expirationDate, statusLabel, remainingLabel } = item;
          const planLabel = record.storePlanName || 'Manufacturer Standard Warranty';
          const serialPart = record.serialNumber ? ` | S/N ${record.serialNumber}` : '';
          lines.push({
            text: `${record.hardwareName} (${record.categoryLabel}${serialPart})`,
            bold: true,
            size: 9.5,
            spaceAfter: 1,
          });
          lines.push({
            text: `Store: ${record.retailer} -- ${planLabel} | Buy: ${record.purchaseDate} | Exp: ${expirationDate} (${record.warrantyMonths} mos) | ${statusLabel} (${remainingLabel})`,
            size: 8.5,
            spaceAfter: 6,
          });
        }
      }

      const subtitle = `Workspace: ${options.userHandle} | Region: ${regionCfg.name} (${regionCfg.currencyCode}) | Generated: ${formatReadableDate(generatedDateIso)}`;
      const { bytes, pageCount } = encodePdf14Document(
        'SiliconIndex -- Active Hardware Warranties',
        subtitle,
        'SiliconIndex Hardware Coverage Vault | Active Warranties Summary',
        lines
      );

      const filename = `siliconindex-active-warranties-${generatedDateIso}.pdf`;
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);

      return {
        filename,
        activeCount: activeItems.length,
        pageCount,
        pdfBytes: bytes,
        pdfArrayBuffer: copy.buffer,
      };
    },
  };
}

/**
 * Generates a print-ready PDF summary of all active (non-expired) hardware
 * warranties using a zero-dependency pure TypeScript PDF 1.4 encoder by default.
 */
export function buildActiveWarrantiesPdf(
  evaluated: EvaluatedWarranty[],
  options: WarrantyPdfOptions,
  adapter: WarrantyPdfPort = createPureWarrantyPdfAdapter()
): GeneratedWarrantyPdf {
  return adapter.buildActiveWarrantiesPdf(evaluated, options);
}
