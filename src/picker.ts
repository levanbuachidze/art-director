import { readFileSync } from "node:fs";
import { buildStackTokenSnippet, detectProjectStack } from "./stack.js";
import type {
  AccentVariant,
  ColorMode,
  CraftBudget,
  CraftKitRecipes,
  CraftKitRole,
  CraftKitTsxPrimitives,
  CraftLibrary,
  CraftMediaBlueprint,
  CreativeCopyDirection,
  CreativeDomain,
  CreativeTrack,
  CreativeVisualDirection,
  DesignStyle,
  DirectionOptions,
  HeroArtifact,
  SignatureDirection,
  GetCraftKitInput,
  GetCraftKitResult,
  GetCreativeBriefInput,
  GetCreativeBriefResult,
  GetLayoutInput,
  GetLayoutResult,
  LayoutBlueprint,
  NarrativeArcSpec,
  PickStyleInput,
  PickStyleResult,
  PlatformRealismSpec,
} from "./types.js";

const stylesUrl = new URL("../data/styles.json", import.meta.url);
const layoutsUrl = new URL("../data/layouts.json", import.meta.url);
const craftKitUrl = new URL("../data/craft-kit.json", import.meta.url);
const creativeDirectionsUrl = new URL("../data/creative-directions.json", import.meta.url);

interface CreativeDirectionsData {
  heroArtifacts: Record<string, HeroArtifact>;
  visualDirections: CreativeVisualDirection[];
  copyVoices: CreativeCopyDirection[];
  narrativeArcs: NarrativeArcSpec[];
  platformRealism: PlatformRealismSpec;
  sharedBannedVisualCliches: string[];
  sharedAntiTemplateLaws: string[];
  rejectionQuestions: string[];
}

let cachedStyles: DesignStyle[] | null = null;
let cachedLayouts: LayoutBlueprint[] | null = null;
interface CraftKitData {
  libraries: CraftLibrary[];
  craftBudget: CraftBudget;
  commercialMedia: CraftMediaBlueprint;
}
let cachedCraftKit: CraftKitData | null = null;
let cachedCreativeDirections: CreativeDirectionsData | null = null;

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
    layoutId === "visual-cinema-hero" ||
    layoutId === "bento-craft-showcase" ||
    layoutId === "editorial-media-split" ||
    layoutId === "product-stage-unified" ||
    layoutId === "studio-split-asymmetric" ||
    layoutId === "saas-product-showcase" ||
    layoutId === "developer-docs-hub" ||
    layoutId === "dashboard-operational";

  const isCommercialProduct =
    (styleId && isCommercialStyle(styleId)) ||
    layoutId === "commercial-action-hero" ||
    layoutId === "consumer-showcase-split" || layoutId === "avatar-inspector" || layoutId === "editorial-contact-sheet";

  const bans: string[] = [];

  if (isCommercialProduct) {
    bans.push("Developer code blocks, TOML config diffs, and monospace log consoles (unless the product is literally a CLI/code tool)");
    bans.push("Bare 3-anchor single-page demo headers missing product dropdown menus, Pricing, Sign in, and a solid brand CTA");
    bans.push("Dense walls of technical text inside feature cards instead of 2 short human lines paired with an airy simplified UI miniature");
    bans.push("Sticky bottom prompt or chat bars overlapping FAQ accordions or clickable footer controls");
    bans.push("Generic AI 3D stock renders (floating glass cubes, dark server monoliths, glowing titanium pucks)");
    bans.push("Duplicate hero image reused in lower gallery cards");
    return bans;
  }

  if (!isLocalService && (isHardwareOrLuxury || isDevOrEnterprise || layoutId === "portfolio-monograph")) {
    bans.push("Google Reviews star bars (strictly off-domain; reserve only for local services, clinics, or hospitality)");
  }

  if (isHardwareOrLuxury) {
    bans.push("Floating '+' hotspots over empty studio background walls");
    bans.push("Timid 50/50 split hero on washed-out gray (#EAECEF) with dual stacked black+white rectangular CTA boxes");
    bans.push("4-column spec strips and forced peeking carousels reusing the hero photo");
  } else if (isDevOrEnterprise) {
    bans.push("Text-only coded fake dashboard / log-table box as sole hero visual (include bespoke artwork, photography, user-controlled video, or a rendered <canvas>)");
    bans.push("Glowing neon-cyan, neon-lime, or magenta primary CTA pills on dark backgrounds (use crisp architectural ivory #F4F5F7 / #090A0D ink)");
    bans.push("Plain gray text pills where real brand SVG icons belong (Discord, Telegram, GitHub, Slack, Node, Python, Stripe)");
    bans.push("White hero with pasted black side-card + abrupt cut to a pitch-black band (use one unified polarity world)");
    bans.push("Hand-coded miniature SVG flowcharts/node diagrams in hero (render legible >= 12px UI or real visual artwork)");
    bans.push("Generic Tailwind #2563EB blue default accent");
    bans.push("Cliché LLM persona names (Maya Chen, Elena Rostova, Marcus Vance, Sarah Jenkins, Alex Rivera, Northstar Logistics, Acme Corp)");
    bans.push("Floating '+' photo hotspots, 4-column single-metric KPI strips, and 01-04 indexed capability lists");
  } else {
    bans.push("Floating '+' hotspots over empty sky/background wall or instructional 'Tap any +' helper pills");
    bans.push("4-column single-metric stat strips and 01-04 indexed feature rows");
  }

  bans.push("Generic AI 3D stock renders (floating glass cubes, dark server monoliths, glowing titanium pucks, neon brains) and the 6-section AI SaaS template skeleton (Hero -> Logo Bar -> 2x2 Bento -> 3-col 'Most popular' Pricing -> FAQ)");
  bans.push("Duplicate hero image reused in lower sections or carousel cards");
  bans.push("LLM brochure slogans ('Two X. One Y.', 'shaped by', 'quiet light', 'tailored to'), period-ending headline monotony, boilerplate copy ('No surprise bills', 'Built to keep'), and dot-chained mono eyebrows ('City · Model · Batch 04')");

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
  "charcoal-editorial": "warm-charcoal",
  "architectural-stone": "architectural-mono",
  "commercial": "commercial-product",
  "product-led": "commercial-product",
  "consumer-visual": "consumer-editorial",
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

// Resolve explicit intent before fuzzy keyword scoring. The same decision drives all four tools.
function routeIntent(text: string, mode?: ColorMode): CreativeDomain | undefined {
  const words = text.toLowerCase().replace(/[-_]/g, " ").replace(
    /\b(?:no|without|avoid|non) (?:a )?(?:cli|terminal|code console)(?: (?:or|and) (?:cli|terminal|code console))?\b/g, "",
  );
  const commercialRequest = /\b(commercial|product led|mainstream|managed hosting)\b/.test(words);
  if (mode !== "dark" && !darkMinimalPattern.test(words) &&
      !/\b(cli|terminal|dark mode|command line|code tool|runtime|workers?|infrastructure|sdk|kubernetes|docker)\b/.test(words) &&
      (signaturePreset(words) || (commercialRequest && /\b(hosting|cloud|bot|bots|mcp)\b/.test(words)))) {
    return "commercial-product";
  }
  if (/\b(cli|terminal|command line|code editor|code tool|developer tools?|devtools|devops|sdk|kubernetes|docker|containers?|bots?|runtime|telemetry|observability|webhooks?|workers?|backend|mcp|database)\b/.test(words)) return "dev-infra";
  const broadCloud = /\b(mainstream|broad|small businesses|render|digitalocean)\b/.test(words) &&
    /\b(cloud|hosting|render|digitalocean)\b/.test(words);
  if (!broadCloud && /\b(infra|infrastructure|developer|api|deployment|deploy|servers?)\b/.test(words)) return "dev-infra";
  if (/\b(fintech|ledger|treasury|accounting|settlement|payroll|financial operations)\b/.test(words)) return "fintech-ops";
  if (/\b(research|corpus|citations?|publishing|editorial ai|documentation|journal|monograph)\b/.test(words)) return "editorial-ai";
  if (/\b(hardware|architecture studio|design studio|studio minimalism|editorial studio|industrial design|speakers?|audio monitors?)\b/.test(words)) return "consumer-hardware";
  if (mode === "dark" || /\b(dark minimal\w*|dark mode|warm charcoal|obsidian|technical|editorial minimal\w*)\b/.test(words)) return undefined;
  const commercial = loadCreativeDirections().visualDirections.find(d => d.domain === "commercial-product")!;
  if (tokenize(text).some(token => commercial.keywords.includes(token)) ||
      /\b(ai (art|music|design|creative|image|video|copywriting|illustration|animation)|online store|web host|consumer|cloud|e commerce|product led|saas|hosting|marketplaces?|creative apps?|photo|retouching|video)\b/.test(words)) {
    return "commercial-product";
  }
  return undefined;
}

