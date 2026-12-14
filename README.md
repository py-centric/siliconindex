# SiliconIndex (Hardware Compatibility, Pricing & Telemetry Engine)

- **Origin**: `siliconindex.zip` (`sha256: a7bdb878de0c`)
- **Category**: `future-salvage` (`status = "future-stash"`, `disposition = "standalone"` with L2 salvage)
- **License Posture**: `osi-permissive` (`MIT`)

## Architectural Overview

Pure TypeScript PC hardware intelligence, compatibility, and multi-region economics core covering 25 utility engines over a typed hardware catalogue (`src/types/hardware.ts`, `src/data/catalogue.ts`):

- **Build Compatibility, Thermal & Power (`compatibility.ts`, `thermalAndPowerWarnings.ts`, `buildHealth.ts`)**: Socket/memory/PCIe validation, chassis GPU length and radiator clearance checks, PSU 85% transient ceiling alerts, upgrade-path deltas, and health scoring.
- **Multi-Region BigInt Pricing & Volatility (`regions.ts`, `pricing.ts`, `builderCostAndSearch.ts`, `priceVolatilityAndReleases.ts`)**: Strict `bigint` minor-unit (`*Cents`) conversions across US, ZA (Wootware/Evetech/Takealot/Dreamware/Progenix + 15% VAT & import factor), GB, EU, and AU using fixed-point integer basis points (`exchangeRateBps`, `vatImportFactorBps`), tax impact reports, price alert evaluation, and 6-month volatility bands.
- **Port-Decoupled Zero-Dependency Media Exports (`qrCodeUtils.ts`, `warrantyPdf.ts`, `buildExport.ts`)**:
  - `QrCodeRendererPort` with a pure TypeScript deterministic PNG (zlib RFC 1951 + CRC-32 + `tEXt` chunk metadata) adapter (`qrcode` decoupled).
  - `WarrantyPdfPort` with a pure TypeScript multi-page PDF 1.4 binary adapter (`jspdf` decoupled).
  - `renderBuildSummaryCard` (HTML Canvas) excluded from the Node `index.ts` barrel.

## Constitutional Retrofits Applied

1. **Integer Minor Units (`[INV-ZAR-CENTS]`)**: Retrofitted all 132 `catalogue.ts` price/shipping/MSRP literals, `buildPriceHistory`, `types/hardware.ts`, `regions.ts`, `pricing.ts`, `builderCostAndSearch.ts`, `buildVersionsAndAnalytics.ts`, `priceVolatilityAndReleases.ts`, `compatibility.ts`, `filtering.ts`, `communityBuilds.ts`, `productShare.ts`, `recommendations.ts`, `gpuBenchmarks.ts`, `blog.ts`, `qrCodeUtils.ts`, and `buildExport.ts` to strict `bigint` `*Cents` (`100n` minor units per currency unit) and added `formatZarCents`.
2. **Upstream Bug Fix**: Fixed OEM Direct storefront detection in `trustAndUpgradability.ts` (`brandMeta.key === 'custom'`) so `Apple Direct` correctly resolves to `'platinum'` tier.
3. **Typography (`[INV-TYPOGRAPHY]`) & Erasable ESM**: Zero Unicode em-dash (`U+2014`) or en-dash (`U+2013`), explicit `.ts` relative imports, `import type` qualifiers, and zero `vendor-ai-sdk` dependencies.

## Verification

```bash
node --experimental-strip-types --test stash/future-salvage/siliconindex/src/utils/*.test.ts
node --experimental-strip-types --input-type=module -e "import * as m from './stash/future-salvage/siliconindex/index.ts'; console.log('siliconindex exports:', Object.keys(m).length)"
```
