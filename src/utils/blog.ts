import type {
  BlogCategory,
  BlogPost,
  HardwareProduct,
  PcBuildSelection,
  RegionCode,
} from '../types/hardware.ts';
import { formatCurrency, getBestOffer } from './pricing.ts';

export const BLOG_CATEGORIES: BlogCategory[] = [
  'Deep Dive',
  'Overclocking',
  'Buying Guide',
  'Market Analysis',
  'Regional Lab',
];

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'blockquote'; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' };

export type InlineToken =
  | { type: 'text'; content: string }
  | { type: 'bold'; content: string }
  | { type: 'italic'; content: string }
  | { type: 'code'; content: string };

export const INITIAL_BLOG_POSTS: BlogPost[] = [
  {
    id: 'blog-build-log-am5-5090',
    title: 'Personal Build Log: AM5 4K Flagship with Ryzen 9 9950X3D & RTX 5090',
    subtitle: 'Full component breakdown, Curve Optimizer settings, and Fractal North XL airflow telemetry from my primary workstation build.',
    category: 'Overclocking',
    author: 'enthusiast.lab',
    authorRole: 'Workspace Build Author',
    publishedAt: '2026-12-04',
    updatedAt: '2026-12-05',
    readTimeMinutes: 5,
    coverImage: '/src/assets/images/hw_pc_chassis_rig_1796471136324.jpg',
    coverCaption: 'Fig. 1 -- AM5 4K Flagship rig assembled in Fractal Design North XL Mesh with ATX 3.1 12V-2x6 routing.',
    excerpt:
      'Documenting my complete AM5 flagship workstation build: pairing the 16-core Ryzen 9 9950X3D with an RTX 5090 Founders Edition, 64GB DDR5-6000 CL28 memory, and a 1200W Platinum ATX 3.1 PSU.',
    pullQuote:
      'Pairing per-CCD Curve Optimizer offsets with a 90% GPU power target trimmed 78W from wall draw while keeping 4K path-traced framerates within 1.5% of stock.',
    body: [
      'Documenting my complete AM5 flagship workstation build: pairing the 16-core Ryzen 9 9950X3D with an RTX 5090 Founders Edition, 64GB DDR5-6000 CL28 memory, and a 1200W Platinum ATX 3.1 PSU.',
      'For daily 4K rendering and gaming, my priority was keeping acoustic output below 32 dBA at full load without leaving performance on the table. The Fractal North XL Mesh provides unrestricted front intake across three 140mm PWM fans.',
      'In BIOS, setting PBO Curve Optimizer to -20 on CCD0 (3D V-Cache) and -15 on CCD1 dropped Cinebench R24 multi-core temperatures by 9°C while holding a steady 5.65 GHz all-core clock.',
    ],
    markdownContent: `## Build Objective & Thermal Goals

Documenting my complete **AM5 4K Flagship** workstation build: pairing the 16-core **AMD Ryzen 9 9950X3D** with an **NVIDIA GeForce RTX 5090 Founders Edition**, 64GB of low-latency \`DDR5-6000 CL28\` memory, and a 1200W Platinum ATX 3.1 power supply.

> Pairing per-CCD Curve Optimizer offsets with a 90% GPU power target trimmed 78W from wall draw while keeping 4K path-traced framerates within 1.5% of stock.

### Hardware Specification Table

| Slot | Component | Key Spec |
| :--- | :--- | :--- |
| CPU | AMD Ryzen 9 9950X3D | 16C/32T · 144MB Cache · 170W |
| Motherboard | MSI MAG X870E Tomahawk WiFi | AM5 · PCIe 5.0 · 80A SPS |
| GPU | NVIDIA GeForce RTX 5090 FE | 32GB GDDR7 · 1,792 GB/s · 575W |
| Memory | G.SKILL Flare X5 64GB | DDR5-6000 CL28-36-36 |
| PSU | Corsair HX1200i ATX 3.1 | 1200W Platinum · 12V-2x6 |
| Chassis | Fractal Design North XL Mesh | 413mm GPU clearance |

### BIOS & Overclocking Profile

- **CCD0 (V-Cache Tile)**: Curve Optimizer set to \`-20\` all-core negative offset
- **CCD1 (Frequency Tile)**: Curve Optimizer set to \`-15\` with \`+100 MHz\` boost override
- **Memory Timings**: 6000 MT/s at \`1:1 UCLK=MCLK\` and \`2133 MHz FCLK\`
- **GPU Undervolt**: 2895 MHz @ 925mV via custom VF curve

\`\`\`
Cinebench R24 Multi-Core: 2,580 pts (74°C Peak Package)
3DMark Steel Nomad 4K:    14,920 pts (66°C GPU Core / 31.4 dBA)
\`\`\``,
    relatedProductIds: [
      'cpu-ryzen-9-9950x3d',
      'gpu-rtx-5090-fe',
      'mb-msi-x870e-tomahawk',
      'psu-corsair-hx1200i-atx31',
    ],
    isUserAuthored: true,
    likes: 92,
    featured: true,
  },
  {
    id: 'blog-atx31-transients-2026',
    title: 'Blackwell & RDNA 4 Power Delivery: Why ATX 3.1 Transient Headroom Matters in 2026',
    subtitle: 'Oscilloscope captures from 575W flagship GPUs show why continuous wattage ratings only tell half the story.',
    category: 'Deep Dive',
    author: 'Marcus Lindholm',
    authorRole: 'Principal Power & Thermal Analyst',
    publishedAt: '2026-12-03',
    readTimeMinutes: 6,
    coverImage: '/src/assets/images/hw_gpu_flagship_1796471141040.jpg',
    coverCaption: 'Fig. 2 -- Dual-flow-through Founders Edition thermal envelope under sustained 4K path-traced load.',
    excerpt:
      'Flagship graphics cards routinely pull sub-millisecond power excursions well past their rated TDP. Here is how ATX 3.1 12V-2x6 sense pins and high-capacitance bulk rails keep modern builds silent and rock-stable.',
    pullQuote:
      'A 1000W ATX 3.1 unit engineered for 200% power excursions consistently outperforms an older 1200W rail design under micro-second shader spikes.',
    body: [
      'During heavy 4K ray-traced scenes, modern graphics architectures transition from idle to full compute density in less than 100 microseconds. While board telemetry reports an average 575W draw on an RTX 5090 Founders Edition, high-frequency clamp measurements reveal brief excursions climbing past 820W for 1-2 milliseconds.',
      'The ATX 3.1 specification addresses this directly by tightening the 12V-2x6 connector geometry--shortening sense pins so power delivery cannot engage unless the plug is fully seated--and mandating that compliant supplies survive 200% rated power excursions without tripping Over Current Protection.',
      'In our bench testing comparing a 750W Gold unit against a Platinum-rated 1200W HX1200i ATX 3.1 supply, the higher-headroom PSU not only eliminated coil whine during frame-rate transitions, it also stayed below 24 dBA by keeping its fan curve inside the zero-RPM efficiency plateau up to 500W continuous load.',
      'When planning an enthusiast upgrade in SiliconIndex PC Builder, aim for at least 30% continuous headroom above combined CPU and GPU peak draw--especially if you plan to explore Precision Boost Overdrive or manual GPU power-limit sliders.',
    ],
    markdownContent: `## Sub-Millisecond GPU Power Excursions

During heavy 4K ray-traced scenes, modern graphics architectures transition from idle to full compute density in less than **100 microseconds**. While board telemetry reports an average \`575W\` draw on an **RTX 5090 Founders Edition**, high-frequency current clamps reveal brief excursions climbing past \`820W\` for 1-2 milliseconds.

> A 1000W ATX 3.1 unit engineered for 200% power excursions consistently outperforms an older 1200W rail design under micro-second shader spikes.

### Key ATX 3.1 & 12V-2x6 Improvements

- **Recessed Sense Pins**: Shortened by 1.5mm so high-current delivery only engages when the connector is seated flush.
- **200% Excursion Tolerance**: Certified rails sustain 2x rated output for 100 microseconds without triggering OCP trips.
- **Zero-RPM Acoustic Plateau**: Oversizing by 30% keeps Platinum supplies inside passive fanless operation during gaming.

### Bench Comparison: 750W Gold vs. 1200W Platinum ATX 3.1

In our bench testing comparing a 750W Gold unit against a Platinum-rated **Corsair HX1200i ATX 3.1** supply, the higher-headroom PSU eliminated VRM coil whine during frame-rate transitions and stayed below \`24 dBA\`.`,
    relatedProductIds: [
      'gpu-rtx-5090-fe',
      'psu-corsair-hx1200i-atx31',
      'gpu-rx-9070-xt',
    ],
    likes: 84,
    featured: true,
  },
  {
    id: 'blog-9950x3d-curve-tuning',
    title: 'Tuning the Ryzen 9 9950X3D: Per-CCD Curve Optimizer & 6000 MT/s CL28 Latency',
    subtitle: 'Extracting 9% more all-core throughput while cutting 22W of package heat on AM5.',
    category: 'Overclocking',
    author: 'Elena Kovalenko',
    authorRole: 'Silicon Validation Lead',
    publishedAt: '2026-11-28',
    readTimeMinutes: 5,
    coverImage: '/src/assets/images/hw_cpu_motherboard_1796471138372.jpg',
    coverCaption: 'Fig. 3 -- Socket AM5 X870E VRM staging during 60-minute Cinebench R24 thermal soak.',
    excerpt:
      'Second-generation 3D V-Cache stacks the SRAM beneath the compute die, unlocking real thermal headroom. We walk through safe per-core voltage offsets and 1:1 UCLK memory timings.',
    pullQuote:
      'Moving the 3D V-Cache tile underneath the Zen 5 cores removes the thermal blanket that previously capped frequency scaling.',
    body: [
      'With AMD relocating the 64MB 3D V-Cache die below the compute complex on Zen 5 X3D parts, the heat path directly to the integrated heat spreader is dramatically cleaner. That structural shift lets enthusiasts tune both voltage and clock ceilings without immediately colliding with the 89°C throttle wall.',
      'Our cleanest daily-driver profile on the MSI MAG X870E Tomahawk pairs a -20 Curve Optimizer offset on the V-Cache CCD with -15 on the frequency-focused CCD, paired with a +125 MHz Boost Clock Override. Across five Cinebench R24 multi-core loops, package temperatures fell from 84°C to 75°C while scores rose by 165 points.',
      'On the memory side, resist the urge to chase 7600 MT/s in 2:1 divider mode. A tight 64GB DDR5-6000 CL28 kit running 1:1 with FCLK at 2133 MHz delivers lower real-world gaming latency and boots reliably across every X870E BIOS revision we tested.',
    ],
    markdownContent: `## Second-Generation 3D V-Cache Architecture

With AMD relocating the **64MB 3D V-Cache** die below the compute complex on Zen 5 X3D parts, the heat path directly to the integrated heat spreader is dramatically cleaner.

> Moving the 3D V-Cache tile underneath the Zen 5 cores removes the thermal blanket that previously capped frequency scaling.

### Recommended Daily AM5 Tuning Steps

1. Enable **EXPO I** and verify \`UCLK = MCLK\` (3000 MHz controller clock for DDR5-6000).
2. Set \`FCLK\` manually to \`2133 MHz\` with \`VSOC\` capped at \`1.20V\`.
3. Configure **Per-CCD Curve Optimizer**: \`-20\` on CCD0 and \`-15\` on CCD1.
4. Run a 30-minute Cinebench R24 stability loop to confirm zero clock stretching.`,
    relatedProductIds: [
      'cpu-ryzen-9-9950x3d',
      'mb-msi-x870e-tomahawk',
      'ram-gskill-trident-64gb-6000',
    ],
    likes: 63,
    featured: true,
  },
  {
    id: 'blog-za-hardware-pricing-2026',
    title: 'South Africa Hardware Pricing Index: Wootware, Evetech & Takealot Import Parity',
    subtitle: 'Tracking ZAR exchange rates, 15% VAT, and local RMA warranty value across South African retailers.',
    category: 'Regional Lab',
    author: 'Thabo Mokoena',
    authorRole: 'EMEA & Southern Africa Market Editor',
    publishedAt: '2026-11-24',
    readTimeMinutes: 4,
    coverImage: '/src/assets/images/hw_laptop_workstation_1796471133641.jpg',
    coverCaption: 'Fig. 4 -- High-performance hardware sourced from locally backed Cape Town & Gauteng suppliers.',
    excerpt:
      'Importing flagship GPUs directly rarely beats local warranty support once customs duties and courier insurance are factored in. Here is how South African store pricing and extended RMA plans stack up.',
    pullQuote:
      'A local 2-year swap plan from a specialist supplier can save six weeks of international RMA transit when a flagship board fails.',
    body: [
      'Builders in South Africa face a unique price-to-performance equation: USD MSRP plus air freight, distributor margins, and 15% VAT typically lands components at roughly 1.18x raw Rand conversion. Watching historical dips in ZAR mode inside SiliconIndex reveals clear seasonal buying windows.',
      'Specialist PC retailers like Wootware and Progenix frequently lead on enthusiast CPUs and high-airflow enclosures, while Takealot and Evetech run aggressive bundle promos on mainstream GPUs and power supplies.',
      'Before chasing the absolute lowest checkout total, compare each store’s local RMA workflow. Selecting a store-backed local swap or collect-and-repair plan in the Warranty Vault ensures you keep serial records and local claim windows organized in one place.',
    ],
    markdownContent: `## Evaluating ZAR Landed Cost vs. Local Warranty Support

Builders in **South Africa** face a unique price-to-performance equation: USD MSRP plus air freight, distributor margins, and **15% VAT** typically lands components at roughly \`1.18x\` raw Rand conversion.

> A local 2-year swap plan from a specialist supplier can save six weeks of international RMA transit when a flagship board fails.

### Retailer Strengths Across South Africa

- **Wootware (Cape Town)**: Rapid enthusiast stock on AM5 X3D CPUs, G.SKILL CL28 memory, and local swap plans.
- **Evetech (Centurion)**: Competitive RTX 50-series upgrade bundles and door-to-door collect & repair cover.
- **Takealot**: Fast nationwide warehouse delivery on consoles, storage, and peripherals.`,
    relatedProductIds: [
      'cpu-ryzen-7-9800x3d',
      'case-fractal-north-xl',
      'gpu-rtx-5090-fe',
    ],
    likes: 51,
    featured: true,
  },
  {
    id: 'blog-handheld-oled-efficiency',
    title: 'Handheld OLED Acoustics & 15W Efficiency Curves: Why Frame Pacing Beats Peak Clocks',
    subtitle: 'Measuring 99th-percentile frametimes and battery thermals across portable consoles.',
    category: 'Market Analysis',
    author: 'Devon Brooks',
    authorRole: 'Handheld & Console Systems Editor',
    publishedAt: '2026-11-12',
    readTimeMinutes: 4,
    coverImage: '/src/assets/images/hw_console_handheld_1796471138259.jpg',
    coverCaption: 'Fig. 5 -- 90Hz HDR OLED handheld benchmarked across 8W, 12W, and 15W APU envelopes.',
    excerpt:
      'Pushing handheld APUs to 25W doubles fan noise for only a 14% FPS lift. Capping refresh rates to 45Hz on a 90Hz OLED panel transforms battery endurance and thermal comfort.',
    pullQuote:
      'Locked 45 FPS on a 90Hz OLED with sub-millisecond pixel response feels smoother than an erratic 52-60 FPS oscillation.',
    body: [
      'Portable gaming hardware lives on the steep part of the voltage-frequency curve. Between 10W and 15W, custom 6nm APUs deliver extraordinary frames per watt; beyond 18W, power draw escalates dramatically while frame-rate gains flatten out.',
      'On the Steam Deck OLED, pairing a 12W TDP cap with a 45Hz refresh lock cuts fan acoustics below 29 dBA and stretches modern RPG play sessions past four hours without sacrificing HDR contrast.',
    ],
    markdownContent: `## Sweet-Spot APU Power Envelopes

Portable gaming hardware lives on the steep part of the voltage-frequency curve. Between \`10W\` and \`15W\`, custom 6nm APUs deliver extraordinary frames per watt; beyond \`18W\`, power draw escalates while frame-rate gains flatten.

> Locked 45 FPS on a 90Hz OLED with sub-millisecond pixel response feels smoother than an erratic 52-60 FPS oscillation.

- **12W TDP + 45 FPS Lock**: 3.8 hours battery life at \`28.5 dBA\` fan noise
- **15W Stock Envelope**: 2.6 hours battery life at \`34.2 dBA\` fan noise`,
    relatedProductIds: [
      'console-steam-deck-oled-1tb',
      'console-ps5-pro',
    ],
    likes: 39,
  },
];

