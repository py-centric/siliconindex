import { jsPDF } from 'jspdf';
import type { RegionCode } from '../types/hardware';
import { getRegionConfig } from './regions';
import {
  formatReadableDate,
  getTodayIsoDate,
  URGENT_EXPIRY_ALERT_DAYS,
  type EvaluatedWarranty,
} from './warranty';

export interface WarrantyPdfOptions {
  userHandle: string;
  region: RegionCode;
  generatedDateIso?: string;
}

export interface GeneratedWarrantyPdf {
  doc: jsPDF;
  filename: string;
  activeCount: number;
  pdfArrayBuffer: ArrayBuffer;
}

/**
 * Generates a print-ready PDF summary of all active (non-expired) hardware
 * warranties, including product names, store warranty plans, expiration dates,
 * and countdown statuses.
 */
export function buildActiveWarrantiesPdf(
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

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.roundedRect(margin, margin, contentWidth, 74, 10, 10, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('SiliconIndex - Active Hardware Warranties', margin + 18, margin + 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(
    `Workspace: ${options.userHandle}   |   Region: ${regionCfg.name} (${regionCfg.currencyCode})   |   Generated: ${formatReadableDate(generatedDateIso)}`,
    margin + 18,
    margin + 52
  );

  // Summary Metrics Row
  let cursorY = margin + 94;
  const cardGap = 10;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const metricCards = [
    {
      label: 'Active Warranties',
      value: String(activeItems.length),
      accent: [5, 150, 105] as [number, number, number],
    },
    {
      label: 'Expiring <= 30 Days',
      value: String(urgentCount),
      accent: [217, 119, 6] as [number, number, number],
    },
    {
      label: 'Within 60-Day RMA',
      value: String(expiringSoonCount),
      accent: [37, 99, 235] as [number, number, number],
    },
    {
      label: 'Expired Excluded',
      value: String(expiredExcludedCount),
      accent: [100, 116, 139] as [number, number, number],
    },
  ];

  metricCards.forEach((card, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cursorY, cardWidth, 52, 6, 6, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 10, cursorY + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.text(card.value, x + 10, cursorY + 39);
  });

  cursorY += 74;

  // Table Columns
  const colProductX = margin + 8;
  const colStoreX = margin + 195;
  const colDatesX = margin + 335;
  const colStatusX = margin + 430;

  const drawTableHeader = (y: number) => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 24, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('HARDWARE PRODUCT & S/N', colProductX, y + 15);
    doc.text('STORE & PLAN', colStoreX, y + 15);
    doc.text('COVERAGE DATES', colDatesX, y + 15);
    doc.text('STATUS', colStatusX, y + 15);
    return y + 24;
  };

  if (activeItems.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, cursorY, contentWidth, 64, 8, 8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(51, 65, 85);
    doc.text('No Active Warranties Found', margin + 16, cursorY + 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'All currently tracked warranties have expired or no hardware items have been registered yet.',
      margin + 16,
      cursorY + 46
    );
  } else {
    cursorY = drawTableHeader(cursorY);

    for (let i = 0; i < activeItems.length; i += 1) {
      const item = activeItems[i];
      const { record, expirationDate, status, statusLabel, remainingLabel } = item;

      const productLines = doc.splitTextToSize(record.hardwareName, 178) as string[];
      const planLabel = record.storePlanName || 'Manufacturer Standard Warranty';
      const storeLines = doc.splitTextToSize(`${record.retailer} - ${planLabel}`, 132) as string[];
      const maxTextLines = Math.max(productLines.length, storeLines.length);
      const rowHeight = Math.max(44, 18 + maxTextLines * 11 + (record.serialNumber ? 12 : 0));

      if (cursorY + rowHeight > pageHeight - 56) {
        doc.addPage();
        cursorY = drawTableHeader(margin);
      }

      if (i % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, cursorY, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, cursorY + rowHeight, margin + contentWidth, cursorY + rowHeight);

      // Column 1: Product Name + Category + Serial
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(productLines, colProductX, cursorY + 15);

      const metaY = cursorY + 15 + productLines.length * 11;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      const serialMeta = record.serialNumber
        ? `${record.categoryLabel} · S/N ${record.serialNumber}`
        : record.categoryLabel;
      doc.text(serialMeta, colProductX, metaY);

      // Column 2: Store & Warranty Plan
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      doc.text(storeLines, colStoreX, cursorY + 15);

      // Column 3: Dates
      doc.setFont('courier', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(`Buy: ${record.purchaseDate}`, colDatesX, cursorY + 15);
      doc.text(`Exp: ${expirationDate}`, colDatesX, cursorY + 27);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`${record.warrantyMonths} mos total`, colDatesX, cursorY + 38);

      // Column 4: Status & Countdown
      const isUrgent = item.daysRemaining <= URGENT_EXPIRY_ALERT_DAYS;
      if (isUrgent) {
        doc.setTextColor(180, 83, 9); // amber-700
      } else if (status === 'expiring_soon') {
        doc.setTextColor(217, 119, 6); // amber-600
      } else {
        doc.setTextColor(4, 120, 87); // emerald-700
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(statusLabel, colStatusX, cursorY + 15);

      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      doc.text(remainingLabel, colStatusX, cursorY + 28);

      cursorY += rowHeight;
    }
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `SiliconIndex Hardware Coverage Vault · Active Warranties Summary · Page ${p} of ${pageCount}`,
      margin,
      pageHeight - 24
    );
  }

  const filename = `siliconindex-active-warranties-${generatedDateIso}.pdf`;
  const pdfArrayBuffer = doc.output('arraybuffer');

  return {
    doc,
    filename,
    activeCount: activeItems.length,
    pdfArrayBuffer,
  };
}

export function downloadActiveWarrantiesPdf(
  evaluated: EvaluatedWarranty[],
  options: WarrantyPdfOptions
): { filename: string; activeCount: number } {
  const { doc, filename, activeCount } = buildActiveWarrantiesPdf(evaluated, options);
  doc.save(filename);
  return { filename, activeCount };
}
