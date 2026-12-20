import { readFileSync } from "node:fs";
import { buildStackTokenSnippet, detectProjectStack } from "./stack.js";
import type {
  ColorMode,
  CraftBudget,
  CraftKitRecipes,
  CraftKitRole,
  CraftLibrary,
  DesignStyle,
  GetCraftKitInput,
  GetCraftKitResult,
  GetLayoutInput,
  GetLayoutResult,
  LayoutBlueprint,
  PickStyleInput,
  PickStyleResult,
} from "./types.js";

const stylesUrl = new URL("../data/styles.json", import.meta.url);
const layoutsUrl = new URL("../data/layouts.json", import.meta.url);
const craftKitUrl = new URL("../data/craft-kit.json", import.meta.url);

let cachedStyles: DesignStyle[] | null = null;
let cachedLayouts: LayoutBlueprint[] | null = null;
let cachedCraftKit: { libraries: CraftLibrary[]; craftBudget: CraftBudget } | null = null;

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
    styleId === "tactile-minimal" ||
    styleId === "obsidian-minimal" ||
    styleId === "architectural-mono" ||
    styleId === "obsidian-terminal" ||
    styleId === "clinical-precision" ||
    layoutId === "product-stage-unified" ||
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
    bans.push("White hero with pasted black side-card + abrupt cut to a pitch-black band (use one unified polarity world)");
    bans.push("Hand-coded miniature SVG flowcharts/node diagrams in hero (render legible >= 12px HTML/CSS app UI inside [data-hero-stage])");
    bans.push("Generic Tailwind #2563EB blue default accent");
    bans.push("Cliché LLM persona names (Maya Chen, Elena Rostova, Marcus Vance, Sarah Jenkins, Alex Rivera, Northstar Logistics, Acme Corp)");
    bans.push("Floating '+' photo hotspots, 4-column single-metric KPI strips, and 01-04 indexed capability lists");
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
  "startup-minimal": "tactile-minimal",
  "minimal-tactile": "tactile-minimal",
  "dark-minimal": "obsidian-minimal",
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
    `  /* Motion & Atmosphere */`,
    `  --ease-standard: ${motion.easing};`,
    `  --duration-fast: ${motion.durationFast};`,
    `  --duration-base: ${motion.durationBase};`,
    `  --btn-press-scale: ${style.tactileButton.pressScale};`,
    ...(style.surfaceCraft ? [`  --ambient-glow: ${style.surfaceCraft.ambientGlow};`] : []),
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
      `Maintain >= 4.5:1 text contrast (primary ink ${chosen.style.palette.text} on ${chosen.style.palette.bg}) and apply text-wrap: balance on display headings.`,
      `Soft rounded concentric geometry: default to pill/rounded buttons (${chosen.style.tactileButton.shape}), ${chosen.style.radii.lg} outer containers, and concentric nested radii (outer = inner + padding). Keep sharp 0px-2px corners ONLY if the user explicitly requests brutalist/print style.`,
      `Tactile 3D buttons & icons: ${chosen.style.tactileButton.iconSpec} Use top 1px inner specular highlight (inset 0 1px 0 rgba(255,255,255,0.24)), layered soft shadow, frosted translucent secondary buttons, hover lift (-1px), and press scale ${chosen.style.tactileButton.pressScale}.`,
      `Atmospheric depth & polarity: ${chosen.style.contrastBand.rule} (--contrast-bg: ${chosen.style.contrastBand.bg}). Separate surfaces with OKLCH tonal steps, subtle ambient light washes (8%-12% opacity), and frosted glass (backdrop-filter: blur(16px)) instead of heavy 1px grid borders.`,
      `Domain authenticity & Context Gates: Never force Google Reviews, '+' photo hotspots, or peeking carousels onto off-domain brands. Use unique imagery in every section, preserve a mobile nav trigger on 390x844, and keep the first hero visual above y=560px.`,
      `Write plainspoken human copy: ban 'Two X. One Y.' slogans, 'shaped by' / 'quiet light' / 'tailored to' brochure phrasing, and dot-chained mono eyebrows.`,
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