const darkMinimalPattern = /\bdark[ -]minimal\w*\b/i;

function commercialArcId(text: string) {
  return /\b(photo|photography|image|retouching|retouch|camera|portraits?|liftapp|consumer-editorial|consumer-app|mobile-app)\b/i.test(text)
    ? "visual-platform-showcase" : "commercial-product-led";
}

const signaturePresets = {
  "avatar-studio": "avatar",
  "field-catalogue": "editorial",
} as const;

function signaturePreset(text: string) {
  if (/\b(?:avatars?|mascots?|character creator|avatar[- ]studio|bot hosting|hosting for discord bots)\b/i.test(text)) return "avatar-studio";
  if (/\b(?:field[- ]catalogue|ceramics|textiles?|lookbook|fashion|outdoor gear)\b/i.test(text)) return "field-catalogue";
}

function signature(text: string, input: DirectionOptions, styleId?: string): SignatureDirection {
  const heroes = loadCreativeDirections().heroArtifacts;
  const domain = routeIntent(text);
  const preset = styleId ?? (domain === "commercial-product" ? signaturePreset(text) : undefined);
  function selectArtifact() {
    if (preset === "avatar-studio" && /\bbots?\b/i.test(text)) return "bot";
    if (preset && Object.hasOwn(signaturePresets, preset)) return signaturePresets[preset as keyof typeof signaturePresets];
    if (domain === "consumer-hardware") return "hardware";
    if (domain === "fintech-ops") return "finance";
    if (domain === "editorial-ai") return "research";
    if (/\b(?:hosting|gateway|cloud|uptime|latency)\b/i.test(text)) return "hosting";
    if (domain === "dev-infra") return "technical";
    if (/\b(?:photo|video|image|creative|editor|retouch)\b/i.test(text)) return "creative";
    if (/\b(?:shop|e-commerce|storefront|agency|fashion|photography)\b/i.test(text)) return "editorial";
    return "general";
  }
  const accentMode = input.accentMode ?? "brand";
  const motionMode = input.motionMode ?? "tactile";
  return {
    heroArtifact: { ...heroes[selectArtifact()] },
    accentMode,
    accentRule: accentMode === "prismatic"
      ? "Opt in on exactly one primary CTA or one 1px hairline border. Keep ink legible throughout. Never fill backgrounds, cards or repeated controls with a rainbow."
      : accentMode === "ink" ? "Use solid primary ink on the action with canvas-colored type. No rainbow."
        : "Use a single solid brand accent and its matching foreground. No rainbow.",
    motionMode,
    motionRule: motionMode === "click-only"
      ? "Only click or keyboard activation changes the view. Allow tab, modal, press and 3D inspection states. No hover motion, ambient loops, autoplay or scroll animation. Honor reduced motion."
      : "Use brief press and hover feedback. Keep inspection user-controlled and honor reduced motion.",
  };
}

function applyControls(style: DesignStyle, direction: SignatureDirection): DesignStyle {
  const result = structuredClone(style);
  if (direction.accentMode === "ink") {
    const palette = result.palette;
    palette.accent = palette.text;
    palette.accentText = palette.bg;
    result.selectedAccentVariant = "ink";
    result.tactileButton.recipeCss = 'background: var(--ink); color: var(--bg); border-radius: var(--radius);';
    if (result.surfaceCraft) result.surfaceCraft.ambientGlow = "none";
  }
  if (direction.motionMode === "click-only") {
    result.motion.philosophy = direction.motionRule;
    result.tactileButton.hoverCss = "";
    if (result.motionSignature) result.motionSignature.staggerEntranceCss = "none";
  }
  return result;
}

export function isCommercialStyle(id: string): boolean {
  return id === "commercial-product" || id === "consumer-editorial" || Object.hasOwn(signaturePresets, id);
}

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function lightenHex(hex: string, amount: number): string {
  const clean = hex.replace(/^#/, "").trim();
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lift = (v: number) => Math.min(255, Math.round(v + (255 - v) * amount));
  const part = (v: number) => v.toString(16).padStart(2, "0");
  return `#${part(lift(r))}${part(lift(g))}${part(lift(b))}`.toUpperCase();
}

function applyAccentVariant(
  style: DesignStyle,
  domainTokens: string[],
  toneTokens: string[],
  productTokens: string[],
  seed: string,
): DesignStyle {
  const pool = style.accentPool?.filter(variant => variant.role !== "secondary");
  if (!pool || pool.length === 0) return style;

  let best: { variant: AccentVariant; score: number; tieBreaker: number } | null = null;
  for (const variant of pool) {
    let score = 0;
    for (const token of domainTokens) {
      if (variant.keywords.includes(token)) score += 24;
      else if (variant.keywords.some((kw) => kw.includes(token) || token.includes(kw))) score += 10;
    }
    for (const token of productTokens) {
      if (variant.keywords.includes(token)) score += 18;
      else if (variant.keywords.some((kw) => kw.includes(token) || token.includes(kw))) score += 8;
    }
    for (const token of toneTokens) {
      if (variant.keywords.includes(token)) score += 14;
      else if (variant.keywords.some((kw) => kw.includes(token) || token.includes(kw))) score += 6;
    }
    const tieBreaker = fnv1aHash(`${seed}:accent:${variant.id}`) % 1000;
    if (!best || score > best.score || (score === best.score && tieBreaker > best.tieBreaker)) {
      best = { variant, score, tieBreaker };
    }
  }

  const chosen = best!.score === 0 && isCommercialStyle(style.id) ? pool[0] : best!.variant;
  if (isCommercialStyle(style.id)) {
    return {
      ...style,
      selectedAccentVariant: chosen.id,
      palette: { ...style.palette, accent: chosen.accent, accentText: chosen.accentText },
      tactileButton: {
        ...style.tactileButton,
        recipeCss: `border-radius: ${style.tactileButton.shape === "pill" ? style.radii.pill : style.radii.md}; background: ${chosen.accent}; color: ${chosen.accentText}; box-shadow: 0 6px 16px ${chosen.glowRgba}; transition: transform 180ms ease;`,
        hoverCss: "transform: translateY(-1px);",
      },
    };
  }
  const keepMonochromeCta =
    style.id === "obsidian-minimal" ||
    style.id === "tactile-minimal" ||
    style.id === "warm-charcoal";
  const accentUpper = chosen.accent.toUpperCase();
  const topStop =
    accentUpper === "#111214"
      ? "#24262B"
      : accentUpper === "#F4F5F7"
        ? "#FFFFFF"
        : lightenHex(accentUpper, 0.14);
  const isDark = style.mode === "dark";
  const baseShadow = isDark ? "0 1px 3px rgba(0, 0, 0, 0.45)" : "0 1px 2px rgba(17, 18, 20, 0.16)";
  const hoverShadow = isDark ? "0 2px 6px rgba(0, 0, 0, 0.48)" : "0 2px 4px rgba(17, 18, 20, 0.16)";
  const glowHover = chosen.glowRgba.replace(/0\.\d+\)$/, isDark ? "0.28)" : "0.22)");
  const glowBase = chosen.glowRgba.replace(/0\.\d+\)$/, isDark ? "0.18)" : "0.14)");

  return {
    ...style,
    selectedAccentVariant: chosen.id,
    palette: {
      ...style.palette,
      accent: chosen.accent,
      accentText: chosen.accentText,
    },
    tactileButton: keepMonochromeCta
      ? style.tactileButton
      : {
          ...style.tactileButton,
          recipeCss: `border-radius: 9999px; background: linear-gradient(180deg, ${topStop} 0%, ${chosen.accent} 100%); box-shadow: ${baseShadow}, 0 6px 18px ${glowBase}, inset 0 1px 0 rgba(255, 255, 255, 0.24); transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease, filter 180ms ease;`,
          hoverCss: `transform: translateY(-1px); filter: brightness(1.06); box-shadow: ${hoverShadow}, 0 10px 26px ${glowHover}, inset 0 1px 0 rgba(255, 255, 255, 0.30);`,
        },
    ...(style.surfaceCraft
      ? {
          surfaceCraft: {
            ...style.surfaceCraft,
            ambientGlow: `radial-gradient(58% 44% at 50% 0%, ${chosen.glowRgba}, transparent 72%)`,
          },
        }
      : {}),
  };
}

