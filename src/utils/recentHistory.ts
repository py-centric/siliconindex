import type { HardwareProduct } from '../types/hardware.ts';

export const MAX_RECENT_ITEMS = 5;

/**
 * Records a viewed product ID at the front of the recent history list,
 * deduplicating prior entries and capping the list at `maxItems` (default 5).
 */
export function recordRecentlyViewedProduct(
  currentIds: string[],
  productId: string,
  maxItems: number = MAX_RECENT_ITEMS
): string[] {
  const normalized = productId.trim();
  if (!normalized || maxItems <= 0) {
    return currentIds.slice(0, Math.max(0, maxItems));
  }
  const deduplicated = currentIds.filter((id) => id !== normalized);
  return [normalized, ...deduplicated].slice(0, maxItems);
}

/**
 * Resolves stored recent product IDs against the current catalogue in exact
 * recency order, ignoring unknown or stale IDs.
 */
export function resolveRecentlyViewedProducts(
  recentIds: string[],
  catalogue: HardwareProduct[],
  maxItems: number = MAX_RECENT_ITEMS
): HardwareProduct[] {
  if (maxItems <= 0 || recentIds.length === 0) return [];
  const byId = new Map<string, HardwareProduct>();
  for (const item of catalogue) {
    byId.set(item.id, item);
  }
  const resolved: HardwareProduct[] = [];
  const seen = new Set<string>();
  for (const id of recentIds) {
    if (seen.has(id)) continue;
    const match = byId.get(id);
    if (match) {
      resolved.push(match);
      seen.add(id);
      if (resolved.length >= maxItems) break;
    }
  }
  return resolved;
}

/**
 * Looks up a structured spec value from a product's `specs` array by matching
 * against ordered label candidates (exact case-insensitive match first, then substring).
 */
export function findProductSpecValue(
  product: HardwareProduct,
  labelCandidates: string[]
): string | null {
  const loweredCandidates = labelCandidates.map((c) => c.toLowerCase());
  for (const candidate of loweredCandidates) {
    const exact = product.specs.find((s) => s.label.toLowerCase() === candidate);
    if (exact) return exact.value;
  }
  for (const candidate of loweredCandidates) {
    const partial = product.specs.find((s) =>
      s.label.toLowerCase().includes(candidate)
    );
    if (partial) return partial.value;
  }
  return null;
}

export interface EnthusiastHighlightSpec {
  id: 'gpu' | 'npu' | 'cpu_profiles' | 'cooling_fans';
  label: string;
  value: string;
}

/**
 * Extracts key enthusiast telemetry specs (GPU, NPU / AI Engine, CPU Profiles,
 * and Cooling Fans) from a product's structured spec sheet for quick inspection
 * and side-by-side comparison.
 */
export function getEnthusiastHighlightSpecs(
  product: HardwareProduct
): EnthusiastHighlightSpec[] {
  const definitions: Array<{
    id: EnthusiastHighlightSpec['id'];
    label: string;
    candidates: string[];
  }> = [
    {
      id: 'gpu',
      label: 'GPU',
      candidates: ['GPU', 'Graphics', 'Integrated GPU', 'GPU Architecture', 'GPU Support'],
    },
    {
      id: 'npu',
      label: 'NPU / AI Engine',
      candidates: ['NPU / AI Engine', 'AI / Tensor Compute', 'NPU', 'Neural Engine'],
    },
    {
      id: 'cpu_profiles',
      label: 'CPU Profiles',
      candidates: ['CPU Profiles', 'CPU OC Profiles', 'BIOS / Power Profiles', 'Profiles', 'Operating Profiles'],
    },
    {
      id: 'cooling_fans',
      label: 'Cooling Fans',
      candidates: ['Cooling Fans', 'Recommended Cooling', 'Fan Headers'],
    },
  ];

  const results: EnthusiastHighlightSpec[] = [];
  for (const def of definitions) {
    const value = findProductSpecValue(product, def.candidates);
    if (value) {
      results.push({ id: def.id, label: def.label, value });
    }
  }
  return results;
}