export function loadCraftKit(): { libraries: CraftLibrary[]; craftBudget: CraftBudget } {
  if (!cachedCraftKit) {
    cachedCraftKit = JSON.parse(readFileSync(craftKitUrl, "utf8")) as {
      libraries: CraftLibrary[];
      craftBudget: CraftBudget;
    };
  }
  return cachedCraftKit;
}

function buildCraftRecipes(polarity: ColorMode): CraftKitRecipes {
  const isDark = polarity === "dark";
  return {
    recessedSegmentedControl: isDark
      ? `.seg-track { display: inline-flex; gap: 3px; padding: 4px; border-radius: 16px; background: rgba(255,255,255,0.05); box-shadow: inset 0 1px 2px rgba(0,0,0,0.45), 0 1px 0 rgba(255,255,255,0.06); } .seg-pill { border-radius: 12px; padding: 6px 14px; transition: transform 220ms cubic-bezier(0.22,1,0.36,1), background-color 180ms ease; } .seg-pill[aria-selected="true"] { background: #F4F7FB; color: #0D1117; box-shadow: 0 2px 8px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.7); }`
      : `.seg-track { display: inline-flex; gap: 3px; padding: 4px; border-radius: 16px; background: rgba(15,19,26,0.05); box-shadow: inset 0 1px 2px rgba(15,19,26,0.10), 0 1px 0 rgba(255,255,255,0.85); } .seg-pill { border-radius: 12px; padding: 6px 14px; transition: transform 220ms cubic-bezier(0.22,1,0.36,1), background-color 180ms ease; } .seg-pill[aria-selected="true"] { background: #FFFFFF; color: #0F131A; box-shadow: 0 2px 8px rgba(15,19,26,0.09), inset 0 1px 0 rgba(255,255,255,0.95); }`,
    stackedDepthCard: isDark
      ? `.stacked-card { position: relative; border-radius: 22px; background: #151B24; border: 1px solid rgba(255,255,255,0.09); box-shadow: 0 16px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.09); } .stacked-card::after { content: ""; position: absolute; inset: 8px 12px -8px; z-index: -1; border-radius: 20px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.05); }`
      : `.stacked-card { position: relative; border-radius: 22px; background: #FFFFFF; border: 1px solid rgba(15,19,26,0.07); box-shadow: 0 14px 34px rgba(15,19,26,0.08), inset 0 1px 0 rgba(255,255,255,0.92); } .stacked-card::after { content: ""; position: absolute; inset: 8px 12px -8px; z-index: -1; border-radius: 20px; background: rgba(15,19,26,0.03); border: 1px solid rgba(15,19,26,0.05); }`,
    flutedGlassPanel: isDark
      ? `.fluted-glass { border-radius: 20px; background: repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 9px), rgba(18,22,28,0.68); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255,255,255,0.10); box-shadow: inset 0 1px 0 rgba(255,255,255,0.16), 0 16px 36px rgba(0,0,0,0.42); }`
      : `.fluted-glass { border-radius: 20px; background: repeating-linear-gradient(90deg, rgba(15,19,26,0.025) 0px, rgba(15,19,26,0.025) 1px, transparent 1px, transparent 9px), rgba(255,255,255,0.72); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255,255,255,0.62); box-shadow: inset 0 1px 0 rgba(255,255,255,0.85), 0 12px 30px rgba(15,19,26,0.08); }`,
    tactileSliderToggle: isDark
      ? `.tactile-switch { width: 46px; height: 26px; padding: 3px; border-radius: 9999px; background: rgba(255,255,255,0.10); box-shadow: inset 0 1px 3px rgba(0,0,0,0.5); transition: background-color 180ms ease; } .tactile-switch[aria-checked="true"] { background: var(--accent, #2563EB); } .tactile-thumb { width: 20px; height: 20px; border-radius: 9999px; background: #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.35); transition: transform 200ms cubic-bezier(0.22,1,0.36,1); } .tactile-switch:active .tactile-thumb { transform: scale(0.97); }`
      : `.tactile-switch { width: 46px; height: 26px; padding: 3px; border-radius: 9999px; background: rgba(15,19,26,0.12); box-shadow: inset 0 1px 3px rgba(15,19,26,0.18); transition: background-color 180ms ease; } .tactile-switch[aria-checked="true"] { background: var(--accent, #2563EB); } .tactile-thumb { width: 20px; height: 20px; border-radius: 9999px; background: #FFFFFF; box-shadow: 0 2px 5px rgba(15,19,26,0.18); transition: transform 200ms cubic-bezier(0.22,1,0.36,1); } .tactile-switch:active .tactile-thumb { transform: scale(0.97); }`,
    calmDataChartTokens: isDark
      ? `/* Calm Dark Chart Tokens */ --chart-grid: rgba(255,255,255,0.07); --chart-axis: #95A2B8; --chart-primary: var(--accent, #3B82F6); --chart-secondary: rgba(148,163,184,0.35); --chart-bar-radius: 6px 6px 2px 2px; font-variant-numeric: tabular-nums;`
      : `/* Calm Light Chart Tokens */ --chart-grid: rgba(15,19,26,0.07); --chart-axis: #556070; --chart-primary: var(--accent, #2563EB); --chart-secondary: rgba(15,19,26,0.14); --chart-bar-radius: 6px 6px 2px 2px; font-variant-numeric: tabular-nums;`,
    subtleTactileSound: [
      `let _ac; export function playMicroClick(muted = false) {`,
      `  if (muted || matchMedia("(prefers-reduced-motion: reduce)").matches) return;`,
      `  const ctx = (_ac ??= new (window.AudioContext || window.webkitAudioContext)());`,
      `  const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;`,
      `  osc.type = "triangle"; osc.frequency.setValueAtTime(620, t); osc.frequency.exponentialRampToValueAtTime(190, t + 0.018);`,
      `  gain.gain.setValueAtTime(0.035, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);`,
      `  osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.018);`,
      `}`,
    ].join("\n"),
    springTokens: `/* CSS */ --ease-tactile: cubic-bezier(0.22, 1, 0.36, 1); /* Motion/React */ const SPRING = { type: "spring", stiffness: 380, damping: 30 }; /* Guard */ @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }`,
  };
}