export function generateCssVariables(style: DesignStyle): string {
  const { palette, contrastBand, typography, radii, spacing, motion } = style;
  const ctaBg =
    style.selectedAccentVariant === "ink" ? palette.accent : style.id === "obsidian-minimal"
      ? "#F4F5F7"
      : style.id === "warm-charcoal"
        ? "#F3F1EC"
        : style.id === "tactile-minimal"
          ? "#111214"
          : palette.accent;
  const ctaFg =
    style.selectedAccentVariant === "ink" ? palette.accentText : style.id === "obsidian-minimal"
      ? "#090A0D"
      : style.id === "warm-charcoal"
        ? "#111110"
        : style.id === "tactile-minimal"
          ? "#FAF9F6"
          : palette.accentText;
  const displayGenericFallback = /serif|garamond|newsreader|fraunces|playfair/i.test(
    typography.displayFont,
  )
    ? "serif"
    : "system-ui, sans-serif";
  const wordSpacingDisplay = typography.wordSpacingDisplay ?? "0.02em";

  return [
    `:root {`,
    `  /* Palette (${style.name}${style.selectedAccentVariant ? ` — ${style.selectedAccentVariant}` : ""}) */`,
    `  --bg: ${palette.bg};`,
    `  --surface: ${palette.surface};`,
    `  --surface-alt: ${palette.surfaceAlt};`,
    `  --ink: ${palette.text};`,
    `  --muted: ${palette.textMuted};`,
    `  --border: ${palette.border};`,
    `  --accent: ${palette.accent};`,
    `  --accent-fg: ${palette.accentText};`,
    `  --cta-bg: ${ctaBg};`,
    `  --cta-fg: ${ctaFg};`,
    `  --contrast-bg: ${contrastBand.bg};`,
    `  --contrast-surface: ${contrastBand.surface};`,
    `  --contrast-ink: ${contrastBand.ink};`,
    `  --contrast-muted: ${contrastBand.muted};`,
    `  --contrast-border: ${contrastBand.border};`,
    ...(isCommercialStyle(style.id)
      ? [
          `  --band-dark-bg: ${contrastBand.bg};`,
          `  --band-dark-surface: ${contrastBand.surface};`,
          `  --band-dark-fg: ${contrastBand.ink};`,
          `  --overlay-glass: rgba(255,255,255,0.88);`,
          `  --overlay-filter: blur(12px);`,
          ...(style.accentPool ?? []).filter(a => a.role === "secondary").map(a => `  --accent-tag: ${a.accent};`),
          `  --shadow-card: 0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.06);`,
        ]
      : []),
    ...(style.activeTabTokens
      ? [
          `  --seg-track-bg: ${style.activeTabTokens.trackBg};`,
          `  --seg-active-bg: ${style.activeTabTokens.activeBg};`,
          `  --seg-active-ink: ${style.activeTabTokens.activeInk};`,
        ]
      : []),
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
    `  --font-display: "${typography.displayFont}", ${displayGenericFallback};`,
    `  --font-body: "${typography.bodyFont}", system-ui, sans-serif;`,
    `  --font-mono: "${typography.monoFont}", ui-monospace, monospace;`,
    `  --font-display-weight: ${typography.displayWeight};`,
    `  --tracking-display: ${typography.trackingDisplay};`,
    `  --word-spacing-display: ${wordSpacingDisplay};`,
    ``,
    `  /* Geometry & Spacing */`,
    `  --radius: ${radii.lg};`,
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
    `  --font-display: "${typography.displayFont}", ${isCommercialStyle(style.id) ? "system-ui, sans-serif" : "serif"};`,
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

  const intent = routeIntent([input.product, input.domain, input.tone].join(" "), input.mode);
  const requested = input.styleId ? getStyleById(input.styleId) : undefined;
  if (input.styleId && !requested) throw new Error("Unknown style: " + input.styleId);
  const commercialId = signaturePreset(seed) ?? (commercialArcId(seed) === "visual-platform-showcase"
    ? "consumer-editorial" : "commercial-product");
  for (const style of styles) {
    if (requested ? style !== requested : intent === "commercial-product" ? style.id !== commercialId : isCommercialStyle(style.id)) continue;
    if (!requested && darkMinimalPattern.test(seed) && input.mode !== "light" && style.id !== "obsidian-minimal") continue;
    let score = 0;
    const reasons: string[] = [];

    if (input.mode) {
      if (style.mode === input.mode) {
        score += 30;
        reasons.push(`mode:${style.mode}`);
      } else {
        score -= 25;
      }
    } else if (
      style.mode === "light" &&
      !toneTokens.some((t) => ["dark", "charcoal", "warm-dark", "obsidian", "nocturne"].includes(t)) &&
      !productTokens.some((t) => ["dark", "charcoal", "obsidian", "nocturne"].includes(t))
    ) {
      score += 4;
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
  const direction = signature(seed, input, chosen.style.id);
  const resolvedStyle = applyControls(applyAccentVariant(
    chosen.style,
    domainTokens,
    toneTokens,
    productTokens,
    seed,
  ), direction);
  const matchedReasons =
    chosen.reasons.length > 0
      ? Array.from(
          new Set([
            ...chosen.reasons,
            ...(resolvedStyle.selectedAccentVariant
              ? [`accent:${resolvedStyle.selectedAccentVariant}`]
              : []),
          ]),
        )
      : [
          `deterministic-seed:${resolvedStyle.id}`,
          ...(resolvedStyle.selectedAccentVariant
            ? [`accent:${resolvedStyle.selectedAccentVariant}`]
            : []),
        ];

  const accentCss = direction.accentMode === "prismatic"
    ? "\n[data-prismatic] { --prismatic-accent: linear-gradient(100deg, #f7aaab, #ffe284, #75efd0, #9dc7ff, #dfabff); }"
    : "";
  const cssVariables = generateCssVariables(resolvedStyle) + accentCss;
  const tailwindTheme = generateTailwindTheme(resolvedStyle);
  const detectedStack = detectProjectStack(input.projectDir, input.format ?? "auto");
  const tokenSnippet = buildStackTokenSnippet(detectedStack.format, cssVariables, tailwindTheme, {
    label: resolvedStyle.name,
    bg: resolvedStyle.palette.bg,
    surface: resolvedStyle.palette.surface,
    surfaceAlt: resolvedStyle.palette.surfaceAlt,
    ink: resolvedStyle.palette.text,
    muted: resolvedStyle.palette.textMuted,
    border: resolvedStyle.palette.border,
    accent: resolvedStyle.palette.accent,
    accentFg: resolvedStyle.palette.accentText,
    displayFont: resolvedStyle.typography.displayFont,
    bodyFont: resolvedStyle.typography.bodyFont,
    monoFont: resolvedStyle.typography.monoFont,
    radiusSm: resolvedStyle.radii.sm,
    radiusMd: resolvedStyle.radii.md,
    radiusLg: resolvedStyle.radii.lg,
    containerMax: resolvedStyle.spacing.containerMax,
  });

  const allInputTokens = [...domainTokens, ...toneTokens, ...productTokens];
  const doNotInclude = buildDoNotInclude(allInputTokens, resolvedStyle.id);

  return {
    ...direction,
    style: resolvedStyle,
    score: Math.max(0, chosen.score),
    matchedReasons,
    detectedStack,
    tokenSnippet,
    cssVariables,
    tailwindTheme,
    doNotInclude,
    implementationRules: [
      direction.motionRule, direction.accentRule, direction.heroArtifact.proof,
      `Load fonts via: ${resolvedStyle.typography.googleFontsUrl}`,
      `Maintain >= 4.5:1 text contrast (primary ink ${resolvedStyle.palette.text} on ${resolvedStyle.palette.bg}), apply text-wrap: balance on display headings, cap display tracking cleanly at -0.02em to -0.025em with word-spacing: 0.02em (never < -0.032em on headings and never negative tracking on <= 18px UI titles).`,
      `Soft rounded concentric geometry: default to pill/rounded buttons (${resolvedStyle.tactileButton.shape}), ${resolvedStyle.radii.lg} outer containers, and concentric nested radii (outer = inner + padding). Keep sharp 0px-2px corners ONLY if the user explicitly requests brutalist/print style.`,
      direction.motionMode === "click-only" ? "Use :active and visible focus feedback. Keep idle and hover states still." :
      `Tactile 3D buttons & icons: ${resolvedStyle.tactileButton.iconSpec} Use top 1px inner specular highlight (inset 0 1px 0 rgba(255,255,255,0.24)), layered soft shadow, frosted translucent secondary buttons, hover lift (-1px), and press scale ${resolvedStyle.tactileButton.pressScale}.`,
      ...(resolvedStyle.activeTabTokens
        ? [`Segmented tabs: ${resolvedStyle.activeTabTokens.rule}`]
        : []),
      `Atmospheric depth & polarity: ${resolvedStyle.contrastBand.rule} (--contrast-bg: ${resolvedStyle.contrastBand.bg}). Separate surfaces with OKLCH tonal steps, subtle ambient light washes (8%-12% opacity), and frosted glass (backdrop-filter: blur(16px)) instead of heavy 1px grid borders.`,
      `Domain authenticity & Context Gates: Never force Google Reviews, '+' photo hotspots, or peeking carousels onto off-domain brands. Use unique imagery in every section, preserve a mobile nav trigger on 390x844, and keep the first hero visual above y=560px.`,
      `Write plainspoken human copy: ban 'Two X. One Y.' slogans, 'shaped by' / 'quiet light' / 'tailored to' brochure phrasing, and dot-chained mono eyebrows.`,
      ...resolvedStyle.antiPatterns.map((rule) => `Avoid: ${rule}`),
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

  const explicit = layouts.some(l => l.id === directAliasId);
  const intent = routeIntent(input.product ?? "");
  const ecosystem = productTokens.some(t => ["ecosystem", "integrations", "bento"].includes(t)) ||
    productTokens.filter(t => ["discord", "slack", "telegram"].includes(t)).length >= 2;
  const commercialLanding = !explicit && normalizedPageType === "landing" &&
    intent === "commercial-product" && (!ecosystem || !!signaturePreset(seed));
  const targetId = explicit ? directAliasId : commercialLanding
    ? getCreativeBrief({ query: input.product! }).recommendedLayoutId
    : undefined;

  for (const layout of layouts) {
    if (targetId && layout.id !== targetId) continue;
    if (!targetId && ["avatar-inspector", "editorial-contact-sheet"].includes(layout.id)) continue;
    if (!targetId && intent !== "commercial-product" &&
        ["commercial-action-hero", "consumer-showcase-split"].includes(layout.id)) continue;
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

  const preset = chosen.layout.id === "avatar-inspector" ? "avatar-studio" :
    chosen.layout.id === "editorial-contact-sheet" ? "field-catalogue" : undefined;
  const direction = signature(input.product ?? input.pageType, input, preset);
  const visualMediaPlan = direction.motionMode === "click-only" ? [
    direction.heroArtifact.action, direction.heroArtifact.proof, direction.heroArtifact.fallback, direction.motionRule,
  ] : chosen.layout.visualMediaPlan && chosen.layout.visualMediaPlan.length > 0
      ? chosen.layout.visualMediaPlan
      : [
          "Hero visual: include at least 1 real visual artifact (bespoke generated artwork/photography, looping MP4/GIF, active rendered <canvas>, or rich non-icon SVG chart/visual).",
          "Lower sections: pair editorial narrative with distinct secondary imagery or visual Bento cards instead of flat text-only boxes.",
          "Ecosystem icons: render authentic brand SVGs (Discord, Telegram, Slack, GitHub, Stripe, Docker) rather than plain gray text pills.",
        ];

  const layout = direction.motionMode === "click-only" ? {
    ...chosen.layout,
    visualMediaPlan,
    tailwindSkeleton: chosen.layout.tailwindSkeleton.replaceAll("hover:-translate-y-0.5", "active:scale-95"),
  } : chosen.layout;
  return {
    ...direction,
    layout,
    score: Math.max(0, chosen.score),
    matchedReasons,
    wireframe: buildWireframe(layout, density),
    tailwindSkeleton: layout.tailwindSkeleton,
    interactiveCenterpiece: layout.interactiveCenterpiece,
    experiencePatterns: layout.experiencePatterns,
    contextGates: layout.contextGates ?? [],
    visualMediaPlan,
    doNotInclude,
  };
}

export function loadCraftKit(): CraftKitData {
  return cachedCraftKit ??= JSON.parse(readFileSync(craftKitUrl, "utf8")) as CraftKitData;
}

function buildCraftRecipes(polarity: ColorMode): CraftKitRecipes {
  const isDark = polarity === "dark";
  return {
    recessedSegmentedControl: isDark
      ? `.seg-track { display: inline-flex; gap: 3px; padding: 4px; border-radius: 16px; background: #14171F; box-shadow: inset 0 1px 2px rgba(0,0,0,0.48), 0 1px 0 rgba(255,255,255,0.06); } .seg-pill { border-radius: 12px; padding: 6px 14px; color: #8E95A2; transition: transform 220ms cubic-bezier(0.22,1,0.36,1), background-color 180ms ease, color 180ms ease; } .seg-pill[aria-selected="true"] { background: #232836; color: #F4F5F7; box-shadow: 0 2px 6px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.12); }`
      : `.seg-track { display: inline-flex; gap: 3px; padding: 4px; border-radius: 16px; background: #F1EFEA; box-shadow: inset 0 1px 2px rgba(17,18,20,0.09), 0 1px 0 rgba(255,255,255,0.88); } .seg-pill { border-radius: 12px; padding: 6px 14px; color: #5A5E66; transition: transform 220ms cubic-bezier(0.22,1,0.36,1), background-color 180ms ease, color 180ms ease; } .seg-pill[aria-selected="true"] { background: #FFFFFF; color: #111214; box-shadow: 0 2px 8px rgba(17,18,20,0.08), inset 0 1px 0 rgba(255,255,255,0.95); }`,
    stackedDepthCard: isDark
      ? `.stacked-card { position: relative; border-radius: 22px; background: #151B24; border: 1px solid rgba(255,255,255,0.09); box-shadow: 0 16px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.09); } .stacked-card::after { content: ""; position: absolute; inset: 8px 12px -8px; z-index: -1; border-radius: 20px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.05); }`
      : `.stacked-card { position: relative; border-radius: 22px; background: #FFFFFF; border: 1px solid rgba(17,18,20,0.07); box-shadow: 0 14px 34px rgba(17,18,20,0.07), inset 0 1px 0 rgba(255,255,255,0.92); } .stacked-card::after { content: ""; position: absolute; inset: 8px 12px -8px; z-index: -1; border-radius: 20px; background: rgba(17,18,20,0.03); border: 1px solid rgba(17,18,20,0.05); }`,
    flutedGlassPanel: isDark
      ? `.fluted-glass { border-radius: 20px; background: repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 9px), rgba(18,22,28,0.68); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255,255,255,0.10); box-shadow: inset 0 1px 0 rgba(255,255,255,0.16), 0 16px 36px rgba(0,0,0,0.42); }`
      : `.fluted-glass { border-radius: 20px; background: repeating-linear-gradient(90deg, rgba(17,18,20,0.025) 0px, rgba(17,18,20,0.025) 1px, transparent 1px, transparent 9px), rgba(255,255,255,0.72); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255,255,255,0.62); box-shadow: inset 0 1px 0 rgba(255,255,255,0.85), 0 12px 30px rgba(17,18,20,0.08); }`,
    tactileSliderToggle: isDark
      ? `.tactile-switch { width: 46px; height: 26px; padding: 3px; border-radius: 9999px; background: rgba(255,255,255,0.10); box-shadow: inset 0 1px 3px rgba(0,0,0,0.5); transition: background-color 180ms ease; } .tactile-switch[aria-checked="true"] { background: var(--accent, #7C86E8); } .tactile-thumb { width: 20px; height: 20px; border-radius: 9999px; background: #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.35); transition: transform 200ms cubic-bezier(0.22,1,0.36,1); } .tactile-switch:active .tactile-thumb { transform: scale(0.97); }`
      : `.tactile-switch { width: 46px; height: 26px; padding: 3px; border-radius: 9999px; background: rgba(17,18,20,0.12); box-shadow: inset 0 1px 3px rgba(17,18,20,0.18); transition: background-color 180ms ease; } .tactile-switch[aria-checked="true"] { background: var(--accent, #111214); } .tactile-thumb { width: 20px; height: 20px; border-radius: 9999px; background: #FFFFFF; box-shadow: 0 2px 5px rgba(17,18,20,0.18); transition: transform 200ms cubic-bezier(0.22,1,0.36,1); } .tactile-switch:active .tactile-thumb { transform: scale(0.97); }`,
    calmDataChartTokens: isDark
      ? `/* Calm Dark Chart Tokens */ --chart-grid: rgba(255,255,255,0.07); --chart-axis: #8E95A2; --chart-primary: var(--accent, #7C86E8); --chart-secondary: rgba(148,163,184,0.35); --chart-bar-radius: 6px 6px 2px 2px; font-variant-numeric: tabular-nums;`
      : `/* Calm Light Chart Tokens */ --chart-grid: rgba(17,18,20,0.07); --chart-axis: #5A5E66; --chart-primary: var(--accent, #111214); --chart-secondary: rgba(17,18,20,0.14); --chart-bar-radius: 6px 6px 2px 2px; font-variant-numeric: tabular-nums;`,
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

function buildInstallCommands(selected: CraftLibrary[]): string[] {
  const cmds: string[] = ["npm install motion lucide-react"];
  const ids = new Set(selected.map((lib) => lib.id));
  if (ids.has("coss-ui") || ids.has("animate-ui")) {
    cmds.push("npm install @base-ui-components/react");
  }
  if (ids.has("evil-charts")) {
    cmds.push("npm install recharts");
  }
  if (ids.has("animate-ui") || ids.has("smooth-ui") || ids.has("kobra") || ids.has("cult-ui")) {
    cmds.push("npx shadcn@latest init");
  }
  return cmds;
}

function buildTsxPrimitives(polarity: ColorMode, clickOnly: boolean): CraftKitTsxPrimitives {
  const isDark = polarity === "dark";

  const trackCls = isDark
    ? "bg-[#14171F] shadow-[inset_0_1px_2px_rgba(0,0,0,0.48),0_1px_0_rgba(255,255,255,0.06)]"
    : "bg-[#F1EFEA] shadow-[inset_0_1px_2px_rgba(17,18,20,0.09),0_1px_0_rgba(255,255,255,0.88)]";
  const activeThumbCls = isDark
    ? "bg-[#232836] shadow-[0_2px_6px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.12)]"
    : "bg-white shadow-[0_2px_6px_rgba(17,18,20,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]";
  const activeTextCls = isDark ? "text-[#F4F5F7]" : "text-[#111214]";
  const idleTextCls = isDark
    ? "text-[#8E95A2] hover:text-[#F4F5F7]"
    : "text-[#5A5E66] hover:text-[#111214]";

  const SlidingSegmentedControl = [
    `import { motion } from "motion/react";`,
    ``,
    `export function SlidingSegmentedControl<T extends string>({`,
    `  options, value, onChange, label = "View mode",`,
    `}: { options: Array<{ value: T; label: string }>; value: T; onChange: (v: T) => void; label?: string }) {`,
    `  return (`,
    `    <div role="tablist" aria-label={label} className="inline-flex gap-1 rounded-[16px] p-1 ${trackCls}">`,
    `      {options.map((opt) => {`,
    `        const active = opt.value === value;`,
    `        return (`,
    `          <button`,
    `            key={opt.value}`,
    `            type="button"`,
    `            role="tab"`,
    `            aria-selected={active}`,
    `            onClick={() => onChange(opt.value)}`,
    `            className={\`relative min-h-[36px] rounded-[12px] px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] \${active ? "${activeTextCls}" : "${idleTextCls}"}\`}`,
    `          >`,
    `            {active && (`,
    `              <motion.span`,
    `                layoutId="ad-seg-pill"`,
    `                transition={{ type: "spring", stiffness: 380, damping: 30 }}`,
    `                className="absolute inset-0 rounded-[12px] ${activeThumbCls}"`,
    `              />`,
    `            )}`,
    `            <span className="relative z-10">{opt.label}</span>`,
    `          </button>`,
    `        );`,
    `      })}`,
    `    </div>`,
    `  );`,
    `}`,
  ].join("\n");

  const switchTrackOff = isDark ? "bg-white/10" : "bg-[#111214]/12";
  const switchLabelInk = isDark ? "text-[#F4F5F7]" : "text-[#111214]";
  const TactileSwitch = [
    `import { motion } from "motion/react";`,
    ``,
    `export function TactileSwitch({`,
    `  checked, onChange, label, soundEnabled = false,`,
    `}: { checked: boolean; onChange: (next: boolean) => void; label: string; soundEnabled?: boolean }) {`,
    `  const handleClick = () => {`,
    `    if (soundEnabled && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {`,
    `      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();`,
    `      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;`,
    `      osc.type = "triangle"; osc.frequency.setValueAtTime(620, t); osc.frequency.exponentialRampToValueAtTime(190, t + 0.018);`,
    `      gain.gain.setValueAtTime(0.035, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);`,
    `      osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.018);`,
    `    }`,
    `    onChange(!checked);`,
    `  };`,
    `  return (`,
    `    <button`,
    `      type="button"`,
    `      role="switch"`,
    `      aria-checked={checked}`,
    `      onClick={handleClick}`,
    `      className="group inline-flex min-h-[44px] items-center gap-3 rounded-full px-1 text-[13.5px] font-medium ${switchLabelInk} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"`,
    `    >`,
    `      <span className={\`relative inline-flex h-[26px] w-[46px] items-center rounded-full p-[3px] shadow-[inset_0_1px_3px_rgba(0,0,0,0.35)] transition-colors \${checked ? "bg-[var(--accent)]" : "${switchTrackOff}"}\`}>`,
    `        <motion.span`,
    `          layout`,
    `          transition={{ type: "spring", stiffness: 420, damping: 30 }}`,
    `          className={\`h-5 w-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.28)] group-active:scale-[0.95] \${checked ? "ml-auto" : "mr-auto"}\`}`,
    `        />`,
    `      </span>`,
    `      <span>{label}</span>`,
    `    </button>`,
    `  );`,
    `}`,
  ].join("\n");

  const stageOuter = isDark
    ? "bg-[#111318] border border-white/[0.09] shadow-[0_28px_70px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.10)]"
    : "bg-white border border-[#E5E2DA] shadow-[0_24px_60px_rgba(17,18,20,0.08),inset_0_1px_0_rgba(255,255,255,0.92)]";
  const stageInner = isDark ? "bg-[#0D0F14]" : "bg-[#FAF9F6]";
  const stageFade = isDark
    ? "from-[#090A0D] via-[#090A0D]/35 to-transparent"
    : "from-[#FAF9F6] via-[#FAF9F6]/35 to-transparent";
  const stageGlow = isDark
    ? "bg-[radial-gradient(60%_50%_at_50%_0%,rgba(255,255,255,0.08),transparent_72%)]"
    : "bg-[radial-gradient(60%_50%_at_50%_0%,rgba(17,18,20,0.06),transparent_72%)]";

  const AppStageFrame = [
    `import type { ReactNode } from "react";`,
    ``,
    `export function AppStageFrame({ toolbar, children }: { toolbar?: ReactNode; children: ReactNode }) {`,
    `  return (`,
    `    <div className="relative mx-auto w-full max-w-[1160px]">`,
    `      <div aria-hidden="true" className="pointer-events-none absolute -inset-x-10 -top-12 h-48 ${stageGlow}" />`,
    `      <div data-hero-stage className="relative rounded-[22px] p-2 ${stageOuter}">`,
    `        <div className="relative overflow-hidden rounded-[14px] ${stageInner}">`,
    `          {toolbar && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3 text-[12px]">{toolbar}</div>}`,
    `          <div className="relative">{children}</div>`,
    `          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t ${stageFade}" />`,
    `        </div>`,
    `      </div>`,
    `    </div>`,
    `  );`,
    `}`,
  ].join("\n");

  const canvasBg = isDark ? "#090A0D" : "#FAF9F6";
  const orbA = isDark ? "rgba(124, 134, 232, 0.16)" : "rgba(17, 18, 20, 0.05)";
  const orbB = isDark ? "rgba(224, 122, 95, 0.12)" : "rgba(180, 83, 9, 0.06)";
  const LivingAtmosphereCanvas = [
    `import { useEffect, useRef } from "react";`,
    ``,
    `export function LivingAtmosphereCanvas({ className = "pointer-events-none absolute inset-0 h-full w-full" }: { className?: string }) {`,
    `  const ref = useRef<HTMLCanvasElement | null>(null);`,
    `  useEffect(() => {`,
    `    const canvas = ref.current; if (!canvas) return;`,
    `    const ctx = canvas.getContext("2d"); if (!ctx) return;`,
    ...(clickOnly ? [`    const t = 0;`] : [
      `    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;`,
      `    let raf = 0, t = 0;`,
    ]),
    `    const resize = () => {`,
    `      const dpr = Math.min(window.devicePixelRatio || 1, 2);`,
    `      canvas.width = Math.max(320, Math.round(canvas.clientWidth * dpr));`,
    `      canvas.height = Math.max(180, Math.round(canvas.clientHeight * dpr));`,
    `    };`,
    `    const draw = () => {`,
    `      const { width: w, height: h } = canvas;`,
    `      ctx.fillStyle = "${canvasBg}"; ctx.fillRect(0, 0, w, h);`,
    `      const g1 = ctx.createRadialGradient(w * (0.36 + Math.sin(t) * 0.08), h * 0.22, 0, w * 0.36, h * 0.22, w * 0.52);`,
    `      g1.addColorStop(0, "${orbA}"); g1.addColorStop(1, "transparent");`,
    `      ctx.fillStyle = g1; ctx.fillRect(0, 0, w, h);`,
    `      const g2 = ctx.createRadialGradient(w * (0.68 + Math.cos(t * 0.8) * 0.07), h * 0.42, 0, w * 0.68, h * 0.42, w * 0.46);`,
    `      g2.addColorStop(0, "${orbB}"); g2.addColorStop(1, "transparent");`,
    `      ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);`,
    ...(!clickOnly ? [`      if (!reduced) { t += 0.004; raf = requestAnimationFrame(draw); }`] : []),
    `    };`,
    `    resize(); draw(); window.addEventListener("resize", resize);`,
    `    return () => { ${clickOnly ? "" : "cancelAnimationFrame(raf); "}window.removeEventListener("resize", resize); };`,
    `  }, []);`,
    `  return <canvas ref={ref} aria-hidden="true" className={className} />;`,
    `}`,
  ].join("\n");

  const bentoShell = isDark
    ? "bg-[#111318] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]"
    : "bg-white border border-[#E5E2DA] shadow-[0_14px_38px_rgba(17,18,20,0.06),inset_0_1px_0_rgba(255,255,255,0.92)]";
  const bentoFade = isDark ? "from-[#111318]" : "from-white";
  const bentoTitle = isDark ? "text-[#F4F5F7]" : "text-[#111214]";
  const bentoMuted = isDark ? "text-[#8E95A2]" : "text-[#5A5E66]";
  const bentoIconBg = isDark
    ? "bg-white/[0.06] border border-white/[0.10] text-[#F4F5F7]"
    : "bg-[#F1EFEA] border border-[#E5E2DA] text-[#111214]";

  const VisualBentoCard = [
    `import type { ReactNode } from "react";`,
    ``,
    `export function VisualBentoCard({`,
    `  media, icon, title, description, className = "",`,
    `}: { media: ReactNode; icon?: ReactNode; title: string; description: string; className?: string }) {`,
    `  return (`,
    `    <article className={\`group overflow-hidden rounded-[22px] ${bentoShell} \${className}\`}>`,
    `      <div className="relative aspect-[16/10] w-full overflow-hidden">`,
    `        {media}`,
    `        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t ${bentoFade} to-transparent" />`,
    `      </div>`,
    `      <div className="p-6 pt-3">`,
    `        <div className="flex items-center gap-2.5">`,
    `          {icon && <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] ${bentoIconBg}">{icon}</span>}`,
    `          <h3 className="text-[16px] font-semibold ${bentoTitle}">{title}</h3>`,
    `        </div>`,
    `        <p className="mt-2 max-w-[42ch] text-[13.5px] leading-relaxed ${bentoMuted}">{description}</p>`,
    `      </div>`,
    `    </article>`,
    `  );`,
    `}`,
  ].join("\n");

  const buttonMotion = clickOnly ? "motion-safe:active:scale-95" : "motion-safe:hover:-translate-y-0.5";
  const PlatformDropdownNav = `"use client";
import { useId, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";

type MenuGroup = { label: string; items: { label: string; href: string; desc?: string }[] };

export function PlatformDropdownNav({
  brand, menus, ctaLabel = "Start free", onCtaClick, pricingHref = "/pricing", signInHref = "/login",
}: {
  brand: string; menus: MenuGroup[]; ctaLabel?: string; onCtaClick: () => void;
  pricingHref?: string; signInHref?: string;
}) {
  const id = useId();
  const mobile = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [drawer, setDrawer] = useState(false);
  function close() { setOpen(null); setDrawer(false); }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E8EF] bg-white text-[#0F172A] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-blue-600"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}
      onKeyDown={e => {
        if (e.key !== "Escape") return;
        if (open !== null) { setOpen(null); trigger.current?.focus(); }
        else if (drawer) { close(); mobile.current?.focus(); }
      }}>
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6">
        <a href="/" className="truncate text-lg font-bold">{brand}</a>
        <button type="button" ref={mobile} aria-label="Toggle menu" aria-expanded={drawer}
          aria-controls={id} onClick={() => { setDrawer(!drawer); setOpen(null); }}
          className="order-last grid size-11 shrink-0 place-items-center rounded-full border border-[#E6E8EF] lg:hidden">
          {drawer ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
        <nav id={id} aria-label="Primary" className={(drawer ? "flex" : "hidden") +
          " absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] flex-col gap-2 overflow-auto border-b bg-white p-5 text-sm lg:static lg:flex lg:flex-row lg:items-center lg:gap-6 lg:overflow-visible lg:border-0 lg:p-0"}>
          {menus.map((m, i) => (
            <div key={m.label} className="relative" onBlur={e => {
              if (!e.currentTarget.contains(e.relatedTarget)) setOpen(null);
            }}>
              <button type="button" aria-expanded={open === i} aria-controls={id + "-" + i}
                onClick={e => { trigger.current = e.currentTarget; setOpen(open === i ? null : i); }}
                className="inline-flex min-h-11 items-center gap-1 font-medium hover:text-blue-700">
                {m.label}<ChevronDown size={16} aria-hidden />
              </button>
              <div id={id + "-" + i} hidden={open !== i}
                className="left-0 top-full rounded-2xl border border-[#E6E8EF] bg-white p-2 shadow-lg lg:absolute lg:w-64">
                {m.items.map(item => (
                  <a key={item.href} href={item.href} onClick={close} className="block rounded-xl p-3 hover:bg-[#F6F7FA]">
                    <strong>{item.label}</strong>
                    {item.desc && <span className="block text-xs text-[#526071]">{item.desc}</span>}
                  </a>
                ))}
              </div>
            </div>
          ))}
          <a href={pricingHref} onClick={close} className="py-3">Pricing</a>
          <a href={signInHref} onClick={close} className="py-3">Sign in</a>
        </nav>
        <button type="button" onClick={() => { close(); onCtaClick(); }}
          className="min-h-11 shrink-0 rounded-full bg-[var(--accent,#2563EB)] px-5 text-sm font-semibold text-[color:var(--accent-fg,#FFFFFF)] shadow-md motion-safe:transition-transform ${buttonMotion}">
          {ctaLabel}
        </button>
      </div>
    </header>
  );
}`;

  const PhotoActionHero = [
    `"use client";`,
    `import { useState } from "react";`,
    `import { ArrowRight } from "lucide-react";`,
    ``,
    `export function PhotoActionHero({`,
    `  imageSrc, imageAlt, headline, subtitle, placeholder = "Describe what you want to create...", ctaLabel = "Generate", onSubmit, trustNote,`,
    `}: { imageSrc: string; imageAlt: string; headline: string; subtitle: string; placeholder?: string; ctaLabel?: string; onSubmit: (val: string) => void; trustNote?: string }) {`,
    `  const [value, setValue] = useState("");`,
    `  return (`,
    `    <section className="mx-auto max-w-[1240px] px-4 pt-5 pb-12 sm:px-6">`,
    `      <div data-photo-hero className="relative overflow-hidden rounded-[20px] bg-[#0E1015] px-4 py-14 text-center text-white sm:px-10 lg:py-20">`,
    `        <img src={imageSrc} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover opacity-80" />`,
    `        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#0E1015]/60" />`,
    `        <div className="relative z-10 mx-auto max-w-[700px]">`,
    `          <h1 className="font-[var(--font-display)] text-4xl font-bold leading-[1.04] tracking-[-0.02em] [word-spacing:0.02em] [text-wrap:balance] sm:text-5xl lg:text-6xl">{headline}</h1>`,
    `          <p className="mx-auto mt-4 max-w-[48ch] text-[15.5px] leading-relaxed text-white/85">{subtitle}</p>`,
    `          <form onSubmit={(e) => { e.preventDefault(); onSubmit(value.trim()); }} className="mx-auto mt-7 flex max-w-[540px] flex-col gap-2 rounded-[18px] bg-white sm:flex-row sm:items-center sm:rounded-full p-1.5 shadow-[0_14px_36px_rgba(0,0,0,0.28)]">`,
    `            <input type="text" required value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-h-[44px] min-w-0 flex-1 rounded-full bg-transparent px-4 text-sm text-[#0F172A] placeholder:text-[#526071] focus-visible:outline-2 focus-visible:outline-blue-600" />`,
    `            <button type="submit" className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--accent,#2563EB)] px-5 text-sm font-semibold text-[color:var(--accent-fg,#FFFFFF)] motion-safe:transition-transform ${buttonMotion}"><span>{ctaLabel}</span><ArrowRight className="h-4 w-4" aria-hidden="true" /></button>`,
    `          </form>`,
    `          {trustNote && <p className="mt-4 text-xs font-medium text-white/80">{trustNote}</p>}`,
    `        </div>`,
    `      </div>`,
    `    </section>`,
    `  );`,
    `}`,
  ].join("\n");

  const MicroUICard = [
    `import type { ReactNode } from "react";`,
    ``,
    `export function MicroUICard({`,
    `  stepBadge, title, description, miniature,`,
    `}: { stepBadge?: string; title: string; description: string; miniature: ReactNode }) {`,
    `  return (`,
    `    <article className="flex flex-col rounded-[20px] border border-[#E6E8EF] bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)]">`,
    `      <div className="flex min-h-[156px] items-center justify-center rounded-[12px] bg-[#F6F7FA] p-4">{miniature}</div>`,
    `      <div className="px-2 pt-4 pb-2">`,
    `        {stepBadge && <span className="mb-2 inline-flex rounded-full bg-[#C6F135] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F172A]">{stepBadge}</span>}`,
    `        <h3 className="text-[16px] font-semibold text-[#0F172A]">{title}</h3>`,
    `        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#526071]">{description}</p>`,
    `      </div>`,
    `    </article>`,
    `  );`,
    `}`,
  ].join("\n");

  const DarkGalleryBand = [
    `import type { ReactNode } from "react";`,
    ``,
    `export function DarkGalleryBand({`,
    `  heading, subtitle, controls, children,`,
    `}: { heading: string; subtitle: string; controls?: ReactNode; children: ReactNode }) {`,
    `  return (`,
    `    <section data-contrast-band="dark" className="bg-[var(--band-dark-bg,#0E1015)] py-16 text-[var(--band-dark-fg,#F8FAFC)]">`,
    `      <div className="mx-auto max-w-[1240px] px-6">`,
    `        <div className="flex flex-wrap items-end justify-between gap-4">`,
    `          <div>`,
    `            <h2 className="font-[var(--font-display)] text-3xl font-bold tracking-[-0.02em] [text-wrap:balance] sm:text-4xl">{heading}</h2>`,
    `            <p className="mt-2 max-w-[48ch] text-sm text-[#94A3B8]">{subtitle}</p>`,
    `          </div>`,
    `          {controls}`,
    `        </div>`,
    `        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">{children}</div>`,
    `      </div>`,
    `    </section>`,
    `  );`,
    `}`,
  ].join("\n");

  return {
    SlidingSegmentedControl,
    TactileSwitch,
    AppStageFrame,
    LivingAtmosphereCanvas,
    VisualBentoCard,
    PlatformDropdownNav,
    PhotoActionHero,
    MicroUICard,
    DarkGalleryBand,
  };
}

function buildMediaBlueprint(polarity: ColorMode): CraftMediaBlueprint {
  const ctaNote =
    polarity === "dark"
      ? "Keep primary CTAs crisp architectural ivory (#F4F5F7 bg / #090A0D ink) on dark surfaces; never neon cyan/lime/magenta pills."
      : "Keep primary CTAs crisp carbon (#111214 bg / #FAF9F6 ink) on warm light surfaces with subtle specular depth.";
  return {
    heroVisualTiers: [
      "Tier 1 (Preferred): Authentic domain visual artifact: live Old-Way vs New-Way config/CLI diff, interactive economic calculator, annotated document spread, art-directed photography, or looping product video matched to the canvas.",
      "Tier 2: Living <LivingAtmosphereCanvas /> atmospheric light-field paired with a crisp interactive visual stage or architectural SVG chart/diagram (>= 180x120, >= 12px text).",
      `Tier 3 (Banned): Never paste meaningless abstract AI 3D stock renders (floating glass cubes, dark server monoliths, glowing titanium pucks) AND never ship a plain text-only coded log box with 0 images, 0 videos, and 0 canvases. ${ctaNote}`,
    ],
    brandEcosystemIcons:
      "Whenever referencing real platforms or ecosystems (Discord, Telegram, Slack, GitHub, Stripe, Linear, Node.js, Python, Go, Rust, Docker, React), render crisp recognizable brand SVGs (e.g. simple-icons paths) paired with lucide-react (16px-18px, strokeWidth={1.75}) UI icons instead of bare gray text pills.",
    sectionMediaRule:
      "Anchor both the hero and lower feature/Bento sections with real visual media (<VisualBentoCard />, artwork, video, or active rendered canvas) so lower sections never drop into a sterile flat void.",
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
  const { libraries, craftBudget: defaults } = loadCraftKit();
  const direction = signature(input.query, input, input.styleId);
  const clickOnly = direction.motionMode === "click-only";
  const craftBudget = { ...defaults, maxAmbientEffects: clickOnly ? 0 : defaults.maxAmbientEffects };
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

  const commercial = style ? isCommercialStyle(style.id) : routeIntent(input.query, polarity) === "commercial-product";
  const media = commercial ? loadCraftKit().commercialMedia : buildMediaBlueprint(polarity);
  const artifact = direction.heroArtifact;
  const preset = style?.id ?? signaturePreset(input.query);
  const useSignature = clickOnly || (commercial && !!preset && Object.hasOwn(signaturePresets, preset));
  const mediaBlueprint = useSignature ? {
    ...media,
    heroVisualTiers: [artifact.name + ". " + artifact.action, artifact.proof, artifact.fallback],
    sectionMediaRule: "Follow the specimen with a different scale or structure. Use an annotated detail, a ledger or a single result.",
  } : media;

  return {
    ...direction,
    query: input.query,
    polarity,
    ...(style ? { styleId: style.id } : input.styleId ? { styleId: input.styleId } : {}),
    totalSelected: selected.length,
    recommended: selected,
    recommendedByRole,
    installCommands: buildInstallCommands(selected),
    tsxPrimitives: buildTsxPrimitives(polarity, clickOnly),
    mediaBlueprint,
    recipes: buildCraftRecipes(polarity),
    craftBudget,
  };
}

export function loadCreativeDirections(): CreativeDirectionsData {
  if (!cachedCreativeDirections) {
    cachedCreativeDirections = JSON.parse(
      readFileSync(creativeDirectionsUrl, "utf8"),
    ) as CreativeDirectionsData;
  }
  return cachedCreativeDirections;
}

export function getCreativeBrief(input: GetCreativeBriefInput): GetCreativeBriefResult {
  const data = loadCreativeDirections();
  const queryTokens = tokenize(input.query);
  const domainTokens = tokenize(input.domain);
  const toneTokens = tokenize(input.tone);
  const seed = `${input.query}|${input.domain ?? ""}|${input.tone ?? ""}|${input.polarity ?? ""}`.toLowerCase();

  // 1. Score visual directions to determine the authentic CreativeDomain
  let bestVisual: { item: CreativeVisualDirection; score: number; tieBreaker: number } | null = null;
  const intent = routeIntent([input.query, input.domain, input.tone].join(" "), input.polarity);
  for (const dir of data.visualDirections) {
    if (intent ? dir.domain !== intent : dir.domain === "commercial-product") continue;
    let score = 0;
    for (const token of domainTokens) {
      if (dir.keywords.includes(token)) score += 30;
      else if (dir.keywords.some((kw) => kw.includes(token) || token.includes(kw))) score += 14;
    }
    for (const token of queryTokens) {
      if (dir.keywords.includes(token)) score += 22;
      else if (dir.keywords.some((kw) => kw.includes(token) || token.includes(kw))) score += 10;
    }
    for (const token of toneTokens) {
      if (dir.keywords.includes(token)) score += 10;
    }
    const tieBreaker = fnv1aHash(`${seed}:visual:${dir.id}`) % 1000;
    if (
      !bestVisual ||
      score > bestVisual.score ||
      (score === bestVisual.score && tieBreaker > bestVisual.tieBreaker)
    ) {
      bestVisual = { item: dir, score, tieBreaker };
    }
  }

  const chosenVisual = bestVisual!.item;
  const matchedDomain: CreativeDomain = chosenVisual.domain;

  // Each domain has one voice. Do not let repeated query terms switch tracks.
  const chosenVoice = data.copyVoices.find(voice => voice.domain === matchedDomain)!;

  // 3. Score anti-template narrativeArc aligned with matched domain + query intent
  let bestArc: { item: NarrativeArcSpec; score: number; tieBreaker: number } | null = null;
  for (const arc of data.narrativeArcs) {
    if (matchedDomain === "commercial-product") {
      if (arc.id !== commercialArcId(seed)) continue;
    } else if (arc.domains.includes("commercial-product")) continue;
    let score = arc.domains.includes(matchedDomain) ? 34 : 0;
    if (arc.domains.length === 1 && arc.domains[0] === matchedDomain) {
      score += 10;
    }
    if (input.polarity && arc.recommendedPolarity === input.polarity) {
      score += 12;
    }
    for (const token of queryTokens) {
      if (arc.keywords.includes(token)) score += 20;
      else if (arc.keywords.some((kw) => kw.includes(token) || token.includes(kw))) score += 8;
    }
    for (const token of domainTokens) {
      if (arc.keywords.includes(token)) score += 16;
    }
    for (const token of toneTokens) {
      if (arc.keywords.includes(token)) score += 10;
    }
    const tieBreaker = fnv1aHash(`${seed}:arc:${arc.id}`) % 1000;
    if (
      !bestArc ||
      score > bestArc.score ||
      (score === bestArc.score && tieBreaker > bestArc.tieBreaker)
    ) {
      bestArc = { item: arc, score, tieBreaker };
    }
  }
  const chosenArc = bestArc!.item;
  const darkMinimal = darkMinimalPattern.test(seed) && input.polarity !== "light";
  const recommendedPolarity: ColorMode = input.polarity ?? (darkMinimal ? "dark" : chosenArc.recommendedPolarity);
  const track: CreativeTrack =
    matchedDomain === "commercial-product"
      ? "commercial-product-led"
      : "technical-studio-editorial";

  const { keywords: _vk, ...visualDirection } = chosenVisual;
  const { keywords: _ck, ...copyDirection } = chosenVoice;
  const { domains: _ad, keywords: _ak, ...narrativeArc } = chosenArc;
  if (darkMinimal) {
    narrativeArc.recommendedStyleIds = ["obsidian-minimal", "warm-charcoal"];
    narrativeArc.recommendedTypographyPairing = "Bricolage Grotesque + Inter (obsidian-minimal)";
  }

  const preset = track === "commercial-product-led" ? signaturePreset(seed) : undefined;
  const direction = signature(seed, input, preset);
  if (preset) {
    const style = getStyleById(preset)!;
    const hero = direction.heroArtifact;
    narrativeArc.recommendedLayoutId = hero.block;
    narrativeArc.name = hero.name;
    narrativeArc.summary = style.tagline;
    narrativeArc.recommendedStyleIds = [preset, ...narrativeArc.recommendedStyleIds];
    narrativeArc.recommendedTypographyPairing = style.typography.displayFont + " + " + style.typography.bodyFont;
    narrativeArc.sectionSequence = [
      "Product navigation and account access", hero.name + ". " + hero.action,
      hero.proof, "One documented case or source detail", "Plan comparison and buying questions",
    ];
    visualDirection.summary = style.tagline;
    visualDirection.mediumName = hero.kind;
    visualDirection.authenticVisuals = [hero.proof, hero.fallback];
  }

  const bannedVisualCliches = Array.from(
    new Set([...chosenVisual.bannedGeneric3DRenders, ...data.sharedBannedVisualCliches]),
  );

  return {
    ...direction,
    query: input.query,
    track,
    matchedDomain,
    recommendedPolarity,
    recommendedStyleIds: narrativeArc.recommendedStyleIds,
    recommendedLayoutId: narrativeArc.recommendedLayoutId,
    recommendedTypographyPairing: narrativeArc.recommendedTypographyPairing,
    visualDirection,
    copyDirection,
    narrativeArc: {
      ...narrativeArc,
      recommendedPolarity,
    },
    ...(track === "commercial-product-led" ? { platformRealism: data.platformRealism } : {}),
    bannedVisualCliches,
    antiTemplateLaws: data.sharedAntiTemplateLaws,
    rejectionQuestions: data.rejectionQuestions,
  };
}
