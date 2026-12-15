import QRCode from 'qrcode';
import type { HardwareProduct, PcBuildSelection, RegionCode } from '../types/hardware';
import { formatCurrency, getBestOffer } from './pricing';

const PNG_TEXT_KEYWORD = 'SiliconIndexBuild';

// CRC32 lookup table for valid PNG chunk encoding
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function uint32ToBytes(num: number): Uint8Array {
  return new Uint8Array([
    (num >>> 24) & 0xff,
    (num >>> 16) & 0xff,
    (num >>> 8) & 0xff,
    num & 0xff,
  ]);
}

function bytesToUint32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

/**
 * Embeds a standard PNG tEXt chunk before IEND containing the build share URL
 * so downloaded QR PNGs remain 100% camera-scannable AND deterministically
 * importable across every desktop/mobile browser.
 */
export function embedBuildMetadataInPng(pngBytes: Uint8Array, buildUrl: string): Uint8Array {
  // Verify PNG signature (8 bytes)
  if (pngBytes.length < 24 || pngBytes[0] !== 0x89 || pngBytes[1] !== 0x50) {
    return pngBytes;
  }

  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(PNG_TEXT_KEYWORD);
  const valBytes = encoder.encode(buildUrl);
  const data = new Uint8Array(keyBytes.length + 1 + valBytes.length);
  data.set(keyBytes, 0);
  data[keyBytes.length] = 0; // null separator
  data.set(valBytes, keyBytes.length + 1);

  const typeBytes = encoder.encode('tEXt');
  const crcInput = new Uint8Array(typeBytes.length + data.length);
  crcInput.set(typeBytes, 0);
  crcInput.set(data, typeBytes.length);
  const chunkCrc = crc32(crcInput);

  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  chunk.set(uint32ToBytes(data.length), 0);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  chunk.set(uint32ToBytes(chunkCrc), 8 + data.length);

  // Locate IEND chunk (typically the final 12 bytes)
  let offset = 8;
  let iendOffset = pngBytes.length - 12;
  while (offset + 8 <= pngBytes.length) {
    const len = bytesToUint32(pngBytes, offset);
    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7]
    );
    if (type === 'IEND') {
      iendOffset = offset;
      break;
    }
    offset += 12 + len;
  }

  const out = new Uint8Array(pngBytes.length + chunk.length);
  out.set(pngBytes.subarray(0, iendOffset), 0);
  out.set(chunk, iendOffset);
  out.set(pngBytes.subarray(iendOffset), iendOffset + chunk.length);
  return out;
}

/**
 * Extracts an embedded SiliconIndex build URL from a QR PNG file's tEXt chunk.
 */
export function extractBuildMetadataFromPng(pngBytes: Uint8Array): string | null {
  if (pngBytes.length < 24 || pngBytes[0] !== 0x89 || pngBytes[1] !== 0x50) {
    return null;
  }
  const decoder = new TextDecoder();
  let offset = 8;
  while (offset + 12 <= pngBytes.length) {
    const len = bytesToUint32(pngBytes, offset);
    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7]
    );
    if (offset + 12 + len > pngBytes.length) break;
    if (type === 'tEXt') {
      const payload = pngBytes.subarray(offset + 8, offset + 8 + len);
      const nullIdx = payload.indexOf(0);
      if (nullIdx > 0) {
        const keyword = decoder.decode(payload.subarray(0, nullIdx));
        if (keyword === PNG_TEXT_KEYWORD) {
          return decoder.decode(payload.subarray(nullIdx + 1));
        }
      }
    }
    offset += 12 + len;
  }
  return null;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Generates a crisp high-contrast scannable QR Code PNG Data URL encoding the
 * build share link (and embedding PNG tEXt metadata for cross-browser QR upload).
 */
export async function generateBuildQrDataUrl(
  shareUrl: string,
  darkMode: boolean = false
): Promise<string> {
  const rawDataUrl = await QRCode.toDataURL(shareUrl, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: darkMode ? '#0F172A' : '#0F172A',
      light: '#FFFFFF',
    },
  });

  const prefix = 'data:image/png;base64,';
  if (!rawDataUrl.startsWith(prefix)) return rawDataUrl;

  const rawBytes = base64ToUint8Array(rawDataUrl.slice(prefix.length));
  const enriched = embedBuildMetadataInPng(rawBytes, shareUrl);
  return `${prefix}${uint8ArrayToBase64(enriched)}`;
}

/**
 * Builds a concise shareable plain-text snippet combining key parts, price,
 * and the importable build URL for Discord, WhatsApp, X, or forums.
 */
export function buildShareableTextSnippet(
  build: PcBuildSelection,
  products: HardwareProduct[],
  region: RegionCode,
  shareUrl: string
): string {
  const byId = new Map(products.map((p) => [p.id, p]));
  const slotLabels: Array<[string, string | undefined]> = [
    ['CPU', build.cpuId],
    ['MB', build.motherboardId],
    ['GPU', build.gpuId],
    ['RAM', build.ramId],
    ['PSU', build.psuId],
    ['Case', build.caseId],
  ];

  const lines: string[] = [`${build.name || 'Custom PC Build'} - SiliconIndex`];
  let totalUsd = 0;
  for (const [label, id] of slotLabels) {
    if (!id) continue;
    const part = byId.get(id);
    if (!part) continue;
    totalUsd += getBestOffer(part).totalPrice;
    lines.push(`• ${label}: ${part.name}`);
  }
  lines.push(`Est. Total: ${formatCurrency(totalUsd, region)}`);
  lines.push(`Import Build: ${shareUrl}`);
  return lines.join('\n');
}