const AI_QUERY_TOKENS = new Set([
  "ai",
  "agent",
  "agents",
  "copilot",
  "llm",
  "chat",
  "voice",
  "assistant",
  "orchestration",
  "workflow",
  "reasoning",
  "generative",
  "mcp",
]);
const DATA_QUERY_TOKENS = new Set([
  "dashboard",
  "analytics",
  "chart",
  "charts",
  "fintech",
  "metrics",
  "telemetry",
  "data",
  "billing",
  "sankey",
  "kpi",
  "finance",
]);
const CONSUMER_TACTILE_TOKENS = new Set([
  "consumer",
  "startup",
  "landing",
  "tactile",
  "sound",
  "micro",
  "slider",
  "toggle",
  "pill",
  "marketing",
  "product",
  "launch",
]);
const ATMOSPHERE_TOKENS = new Set([
  "shader",
  "webgl",
  "glass",
  "fluted",
  "spotlight",
  "dither",
  "atmosphere",
  "waves",
  "3d",
  "texture",
]);

export function getCraftKit(input: GetCraftKitInput): GetCraftKitResult {
  const { libraries, craftBudget } = loadCraftKit();
  const queryTokens = tokenize(input.query);
  const style = input.styleId ? getStyleById(input.styleId) : undefined;
  const styleTokens = style ? tokenize(`${style.id} ${style.domains.join(" ")} ${style.tones.join(" ")}`) : [];
  const polarity: ColorMode = input.polarity ?? style?.mode ?? "light";

  const hasAiIntent = queryTokens.some((t) => AI_QUERY_TOKENS.has(t));
  const hasDataIntent = queryTokens.some((t) => DATA_QUERY_TOKENS.has(t));
  const hasConsumerIntent = queryTokens.some((t) => CONSUMER_TACTILE_TOKENS.has(t));
  const hasAtmosphereIntent = queryTokens.some((t) => ATMOSPHERE_TOKENS.has(t));

  const scored = libraries.map((lib) => {
    let score = 0;

    for (const token of queryTokens) {
      if (lib.keywords.includes(token)) {
        score += 22;
      } else if (lib.keywords.some((kw) => kw.includes(token) || token.includes(kw))) {
        score += 10;
      }
      if (lib.name.toLowerCase().includes(token) || lib.id.includes(token)) {
        score += 18;
      }
    }

    for (const token of styleTokens) {
      if (lib.keywords.includes(token)) {
        score += 4;
      }
    }

    if (hasAiIntent && lib.role === "ai-native") score += 28;
    if (hasDataIntent && lib.role === "data-charts") score += 28;
    if (hasConsumerIntent && lib.role === "tactile-motion") score += 16;
    if (hasConsumerIntent && lib.role === "foundations") score += 12;
    if (hasAtmosphereIntent && lib.role === "atmosphere") score += 18;

    // Slight dark-mode affinity for spotlight/shader atmosphere when dark requested
    if (polarity === "dark" && (lib.id === "aceternity-ui" || lib.id === "horizon-x")) {
      score += 4;
    }

    const tieBreaker = fnv1aHash(`${input.query.toLowerCase()}|${polarity}:${lib.id}`) % 1000;
    return { lib, score, tieBreaker };
  });

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : b.tieBreaker - a.tieBreaker));

  // Enforce strict 3-4 library cap and maxAmbientEffects = 1 (at most 1 atmosphere library)
  const selected: CraftLibrary[] = [];
  const roleCounts: Record<CraftKitRole, number> = {
    foundations: 0,
    "tactile-motion": 0,
    "ai-native": 0,
    "data-charts": 0,
    atmosphere: 0,
  };

  for (const item of scored) {
    if (selected.length >= 4) break;
    const role = item.lib.role;
    if (role === "atmosphere" && roleCounts.atmosphere >= craftBudget.maxAmbientEffects) continue;
    const maxPerRole =
      role === "ai-native" && hasAiIntent
        ? 3
        : role === "data-charts" && hasDataIntent
          ? 2
          : role === "tactile-motion" && hasConsumerIntent
            ? 2
            : role === "foundations"
              ? 2
              : 1;
    if (roleCounts[role] >= maxPerRole) continue;

    selected.push(item.lib);
    roleCounts[role] += 1;
  }

  // Ensure at least 3 picks if query was very sparse
  if (selected.length < 3) {
    for (const item of scored) {
      if (selected.length >= 3) break;
      if (selected.some((s) => s.id === item.lib.id)) continue;
      if (item.lib.role === "atmosphere" && roleCounts.atmosphere >= craftBudget.maxAmbientEffects) {
        continue;
      }
      selected.push(item.lib);
      roleCounts[item.lib.role] += 1;
    }
  }

  const recommendedByRole: Partial<Record<CraftKitRole, CraftLibrary[]>> = {};
  for (const lib of selected) {
    const bucket = recommendedByRole[lib.role] ?? [];
    bucket.push(lib);
    recommendedByRole[lib.role] = bucket;
  }

  return {
    query: input.query,
    polarity,
    ...(style ? { styleId: style.id } : input.styleId ? { styleId: input.styleId } : {}),
    totalSelected: selected.length,
    recommended: selected,
    recommendedByRole,
    recipes: buildCraftRecipes(polarity),
    craftBudget,
  };
}
