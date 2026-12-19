import { readFileSync } from "node:fs";
import { buildStackTokenSnippet, detectProjectStack } from "./stack.js";
import type {
  DesignStyle,
  GetLayoutInput,
  GetLayoutResult,
  LayoutBlueprint,
  PickStyleInput,
  PickStyleResult,
} from "./types.js";

const stylesUrl = new URL("../data/styles.json", import.meta.url);
const layoutsUrl = new URL("../data/layouts.json", import.meta.url);

let cachedStyles: DesignStyle[] | null = null;
let cachedLayouts: LayoutBlueprint[] | null = null;

export function loadStyles(): DesignStyle[] {
  if (!cachedStyles) {
    cachedStyles = JSON.parse(readFileSync(stylesUrl, "utf8")) as DesignStyle[];
  }
  return cachedStyles;
}

const LOCAL_TRUST_TOKENS = new Set([
  "local",
  "hospitality",
  "restaurant",
  "cafe",
  "bakery",
  "clinic",
  "dental",
  "salon",
  "spa",
  "hotel",
  "courtyard",
  "landscaping",
  "garden",
  "plumber",
  "contractor",
  "retail",
  "barbershop",
  "veterinary",
  "fitness",
  "gym",
]);

const HARDWARE_LUXURY_DEV_TOKENS = new Set([
  "hardware",
  "audio",
  "acoustic",
  "monitor",
  "monitors",
  "speaker",
  "camera",
  "watch",
  "industrial",
  "cnc",
  "synth",
  "automotive",
  "aerospace",
  "robotics",
  "electronics",
  "luxury",
  "fashion",
  "developer",
  "developer-tools",
  "devtools",
  "api",
  "infrastructure",
  "database",
  "cloud",
  "security",
  "saas",
  "enterprise",
  "telemetry",
  "billing",
  "ai",
  "cli",
  "sdk",
]);

function buildDoNotInclude(
  tokens: string[],
  styleId?: string,
  layoutId?: string,
): string[] {
  const tokenSet = new Set(tokens.map((t) => t.toLowerCase()));
  const isLocalService = Array.from(tokenSet).some((t) => LOCAL_TRUST_TOKENS.has(t));
  const isHardwareOrLuxury =
    Array.from(tokenSet).some((t) =>
      [
        "hardware",
        "audio",
        "acoustic",
        "monitor",
        "monitors",
        "speaker",
        "camera",
        "watch",
        "industrial",
        "cnc",
        "synth",
        "luxury",
        "automotive",
        "robotics",
        "electronics",
      ].includes(t),
    ) ||
    styleId === "hardware-manual" ||
    styleId === "anodized-hardware" ||
    styleId === "nocturne-luxury" ||
    layoutId === "hardware-cinema";

  const isDevOrEnterprise =
    Array.from(tokenSet).some((t) => HARDWARE_LUXURY_DEV_TOKENS.has(t)) ||
    styleId === "architectural-mono" ||
    styleId === "obsidian-terminal" ||
    styleId === "clinical-precision" ||
    layoutId === "studio-split-asymmetric" ||
    layoutId === "saas-product-showcase" ||
    layoutId === "developer-docs-hub" ||
    layoutId === "dashboard-operational";

  const bans: string[] = [];

  if (!isLocalService && (isHardwareOrLuxury || isDevOrEnterprise || layoutId === "portfolio-monograph")) {
    bans.push("Google Reviews star bars (strictly off-domain; reserve only for local services, clinics, or hospitality)");
  }

  if (isHardwareOrLuxury) {
    bans.push("Floating '+' hotspots over empty studio background walls");
    bans.push("Timid 50/50 split hero on washed-out gray (#EAECEF) with dual stacked black+white rectangular CTA boxes");
    bans.push("4-column spec strips and forced peeking carousels reusing the hero photo");
  } else if (isDevOrEnterprise) {
    bans.push("Floating '+' photo hotspots or forced peeking image carousels");
    bans.push("4-column single-metric KPI strips and 01-04 indexed capability lists");
    bans.push("Dead static CSS mock charts or fake 3-cube 2D canvases");
  } else {
    bans.push("Floating '+' hotspots over empty sky/background wall or instructional 'Tap any +' helper pills");
    bans.push("4-column single-metric stat strips and 01-04 indexed feature rows");
  }

  bans.push("Duplicate hero image reused in lower sections or carousel cards");
  bans.push("LLM brochure slogans ('Two X. One Y.', 'shaped by', 'quiet light', 'tailored to') and dot-chained mono eyebrows ('City · Model · Batch 04')");

  return bans;
}