export function estimateReadTimeMinutes(paragraphsOrMarkdown: string[] | string): number {
  const raw = Array.isArray(paragraphsOrMarkdown)
    ? paragraphsOrMarkdown.join(' ')
    : paragraphsOrMarkdown;
  const words = raw
    .replace(/[#>*`|_-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export interface BlogValidationInput {
  title: string;
  subtitle: string;
  author: string;
  category: BlogCategory;
  bodyText: string;
}

export function validateBlogPostInput(input: BlogValidationInput): string | null {
  if (input.title.trim().length < 6) {
    return 'Headline must be at least 6 characters.';
  }
  if (input.subtitle.trim().length < 10) {
    return 'Add a concise deck or subtitle (at least 10 characters).';
  }
  if (!input.author.trim()) {
    return 'Enter an author name or community handle.';
  }
  if (input.bodyText.trim().length < 30) {
    return 'Write at least 30 characters of Markdown content.';
  }
  return null;
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function parseBlogParagraphs(markdownText: string): string[] {
  return markdownText
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith('#') &&
        !line.startsWith('|') &&
        !line.startsWith('---') &&
        !line.startsWith('```')
    )
    .map((block) =>
      block
        .replace(/^>\s+/gm, '')
        .replace(/[*`]/g, '')
        .trim()
    )
    .filter(Boolean);
}

export const splitBodyParagraphs = parseBlogParagraphs;

export function extractPlainExcerpt(markdownText: string, maxLen = 210): string {
  const paragraphs = parseBlogParagraphs(markdownText);
  const firstProse =
    paragraphs.find((p) => !p.startsWith('-') && !p.startsWith('1.')) ??
    paragraphs[0] ??
    markdownText.replace(/[#>*`|_-]/g, ' ');
  const cleaned = firstProse.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Pure deterministic Markdown block parser supporting headings, blockquotes,
 * fenced code blocks, bullet lists, numbered lists, tables, horizontal rules,
 * and prose paragraphs.
 */
export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing ```
      blocks.push({
        type: 'code',
        language,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(3, headingMatch[1].length) as 1 | 2 | 3;
      blocks.push({
        type: 'heading',
        level,
        text: headingMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        text: quoteLines.join(' '),
      });
      continue;
    }

    // Markdown Table (| col1 | col2 |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim().startsWith('|') &&
        lines[i].trim().endsWith('|')
      ) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const parseCells = (row: string) =>
        row
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());

      if (tableLines.length >= 2) {
        const headers = parseCells(tableLines[0]);
        const isSeparator = (row: string) => /^[\s|:-]+$/.test(row);
        const dataLines = isSeparator(tableLines[1]) ? tableLines.slice(2) : tableLines.slice(1);
        const rows = dataLines.map(parseCells);
        blocks.push({
          type: 'table',
          headers,
          rows,
        });
        continue;
      }
    }

    // Unordered list (- or *)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Standard prose paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('|') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: 'paragraph',
        text: paraLines.join(' '),
      });
    } else {
      i += 1;
    }
  }

  return blocks;
}

/**
 * Tokenizes inline Markdown (`code`, **bold**, *italic*) safely without dangerouslySetInnerHTML.
 */
export function parseInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        content: text.slice(lastIndex, match.index),
      });
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push({ type: 'code', content: token.slice(1, -1) });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push({ type: 'bold', content: token.slice(2, -2) });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push({ type: 'italic', content: token.slice(1, -1) });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({
      type: 'text',
      content: text.slice(lastIndex),
    });
  }

  return tokens;
}

/**
 * Generates a Markdown hardware specification table and summary block for a PC Build
 * so power users can insert their active build directly into the Markdown Blog Editor.
 */
export function generateBuildMarkdownSnippet(
  build: PcBuildSelection,
  products: HardwareProduct[],
  region: RegionCode = 'US'
): string {
  const slots: Array<{ label: string; id?: string }> = [
    { label: 'Processor (CPU)', id: build.cpuId },
    { label: 'Motherboard', id: build.motherboardId },
    { label: 'Graphics Card (GPU)', id: build.gpuId },
    { label: 'Memory (RAM)', id: build.ramId },
    { label: 'Power Supply (PSU)', id: build.psuId },
    { label: 'Chassis / Case', id: build.caseId },
  ];

  let totalPriceCents = 0n;
  let totalTdp = 65; // baseline board/fans
  const rows: string[] = [];

  for (const slot of slots) {
    if (!slot.id) continue;
    const prod = products.find((p) => p.id === slot.id);
    if (!prod) continue;
    const best = getBestOffer(prod);
    totalPriceCents += best.totalPriceCents;
    if (prod.compatibility.tdpWatts) {
      totalTdp += prod.compatibility.tdpWatts;
    }
    rows.push(
      `| ${slot.label} | **${prod.name}** | ${prod.architecture} | ${formatCurrency(best.totalPriceCents, region)} |`
    );
  }

  if (rows.length === 0) {
    return `### Hardware Build Configuration: ${build.name}\n\nNo components selected yet.`;
  }

  return [
    `### Hardware Build Configuration: ${build.name}`,
    '',
    '| Component Slot | Selected Hardware | Architecture | Best Price |',
    '| :--- | :--- | :--- | :--- |',
    ...rows,
    '',
    `- **Estimated Build Total**: \`${formatCurrency(totalPriceCents, region)}\``,
    `- **Estimated Peak System Draw**: \`${totalTdp}W\``,
  ].join('\n');
}

export function filterAndSortBlogPosts(
  posts: BlogPost[],
  category: 'all' | 'authored' | BlogCategory,
  searchQuery: string,
  sortBy: 'newest' | 'popular' = 'newest'
): BlogPost[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = posts.filter((post) => {
    if (category === 'authored' && !post.isUserAuthored) return false;
    if (category !== 'all' && category !== 'authored' && post.category !== category) {
      return false;
    }
    if (!q) return true;
    return (
      post.title.toLowerCase().includes(q) ||
      post.subtitle.toLowerCase().includes(q) ||
      post.excerpt.toLowerCase().includes(q) ||
      post.markdownContent.toLowerCase().includes(q) ||
      post.author.toLowerCase().includes(q) ||
      post.category.toLowerCase().includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'popular') {
      return b.likes - a.likes || b.publishedAt.localeCompare(a.publishedAt);
    }
    return b.publishedAt.localeCompare(a.publishedAt);
  });
}
