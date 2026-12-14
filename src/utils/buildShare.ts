import type {
  ComponentType,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware.ts';
import { isValidRegionCode } from './regions.ts';

const SLOT_PARAM_MAP: Array<{
  param: string;
  field: keyof Omit<PcBuildSelection, 'name' | 'storageId'>;
  expectedType: ComponentType;
}> = [
  { param: 'cpu', field: 'cpuId', expectedType: 'cpu' },
  { param: 'mb', field: 'motherboardId', expectedType: 'motherboard' },
  { param: 'gpu', field: 'gpuId', expectedType: 'gpu' },
  { param: 'ram', field: 'ramId', expectedType: 'ram' },
  { param: 'psu', field: 'psuId', expectedType: 'psu' },
  { param: 'case', field: 'caseId', expectedType: 'case' },
];

export interface ParsedBuildImportResult {
  valid: boolean;
  build?: PcBuildSelection;
  region?: RegionCode;
  importedCount: number;
  ignoredSlots: string[];
  error?: string;
}

export interface QuickShareEncodedSummary {
  shortUrl: string;
  fullUrl: string;
  compactToken: string;
  charReductionPct: number;
  encodedSlotCount: number;
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(input, 'utf8').toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(token: string): string | null {
  try {
    const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    if (typeof atob === 'function') {
      const binary = atob(padded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(padded, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Generates a short, encoded token representing the current PC build selection
 * using compact catalogue slot indices (`v1|<slotIndices>|<region>|<name>`),
 * encoded as URL-safe Base64.
 */
export function encodeQuickBuildToken(
  build: PcBuildSelection,
  catalogue: HardwareProduct[],
  region: RegionCode = 'US'
): string {
  const slotTokens = SLOT_PARAM_MAP.map((slot) => {
    const selectedId = build[slot.field];
    if (!selectedId) return '_';
    const slotItems = catalogue.filter(
      (p) => p.category === 'component' && p.componentType === slot.expectedType
    );
    const idx = slotItems.findIndex((p) => p.id === selectedId);
    if (idx >= 0) {
      return idx.toString(36);
    }
    return selectedId;
  });

  const cleanName = (build.name || 'Custom Rig').trim().slice(0, 36);
  const rawPayload = `v1|${slotTokens.join('.')}|${region}|${cleanName}`;
  return encodeBase64Url(rawPayload);
}

/**
 * Decodes a compact Quick Share token back into a validated PcBuildSelection.
 */
export function decodeQuickBuildToken(
  token: string,
  catalogue: HardwareProduct[]
): ParsedBuildImportResult {
  const decoded = decodeBase64Url(token.trim());
  if (!decoded || !decoded.startsWith('v1|')) {
    return {
      valid: false,
      importedCount: 0,
      ignoredSlots: [],
      error: 'Invalid or corrupted Quick Share build token.',
    };
  }

  const parts = decoded.split('|');
  if (parts.length < 3) {
    return {
      valid: false,
      importedCount: 0,
      ignoredSlots: [],
      error: 'Quick Share token is missing required build segments.',
    };
  }

  const slotSegment = parts[1] ?? '';
  const rawRegion = (parts[2] ?? 'US').trim().toUpperCase();
  const rawName = parts.slice(3).join('|').trim().slice(0, 60) || 'Shared Community Rig';

  const slotTokens = slotSegment.split('.');
  const nextBuild: PcBuildSelection = { name: rawName };
  const ignoredSlots: string[] = [];
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  let importedCount = 0;

  SLOT_PARAM_MAP.forEach((slot, slotIdx) => {
    const tok = slotTokens[slotIdx];
    if (!tok || tok === '_') return;

    const slotItems = catalogue.filter(
      (p) => p.category === 'component' && p.componentType === slot.expectedType
    );

    const parsedIndex = /^[0-9a-z]{1,2}$/i.test(tok) ? parseInt(tok, 36) : NaN;
    if (Number.isInteger(parsedIndex) && parsedIndex >= 0 && parsedIndex < slotItems.length) {
      nextBuild[slot.field] = slotItems[parsedIndex].id;
      importedCount += 1;
      return;
    }

    const byDirectId = byId.get(tok);
    if (byDirectId && byDirectId.category === 'component' && byDirectId.componentType === slot.expectedType) {
      nextBuild[slot.field] = byDirectId.id;
      importedCount += 1;
      return;
    }

    ignoredSlots.push(`${slot.param}=${tok}`);
  });

  if (importedCount === 0) {
    return {
      valid: false,
      importedCount: 0,
      ignoredSlots,
      error: 'Quick Share URL did not contain any matching PC components.',
    };
  }

  return {
    valid: true,
    build: nextBuild,
    region: isValidRegionCode(rawRegion) ? rawRegion : undefined,
    importedCount,
    ignoredSlots,
  };
}

export function buildQuickShareUrl(
  baseUrl: string,
  build: PcBuildSelection,
  catalogue: HardwareProduct[],
  region: RegionCode = 'US'
): QuickShareEncodedSummary {
  const compactToken = encodeQuickBuildToken(build, catalogue, region);
  const fullUrl = buildShareableBuildUrl(baseUrl, build, region);

  let shortUrl = '';
  try {
    const parsed = new URL(baseUrl);
    parsed.search = `?b=${compactToken}`;
    parsed.hash = '';
    shortUrl = parsed.toString();
  } catch {
    const cleanBase = baseUrl.split('?')[0].split('#')[0];
    shortUrl = `${cleanBase}?b=${compactToken}`;
  }

  const encodedSlotCount = SLOT_PARAM_MAP.filter((s) => Boolean(build[s.field])).length;
  const charReductionPct =
    fullUrl.length > 0
      ? Math.max(0, Math.round(((fullUrl.length - shortUrl.length) / fullUrl.length) * 100))
      : 0;

  return {
    shortUrl,
    fullUrl,
    compactToken,
    charReductionPct,
    encodedSlotCount,
  };
}

export function buildShareableBuildUrl(
  baseUrl: string,
  build: PcBuildSelection,
  region: RegionCode = 'US'
): string {
  const params = new URLSearchParams();
  params.set('tab', 'builder');
  if (build.name.trim()) {
    params.set('buildName', build.name.trim().slice(0, 60));
  }
  for (const slot of SLOT_PARAM_MAP) {
    const val = build[slot.field];
    if (val) {
      params.set(slot.param, val);
    }
  }
  params.set('region', region);

  try {
    const parsed = new URL(baseUrl);
    parsed.search = params.toString();
    parsed.hash = '';
    return parsed.toString();
  } catch {
    const cleanBase = baseUrl.split('?')[0].split('#')[0];
    return `${cleanBase}?${params.toString()}`;
  }
}

function extractQueryParams(rawInput: string): URLSearchParams | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Support pasting multi-line shareable text snippets that contain a URL
  const embeddedUrlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  if (embeddedUrlMatch) {
    try {
      return new URL(embeddedUrlMatch[0]).searchParams;
    } catch {
      return null;
    }
  }

  const questionIdx = trimmed.indexOf('?');
  const queryPart = questionIdx >= 0 ? trimmed.slice(questionIdx + 1) : trimmed;
  const withoutHash = queryPart.split('#')[0];
  if (!withoutHash.includes('=')) {
    return null;
  }
  return new URLSearchParams(withoutHash);
}

export function parseShareableBuildUrl(
  rawInput: string,
  catalogue: HardwareProduct[]
): ParsedBuildImportResult {
  const params = extractQueryParams(rawInput);
  if (!params) {
    // Allow pasting a raw compact Quick Share token directly if it starts with 'djF8' ('v1|' in base64)
    const trimmed = rawInput.trim();
    if (trimmed.startsWith('djF8')) {
      return decodeQuickBuildToken(trimmed, catalogue);
    }
    return {
      valid: false,
      importedCount: 0,
      ignoredSlots: [],
      error: 'Paste a valid SiliconIndex build share URL (e.g. ?b=... or ?tab=builder&cpu=...).',
    };
  }

  const quickToken = params.get('b')?.trim();
  if (quickToken) {
    return decodeQuickBuildToken(quickToken, catalogue);
  }

  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const rawName = params.get('buildName')?.trim().slice(0, 60) || 'Imported Shared Build';
  const nextBuild: PcBuildSelection = { name: rawName };
  const ignoredSlots: string[] = [];
  let importedCount = 0;

  for (const slot of SLOT_PARAM_MAP) {
    const candidateId = params.get(slot.param)?.trim();
    if (!candidateId) continue;
    const part = byId.get(candidateId);
    if (part && part.category === 'component' && part.componentType === slot.expectedType) {
      nextBuild[slot.field] = part.id;
      importedCount += 1;
    } else {
      ignoredSlots.push(`${slot.param}=${candidateId}`);
    }
  }

  if (importedCount === 0) {
    return {
      valid: false,
      importedCount: 0,
      ignoredSlots,
      error:
        ignoredSlots.length > 0
          ? 'None of the component IDs in that URL match indexed PC parts.'
          : 'No valid PC component parameters (cpu, mb, gpu, ram, psu, case) were found in that URL.',
    };
  }

  const rawRegion = params.get('region')?.trim().toUpperCase();
  const region = isValidRegionCode(rawRegion) ? rawRegion : undefined;

  return {
    valid: true,
    build: nextBuild,
    region,
    importedCount,
    ignoredSlots,
  };
}

export function hasShareableBuildParams(search: string): boolean {
  const params = new URLSearchParams(search);
  if (params.get('b')) return true;
  return SLOT_PARAM_MAP.some((slot) => Boolean(params.get(slot.param)));
}
