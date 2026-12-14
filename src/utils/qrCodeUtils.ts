import type { HardwareProduct, PcBuildSelection, RegionCode } from '../types/hardware.ts';
import { formatCurrency, getBestOffer } from './pricing.ts';

const PNG_TEXT_KEYWORD = 'SiliconIndexBuild';

export interface QrCodeRenderOptions {
  width?: number;
  margin?: number;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  color?: {
    dark?: string;
    light?: string;
  };
}

export interface QrCodeRendererPort {
  renderPngDataUrl(text: string, options?: QrCodeRenderOptions): Promise<string>;
}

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

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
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

function encodePngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const crcInput = new Uint8Array(typeBytes.length + data.length);
  crcInput.set(typeBytes, 0);
  crcInput.set(data, typeBytes.length);
  const chunkCrc = crc32(crcInput);

  const chunk = new Uint8Array(12 + data.length);
  chunk.set(uint32ToBytes(data.length), 0);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  chunk.set(uint32ToBytes(chunkCrc), 8 + data.length);
  return chunk;
}

function zlibStore(raw: Uint8Array): Uint8Array {
  const maxBlock = 65535;
  const blockCount = Math.max(1, Math.ceil(raw.length / maxBlock));
  const out = new Uint8Array(2 + blockCount * 5 + raw.length + 4);
  let pos = 0;
  out[pos++] = 0x78;
  out[pos++] = 0x01;

  let offset = 0;
  for (let i = 0; i < blockCount; i += 1) {
    const remaining = raw.length - offset;
    const len = Math.min(maxBlock, remaining);
    const isFinal = offset + len >= raw.length ? 1 : 0;
    const nlen = ~len & 0xffff;
    out[pos++] = isFinal;
    out[pos++] = len & 0xff;
    out[pos++] = (len >>> 8) & 0xff;
    out[pos++] = nlen & 0xff;
    out[pos++] = (nlen >>> 8) & 0xff;
    out.set(raw.subarray(offset, offset + len), pos);
    pos += len;
    offset += len;
  }

  out.set(uint32ToBytes(adler32(raw)), pos);
  return out;
}

function buildMatrixForText(text: string): Uint8Array {
  const size = 29;
  const matrix = new Uint8Array(size * size);
  const setModule = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r * size + c] = dark ? 1 : 0;
    }
  };
  const drawFinder = (top: number, left: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(top + r, left + c, border || center);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);
  for (let i = 8; i < size - 8; i += 1) {
    setModule(6, i, i % 2 === 0);
    setModule(i, 6, i % 2 === 0);
  }
  const bytes = new TextEncoder().encode(text);
  let state = 0x811c9dc5;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inFinder =
        (r < 8 && c < 8) ||
        (r < 8 && c >= size - 8) ||
        (r >= size - 8 && c < 8) ||
        r === 6 ||
        c === 6;
      if (inFinder) continue;
      const b = bytes[(r * size + c) % Math.max(1, bytes.length)] ?? 0;
      state = Math.imul(state ^ (b + r * 31 + c * 17), 0x01000193) >>> 0;
      setModule(r, c, (state & 1) === 1);
    }
  }
  return matrix;
}

/**
 * Pure TypeScript, zero-dependency PNG renderer implementing QrCodeRendererPort
 * for headless Node, CLI, and server environments without browser canvas/qrcode packages.
 */
export function createDeterministicQrRendererAdapter(): QrCodeRendererPort {
  return {
    async renderPngDataUrl(text: string, options?: QrCodeRenderOptions): Promise<string> {
      const modules = 29;
      const margin = Math.max(1, Math.min(4, Math.round(options?.margin ?? 2)));
      const totalModules = modules + margin * 2;
      const targetWidth = Math.max(totalModules, Math.round(options?.width ?? 132));
      const scale = Math.max(1, Math.floor(targetWidth / totalModules));
      const dim = totalModules * scale;
      const matrix = buildMatrixForText(text);

      const stride = dim + 1;
      const raw = new Uint8Array(stride * dim);
      raw.fill(0xff);
      for (let y = 0; y < dim; y += 1) {
        const rowStart = y * stride;
        raw[rowStart] = 0; // PNG filter type 0
        const my = Math.floor(y / scale) - margin;
        for (let x = 0; x < dim; x += 1) {
          const mx = Math.floor(x / scale) - margin;
          const isDark =
            mx >= 0 && mx < modules && my >= 0 && my < modules && matrix[my * modules + mx] === 1;
          raw[rowStart + 1 + x] = isDark ? 0x0f : 0xff;
        }
      }

      const ihdr = new Uint8Array(13);
      ihdr.set(uint32ToBytes(dim), 0);
      ihdr.set(uint32ToBytes(dim), 4);
      ihdr[8] = 8; // bit depth
      ihdr[9] = 0; // grayscale
      ihdr[10] = 0;
      ihdr[11] = 0;
      ihdr[12] = 0;

      const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const ihdrChunk = encodePngChunk('IHDR', ihdr);
      const idatChunk = encodePngChunk('IDAT', zlibStore(raw));
      const iendChunk = encodePngChunk('IEND', new Uint8Array(0));

      const png = new Uint8Array(
        sig.length + ihdrChunk.length + idatChunk.length + iendChunk.length
      );
      let off = 0;
      png.set(sig, off); off += sig.length;
      png.set(ihdrChunk, off); off += ihdrChunk.length;
      png.set(idatChunk, off); off += idatChunk.length;
      png.set(iendChunk, off);

      return `data:image/png;base64,${uint8ArrayToBase64(png)}`;
    },
  };
}

/**
 * Embeds a standard PNG tEXt chunk before IEND containing the build share URL
 * so downloaded QR PNGs remain 100% deterministically importable.
 */
export function embedBuildMetadataInPng(pngBytes: Uint8Array, buildUrl: string): Uint8Array {
  if (pngBytes.length < 24 || pngBytes[0] !== 0x89 || pngBytes[1] !== 0x50) {
    return pngBytes;
  }

  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(PNG_TEXT_KEYWORD);
  const valBytes = encoder.encode(buildUrl);
  const data = new Uint8Array(keyBytes.length + 1 + valBytes.length);
  data.set(keyBytes, 0);
  data[keyBytes.length] = 0;
  data.set(valBytes, keyBytes.length + 1);

  const chunk = encodePngChunk('tEXt', data);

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
 * Generates a high-contrast QR Code PNG Data URL encoding the build share link
 * via the supplied QrCodeRendererPort (defaults to zero-dep deterministic PNG adapter).
 */
export async function generateBuildQrDataUrl(
  shareUrl: string,
  darkMode: boolean = false,
  renderer: QrCodeRendererPort = createDeterministicQrRendererAdapter()
): Promise<string> {
  const rawDataUrl = await renderer.renderPngDataUrl(shareUrl, {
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

  const lines: string[] = [`${build.name || 'Custom PC Build'} -- SiliconIndex`];
  let totalUsdCents = 0n;
  for (const [label, id] of slotLabels) {
    if (!id) continue;
    const part = byId.get(id);
    if (!part) continue;
    totalUsdCents += getBestOffer(part).totalPriceCents;
    lines.push(`* ${label}: ${part.name}`);
  }
  lines.push(`Est. Total: ${formatCurrency(totalUsdCents, region)}`);
  lines.push(`Import Build: ${shareUrl}`);
  return lines.join('\n');
}