const STYLE_ID_ALIASES: Record<string, string> = {
  "obsidian-craft": "obsidian-terminal",
  "obsidian-studio": "obsidian-terminal",
  "industrial-grid": "hardware-manual",
  "machined-studio": "anodized-hardware",
};

export function getStyleById(styleId: string): DesignStyle | undefined {
  const normalized = styleId.trim().toLowerCase();
  const resolvedId = STYLE_ID_ALIASES[normalized] ?? normalized;
  return loadStyles().find((s) => s.id === resolvedId);
}

export function loadLayouts(): LayoutBlueprint[] {
  if (!cachedLayouts) {
    cachedLayouts = JSON.parse(readFileSync(layoutsUrl, "utf8")) as LayoutBlueprint[];
  }
  return cachedLayouts;
}

function tokenize(value?: string): string[] {
  if (!value) return [];
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function generateCssVariables(style: DesignStyle): string {
  const { palette, contrastBand, typography, radii, spacing, motion } = style;
  return [
    `:root {`,
    `  /* Palette (${style.name}) */`,
    `  --bg: ${palette.bg};`,
    `  --surface: ${palette.surface};`,
    `  --surface-alt: ${palette.surfaceAlt};`,
    `  --ink: ${palette.text};`,
    `  --muted: ${palette.textMuted};`,
    `  --border: ${palette.border};`,
    `  --accent: ${palette.accent};`,
    `  --accent-fg: ${palette.accentText};`,
    `  --contrast-bg: ${contrastBand.bg};`,
    `  --contrast-surface: ${contrastBand.surface};`,
    `  --contrast-ink: ${contrastBand.ink};`,
    `  --contrast-muted: ${contrastBand.muted};`,
    `  --contrast-border: ${contrastBand.border};`,
    `  --color-bg: ${palette.bg};`,
    `  --color-surface: ${palette.surface};`,
    `  --color-surface-alt: ${palette.surfaceAlt};`,
    `  --color-text: ${palette.text};`,
    `  --color-text-muted: ${palette.textMuted};`,
    `  --color-border: ${palette.border};`,
    `  --color-accent: ${palette.accent};`,
    `  --color-accent-text: ${palette.accentText};`,
    `  --color-danger: ${palette.danger};`,
    `  --color-success: ${palette.success};`,
    ``,
    `  /* Typography */`,
    `  --font-display: "${typography.displayFont}", serif;`,
    `  --font-body: "${typography.bodyFont}", system-ui, sans-serif;`,
    `  --font-mono: "${typography.monoFont}", ui-monospace, monospace;`,
    `  --font-display-weight: ${typography.displayWeight};`,
    `  --tracking-display: ${typography.trackingDisplay};`,
    ``,
    `  /* Geometry & Spacing */`,
    `  --radius-sm: ${radii.sm};`,
    `  --radius-md: ${radii.md};`,
    `  --radius-lg: ${radii.lg};`,
    `  --radius-pill: ${radii.pill};`,
    `  --space-unit: ${spacing.baseUnit};`,
    `  --space-section-y: ${spacing.sectionY};`,
    `  --container-max: ${spacing.containerMax};`,
    ``,
    `  /* Motion */`,
    `  --ease-standard: ${motion.easing};`,
    `  --duration-fast: ${motion.durationFast};`,
    `  --duration-base: ${motion.durationBase};`,
    `}`,
  ].join("\n");
}

export function generateTailwindTheme(style: DesignStyle): string {
  const { palette, typography, radii } = style;
  return [
    `@theme {`,
    `  --color-bg: ${palette.bg};`,
    `  --color-surface: ${palette.surface};`,
    `  --color-surface-alt: ${palette.surfaceAlt};`,
    `  --color-ink: ${palette.text};`,
    `  --color-ink-muted: ${palette.textMuted};`,
    `  --color-border: ${palette.border};`,
    `  --color-accent: ${palette.accent};`,
    `  --color-accent-fg: ${palette.accentText};`,
    `  --font-display: "${typography.displayFont}", serif;`,
    `  --font-sans: "${typography.bodyFont}", system-ui, sans-serif;`,
    `  --font-mono: "${typography.monoFont}", ui-monospace, monospace;`,
    `  --radius-sm: ${radii.sm};`,
    `  --radius-md: ${radii.md};`,
    `  --radius-lg: ${radii.lg};`,
    `}`,
  ].join("\n");
}

export function pickStyle(input: PickStyleInput): PickStyleResult {
  const styles = loadStyles();
  const domainTokens = tokenize(input.domain);
  const toneTokens = tokenize(input.tone);
  const productTokens = tokenize(input.product);
  const seed = `${input.product}|${input.domain ?? ""}|${input.tone ?? ""}|${input.mode ?? ""}`.toLowerCase();

  let best: { style: DesignStyle; score: number; reasons: string[]; tieBreaker: number } | null = null;

  for (const style of styles) {
    let score = 0;
    const reasons: string[] = [];

    if (input.mode) {
      if (style.mode === input.mode) {
        score += 30;
        reasons.push(`mode:${style.mode}`);
      } else {
        score -= 25;
      }
    }

    for (const token of domainTokens) {
      if (style.domains.includes(token)) {
        score += 24;
        reasons.push(`domain:${token}`);
      } else if (style.domains.some((d) => d.includes(token) || token.includes(d))) {
        score += 12;
        reasons.push(`domain~${token}`);
      }
    }

    for (const token of toneTokens) {
      if (style.tones.includes(token)) {
        score += 18;
        reasons.push(`tone:${token}`);
      } else if (style.tones.some((t) => t.includes(token) || token.includes(t))) {
        score += 9;
        reasons.push(`tone~${token}`);
      }
    }

    for (const token of productTokens) {
      if (style.domains.includes(token)) {
        score += 14;
        reasons.push(`product-domain:${token}`);
      }
      if (style.tones.includes(token)) {
        score += 10;
        reasons.push(`product-tone:${token}`);
      }
      if (style.id.includes(token) || style.name.toLowerCase().includes(token)) {
        score += 8;
        reasons.push(`name:${token}`);
      }
    }

    const tieBreaker = fnv1aHash(`${seed}:${style.id}`) % 1000;

    if (
      !best ||
      score > best.score ||
      (score === best.score && tieBreaker > best.tieBreaker)
    ) {
      best = { style, score, reasons, tieBreaker };
    }
  }

  const chosen = best!;
  const matchedReasons =
    chosen.reasons.length > 0
      ? Array.from(new Set(chosen.reasons))
      : [`deterministic-seed:${chosen.style.id}`];

  const cssVariables = generateCssVariables(chosen.style);
  const tailwindTheme = generateTailwindTheme(chosen.style);
  const detectedStack = detectProjectStack(input.projectDir, input.format ?? "auto");
  const tokenSnippet = buildStackTokenSnippet(detectedStack.format, cssVariables, tailwindTheme, {
    label: chosen.style.name,
    bg: chosen.style.palette.bg,
    surface: chosen.style.palette.surface,
    surfaceAlt: chosen.style.palette.surfaceAlt,
    ink: chosen.style.palette.text,
    muted: chosen.style.palette.textMuted,
    border: chosen.style.palette.border,
    accent: chosen.style.palette.accent,
    accentFg: chosen.style.palette.accentText,
    displayFont: chosen.style.typography.displayFont,
    bodyFont: chosen.style.typography.bodyFont,
    monoFont: chosen.style.typography.monoFont,
    radiusSm: chosen.style.radii.sm,
    radiusMd: chosen.style.radii.md,
    radiusLg: chosen.style.radii.lg,
    containerMax: chosen.style.spacing.containerMax,
  });

  const allInputTokens = [...domainTokens, ...toneTokens, ...productTokens];
  const doNotInclude = buildDoNotInclude(allInputTokens, chosen.style.id);

  return {
    style: chosen.style,
    score: Math.max(0, chosen.score),
    matchedReasons,
    detectedStack,
    tokenSnippet,
    cssVariables,
    tailwindTheme,
    doNotInclude,
    implementationRules: [
      `Load fonts via: ${chosen.style.typography.googleFontsUrl}`,
      `Maintain >= 4.5:1 text contrast (primary ink ${chosen.style.palette.text} on ${chosen.style.palette.bg}) and apply text-wrap: balance on display headings to prevent final-line orphans.`,
      `Polarity contrast: ${chosen.style.contrastBand.rule} (--contrast-bg: ${chosen.style.contrastBand.bg}). Use translucent backdrop-filter blur or scroll-aware polarity on sticky headers over dark bands.`,
      `Tactile primary CTA (${chosen.style.tactileButton.shape}): ${chosen.style.tactileButton.iconSpec} Press scale: ${chosen.style.tactileButton.pressScale}.`,
      `Domain authenticity & Context Gates: Never force Google Reviews, '+' photo hotspots, or peeking carousels onto off-domain brands. Use unique imagery in every section (never repeat the hero photo) and keep a visible mobile nav/menu trigger on 390x844 with the hero visual above y=560px.`,
      `Write plainspoken human copy: ban 'Two X. One Y.' slogans, 'shaped by' / 'quiet light' / 'tailored to' brochure phrasing, and dot-chained mono eyebrow templates.`,
      ...chosen.style.antiPatterns.map((rule) => `Avoid: ${rule}`),
    ],
  };
}

function buildWireframe(layout: LayoutBlueprint, density: "airy" | "balanced" | "compact"): string {
  const gapNote =
    density === "airy"
      ? "section-gap: 112px"
      : density === "compact"
        ? "section-gap: 56px"
        : "section-gap: 88px";

  const lines: string[] = [
    `# ${layout.name} (${layout.pageType} | ${gapNote})`,
    `Grid: ${layout.gridSystem}`,
    `Above the fold: ${layout.aboveTheFoldRule}`,
    ``,
  ];

  layout.sections.forEach((section, index) => {
    const num = String(index + 1).padStart(2, "0");
    lines.push(`[${num}] ${section.name} — ${section.grid}`);
    lines.push(`     Elements: ${section.elements.join(" | ")}`);
    lines.push(`     Rule: ${section.antiClicheRule}`);
  });

  return lines.join("\n");
}

const PAGE_TYPE_ALIASES: Record<string, string[]> = {
  landing: ["landing", "marketing", "home", "homepage", "launch", "waitlist", "product"],
  saas: ["saas", "app", "software", "platform", "b2b", "tool", "pricing"],
  docs: ["docs", "documentation", "reference", "api", "guide", "wiki", "manual"],
  portfolio: ["portfolio", "personal", "resume", "cv", "agency", "studio", "monograph"],
  ecommerce: ["ecommerce", "shop", "store", "pdp", "catalog", "commerce", "checkout"],
  dashboard: ["dashboard", "admin", "analytics", "console", "workspace", "portal"],
};

const LAYOUT_ID_ALIASES: Record<string, string> = {
  "landing-asymmetric-editorial": "studio-split-asymmetric",
};

export function getLayout(input: GetLayoutInput): GetLayoutResult {
  const layouts = loadLayouts();
  const normalizedPageType = input.pageType.trim().toLowerCase();
  const directAliasId = LAYOUT_ID_ALIASES[normalizedPageType] ?? normalizedPageType;
  const pageTokens = tokenize(input.pageType);
  const productTokens = tokenize(input.product);
  const density = input.density ?? "balanced";
  const seed = `${input.pageType}|${input.product ?? ""}`.toLowerCase();

  let best: { layout: LayoutBlueprint; score: number; reasons: string[]; tieBreaker: number } | null = null;

  for (const layout of layouts) {
    let score = 0;
    const reasons: string[] = [];
    const aliases = PAGE_TYPE_ALIASES[layout.pageType] ?? [layout.pageType];
    const keywords = layout.keywords ?? [];

    if (layout.id === directAliasId) {
      score += 80;
      reasons.push(`id:${layout.id}`);
    }

    for (const token of pageTokens) {
      if (layout.pageType === token) {
        score += 40;
        reasons.push(`pageType:${token}`);
      } else if (aliases.includes(token)) {
        score += 26;
        reasons.push(`alias:${token}`);
      } else if (keywords.includes(token)) {
        score += 22;
        reasons.push(`keyword:${token}`);
      } else if (layout.id.includes(token) || layout.name.toLowerCase().includes(token)) {
        score += 14;
        reasons.push(`name:${token}`);
      }
    }

    for (const token of productTokens) {
      if (keywords.includes(token)) {
        score += 24;
        reasons.push(`product-keyword:${token}`);
      } else if (keywords.some((kw) => kw.includes(token) || token.includes(kw))) {
        score += 12;
        reasons.push(`product-keyword~${token}`);
      } else if (aliases.includes(token) || layout.summary.toLowerCase().includes(token)) {
        score += 6;
        reasons.push(`product:${token}`);
      }
    }

    const tieBreaker = fnv1aHash(`${seed}:${layout.id}`) % 1000;

    if (
      !best ||
      score > best.score ||
      (score === best.score && tieBreaker > best.tieBreaker)
    ) {
      best = { layout, score, reasons, tieBreaker };
    }
  }

  const chosen = best!;
  const matchedReasons =
    chosen.reasons.length > 0
      ? Array.from(new Set(chosen.reasons))
      : [`default-fallback:${chosen.layout.id}`];

  const doNotInclude = buildDoNotInclude(
    [...pageTokens, ...productTokens],
    undefined,
    chosen.layout.id,
  );

  return {
    layout: chosen.layout,
    score: Math.max(0, chosen.score),
    matchedReasons,
    wireframe: buildWireframe(chosen.layout, density),
    tailwindSkeleton: chosen.layout.tailwindSkeleton,
    interactiveCenterpiece: chosen.layout.interactiveCenterpiece,
    experiencePatterns: chosen.layout.experiencePatterns,
    contextGates: chosen.layout.contextGates ?? [],
    doNotInclude,
  };
}
