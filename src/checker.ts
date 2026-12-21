import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { measure, compareReference, captureAuditTiles, settleEntrances } from "./aesthetics.js";
import { chromium } from "playwright";
import { getStyleById, isCommercialStyle } from "./picker.js";
import type {
  AestheticMetrics,
  AuditCategory,
  AuditDiff,
  AuditIssue,
  CheckUiMetrics,
  CheckUiOptions,
  CheckUiResult,
  DirectionOptions,
  ExpectedDesignTokens,
} from "./types.js";

const VIEWPORT_PRESETS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
} as const;
const DEFAULT_VIEWPORT = VIEWPORT_PRESETS.desktop;
const DEFAULT_TIMEOUT_MS = 25000;

const CATEGORY_SCORE_CAPS: Record<AuditCategory, number> = {
  overflow: 25,
  overlap: 20,
  contrast: 15,
  accessibility: 18,
  "tap-target": 12,
  "ai-slop": 25,
  typography: 15,
  alignment: 15,
  hierarchy: 20,
  media: 20,
  "media-richness": 10,
  "media-reuse": 15,
  "copy-slop": 15,
  "ux-integrity": 20,
  "motion-craft": 15,
  "visual-rhythm": 10,
  "overlay-clutter": 15,
  "brand-craft": 12,
  "mobile-craft": 15,
  "layout-balance": 12,
  "style-drift": 15,
};

interface AuditSnapshot {
  score: number;
  issueKeys: Set<string>;
}

const sessionAudits = new Map<string, AuditSnapshot>();

export function clearAuditSession(): void {
  sessionAudits.clear();
}

function normalizeTargetUrl(rawUrl: string): string {
  if (/^(https?|file):\/\//i.test(rawUrl)) {
    return rawUrl;
  }
  return pathToFileURL(resolve(rawUrl)).href;
}

function normalizeAuditKey(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.href.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

function issueFingerprint(issue: AuditIssue): string {
  return `${issue.category}::${issue.selector}`;
}

function deduplicateIssues(issues: AuditIssue[]): AuditIssue[] {
  const grouped = new Map<string, AuditIssue>();
  const ordered: AuditIssue[] = [];

  for (const issue of issues) {
    const normalizedMsg = issue.message
      .replace(/\b\d+x\d+px\b/g, "WxHpx")
      .replace(/\b\d+\.\d+:1\b/g, "R:1");
    const key = `${issue.severity}::${issue.category}::${issue.selector}::${normalizedMsg}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.count = (existing.count ?? 1) + 1;
    } else {
      const copy: AuditIssue = { ...issue };
      grouped.set(key, copy);
      ordered.push(copy);
    }
  }

  return ordered;
}

function calculateCalibratedScore(issues: AuditIssue[]): number {
  const byCategory = new Map<AuditCategory, AuditIssue[]>();
  for (const issue of issues) {
    const list = byCategory.get(issue.category) ?? [];
    list.push(issue);
    byCategory.set(issue.category, list);
  }

  let totalDeduction = 0;

  for (const [category, catIssues] of byCategory.entries()) {
    const sorted = [...catIssues].sort((a, b) =>
      a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1,
    );

    let catDeduction = 0;
    sorted.forEach((issue, idx) => {
      const diminishing = idx === 0 ? 1 : idx === 1 ? 0.7 : 0.4;
      const base =
        issue.severity === "error"
          ? 12
          : category === "media-richness"
            ? 10
            : 4;
      const repeats = Math.max(0, (issue.count ?? 1) - 1);
      const repeatExtra =
        repeats > 0
          ? Math.min(
              issue.severity === "error" ? 6 : 3,
              repeats * (issue.severity === "error" ? 2 : 1),
            )
          : 0;
      catDeduction += (base + repeatExtra) * diminishing;
    });

    const cap = CATEGORY_SCORE_CAPS[category] ?? 20;
    totalDeduction += Math.min(cap, catDeduction);
  }

  return Math.max(0, Math.min(100, Math.round(100 - totalDeduction)));
}

function buildVisualCritiqueChecklist(
  metrics: CheckUiMetrics,
  isDark: boolean,
  viewportWidth: number,
  styleLabel: string,
): string[] {
  const scaleNote =
    metrics.h1FontSizePx !== null
      ? `H1 ${metrics.h1FontSizePx}px vs ${metrics.bodyFontSizePx}px body (${(metrics.h1FontSizePx / Math.max(1, metrics.bodyFontSizePx)).toFixed(1)}x)`
      : `no visible H1 vs ${metrics.bodyFontSizePx}px body`;
  const mobileNote =
    viewportWidth <= 480
      ? `, mobile first visual y=${metrics.mobileFirstVisualY !== null ? `${metrics.mobileFirstVisualY}px` : "none"}, mobile nav=${metrics.mobileHasNavAccess ? "ok" : "missing"}`
      : "";

  return [
    `[REJECT 1 — Swap Test | archetype=${styleLabel}, ${isDark ? "dark" : "light"}]: If you swapped the company name on every hero visual and headline, would anyone notice it belonged to a different product?`,
    `[REJECT 2 — 6-Section SaaS Skeleton | ${metrics.distinctSectionBackgrounds} tonal bands, ${metrics.borderedBoxCount} bordered boxes]: Does this page follow the predictable AI template (Hero -> Logo Bar -> 2x2 Bento -> 3-col 'Most popular' Pricing -> FAQ -> Footer) instead of a bespoke narrativeArc from get_creative_brief?`,
    `[REJECT 3 — Visual Authenticity]: Are there any meaningless abstract AI 3D stock renders (floating glass cubes, dark server monoliths, glowing titanium pucks, neon brains) or rectangular dark seam edges against the canvas?`,
    `[REJECT 4 — AI Headline Cadence & Copy Slop]: Do 3+ section headlines end in periods with the same robotic 3-to-8-word cadence, or lean on boilerplate SaaS lines ('No surprise bills', 'Built to keep', 'Zero cold starts') and fake roleplay logs ('commit 8a4f2c1')?`,
    `[REJECT 5 — Typography & Polarity Uniform | ${scaleNote}]: Did you default lazily to pitch-black #090A0D + Plus Jakarta Sans, or crush display words with < -0.032em letter-spacing instead of -0.02em..-0.025em + word-spacing?`,
    `[REJECT 6 — Hero Visual Authority & Repetition | hero coverage=${metrics.heroMediaCoveragePct}%, ${metrics.uniqueLargeImages} unique large images, ${metrics.duplicateImageCount} duplicated]: Does the hero showcase a genuine domain artifact (live config diff, interactive calculator, annotated spread, or art-directed photo) with unique visuals per band and authentic brand SVGs?`,
    `[REJECT 7 — Mobile Framing & Live Functional Feel | hover physics=${metrics.hasHoverTransition ? "yes" : "no"}${mobileNote}]: On both 1440x900 and 390x844, is the hero visual immediately clear, does every button/tab/modal/Escape key genuinely work, and are :focus-visible rings intact?`,
  ];
}

interface ResolvedCompliance {
  styleName: string;
  isCommercialLightPreset: boolean;
  allowedColors: string[];
  allowedFonts: string[];
  maxRadiusPx: number;
}

function resolveCompliance(
  styleId?: string,
  expectedTokens?: ExpectedDesignTokens,
): ResolvedCompliance | null {
  if (!styleId && !expectedTokens) return null;

  const style = styleId ? getStyleById(styleId) : undefined;
  if (styleId && !style) {
    throw new Error(`Unknown styleId "${styleId}". Call pick_style to see valid style IDs.`);
  }

  const styleColors = style
    ? [
        style.palette.bg,
        style.palette.surface,
        style.palette.surfaceAlt,
        style.palette.text,
        style.palette.textMuted,
        style.palette.border,
        style.palette.accent,
        style.palette.accentText,
        style.palette.danger,
        style.palette.success,
        style.contrastBand.bg,
        style.contrastBand.surface,
        style.contrastBand.ink,
        style.contrastBand.muted,
        style.contrastBand.border,
        ...(style.accentPool ?? []).flatMap((v) => [v.accent, v.accentText]),
        ...(style.activeTabTokens
          ? [
              style.activeTabTokens.trackBg,
              style.activeTabTokens.activeBg,
              style.activeTabTokens.activeInk,
            ]
          : []),
      ]
    : [];

  const styleFonts = style
    ? [style.typography.displayFont, style.typography.bodyFont, style.typography.monoFont]
    : [];

  const styleMaxRadius = style ? parseFloat(style.radii.lg) || 12 : 16;

  return {
    styleName: style?.name ?? "custom-tokens",
    isCommercialLightPreset:
      !!style && isCommercialStyle(style.id),
    allowedColors: Array.from(
      new Set([...styleColors, ...(expectedTokens?.allowedColors ?? [])].map((c) => c.toUpperCase())),
    ),
    allowedFonts: Array.from(
      new Set([...styleFonts, ...(expectedTokens?.allowedFonts ?? [])]),
    ),
    maxRadiusPx: expectedTokens?.maxRadiusPx ?? styleMaxRadius,
  };
}

interface PrimaryCtaTarget {
  selector: string;
  cx: number;
  cy: number;
  hasCssTransition: boolean;
  preHover: {
    transform: string;
    backgroundColor: string;
    boxShadow: string;
    borderColor: string;
    opacity: string;
    filter: string;
  };
  rect: { x: number; y: number; width: number; height: number };
}

interface RawDomAudit {
  issues: AuditIssue[];
  metrics: Omit<CheckUiMetrics, keyof AestheticMetrics>;
  isDarkCanvas: boolean;
  primaryCta: PrimaryCtaTarget | null;
}

export async function checkUi(options: CheckUiOptions): Promise<CheckUiResult> {
  const targetUrl = normalizeTargetUrl(options.url);
  const viewport =
    options.viewport ??
    (options.viewportPreset ? VIEWPORT_PRESETS[options.viewportPreset] : DEFAULT_VIEWPORT);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fullPage = options.fullPage ?? false;
  const shouldAnnotate = options.annotate ?? true;
  const compliance = resolveCompliance(options.styleId, options.expectedTokens);

  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    try {
      await page.goto(targetUrl, { waitUntil: "networkidle", timeout: timeoutMs });
    } catch {
      await page.goto(targetUrl, { waitUntil: "load", timeout: timeoutMs });
    }

    await page.evaluate(async () => {
      if ("fonts" in document) {
        try {
          await document.fonts.ready;
        } catch {
          // Ignore font load errors on offline fixtures
        }
      }
    });

    // Capture pristine clean preview screenshot BEFORE any hover, Tab, or click probes
    let resolvedCleanScreenshotPath: string | undefined;
    if (options.cleanScreenshotPath) {
      resolvedCleanScreenshotPath = resolve(options.cleanScreenshotPath);
      mkdirSync(dirname(resolvedCleanScreenshotPath), { recursive: true });
      await page.screenshot({
        path: resolvedCleanScreenshotPath,
        fullPage,
      });
    }

    await settleEntrances(page);
    let resolvedScreenshotPath: string | undefined;
    if (options.screenshotPath && !shouldAnnotate) {
      resolvedScreenshotPath = resolve(options.screenshotPath);
      mkdirSync(dirname(resolvedScreenshotPath), { recursive: true });
      await page.screenshot({
        path: resolvedScreenshotPath,
        fullPage,
      });
    }

    const rawAudit = await page.evaluate(
      ({ complianceSpec, accentMode, motionMode }: DirectionOptions & { complianceSpec: ResolvedCompliance | null }): RawDomAudit => {
        type Rgba = { r: number; g: number; b: number; a: number };

        const issues: AuditIssue[] = [];
        let issueCounter = 0;

        const nextId = (prefix: string): string => {
          issueCounter += 1;
          return `${prefix}-${issueCounter}`;
        };

        const buildSelector = (el: Element): string => {
          const htmlEl = el as HTMLElement;
          if (htmlEl.id) return `#${htmlEl.id}`;
          const tag = el.tagName.toLowerCase();
          const classes = Array.from(el.classList)
            .filter((c) => !c.startsWith("__art_director"))
            .slice(0, 2);
          if (classes.length > 0) {
            return `${tag}.${classes.join(".")}`;
          }
          return tag;
        };

        const toRect = (r: DOMRect) => ({
          x: Math.round(r.left + window.scrollX),
          y: Math.round(r.top + window.scrollY),
          width: Math.round(r.width),
          height: Math.round(r.height),
        });

        const toHex = (c: { r: number; g: number; b: number }): string => {
          const part = (n: number) =>
            Math.max(0, Math.min(255, Math.round(n)))
              .toString(16)
              .padStart(2, "0");
          return `#${part(c.r)}${part(c.g)}${part(c.b)}`.toUpperCase();
        };

        const parseHex = (hex: string): { r: number; g: number; b: number } | null => {
          const clean = hex.replace(/^#/, "").trim();
          if (clean.length === 3) {
            return {
              r: parseInt(clean[0] + clean[0], 16),
              g: parseInt(clean[1] + clean[1], 16),
              b: parseInt(clean[2] + clean[2], 16),
            };
          }
          if (clean.length === 6) {
            return {
              r: parseInt(clean.slice(0, 2), 16),
              g: parseInt(clean.slice(2, 4), 16),
              b: parseInt(clean.slice(4, 6), 16),
            };
          }
          return null;
        };

        const hslToRgb = (h: number, s: number, l: number): { r: number; g: number; b: number } => {
          const hn = (((h % 360) + 360) % 360) / 360;
          const sn = Math.max(0, Math.min(100, s)) / 100;
          const ln = Math.max(0, Math.min(100, l)) / 100;
          if (sn === 0) {
            const v = Math.round(ln * 255);
            return { r: v, g: v, b: v };
          }
          const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
          const p = 2 * ln - q;
          const hue2rgb = (t: number) => {
            let tt = t;
            if (tt < 0) tt += 1;
            if (tt > 1) tt -= 1;
            if (tt < 1 / 6) return p + (q - p) * 6 * tt;
            if (tt < 1 / 2) return q;
            if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
            return p;
          };
          return {
            r: Math.round(hue2rgb(hn + 1 / 3) * 255),
            g: Math.round(hue2rgb(hn) * 255),
            b: Math.round(hue2rgb(hn - 1 / 3) * 255),
          };
        };

        const parseColor = (cssColor: string): Rgba | null => {
          // Chromium serializes some color-mix backgrounds as normalized sRGB.
          const srgb = cssColor.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/);
          if (srgb) return { r: 255 * Number(srgb[1]), g: 255 * Number(srgb[2]),
            b: 255 * Number(srgb[3]), a: Number(srgb[4] ?? 1) };
          const rgbMatch = cssColor.match(
            /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i,
          );
          if (rgbMatch) {
            let alpha = 1;
            if (rgbMatch[4] !== undefined) {
              alpha = rgbMatch[4].endsWith("%")
                ? parseFloat(rgbMatch[4]) / 100
                : Number(rgbMatch[4]);
            }
            return {
              r: Number(rgbMatch[1]),
              g: Number(rgbMatch[2]),
              b: Number(rgbMatch[3]),
              a: Math.max(0, Math.min(1, alpha)),
            };
          }
          const hslMatch = cssColor.match(
            /hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i,
          );
          if (hslMatch) {
            const rgb = hslToRgb(Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3]));
            let alpha = 1;
            if (hslMatch[4] !== undefined) {
              alpha = hslMatch[4].endsWith("%")
                ? parseFloat(hslMatch[4]) / 100
                : Number(hslMatch[4]);
            }
            return { ...rgb, a: Math.max(0, Math.min(1, alpha)) };
          }
          return null;
        };

        const composite = (fg: Rgba, bg: Rgba): Rgba => {
          const a = fg.a + bg.a * (1 - fg.a);
          if (a === 0) return { r: 255, g: 255, b: 255, a: 1 };
          return {
            r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
            g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
            b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
            a,
          };
        };

        const isSrOnlyOrClipped = (el: Element, style: CSSStyleDeclaration, r: DOMRect): boolean => {
          if (el.classList.contains("sr-only") || el.classList.contains("visually-hidden")) {
            return true;
          }
          if (r.width <= 2 && r.height <= 2 && style.overflow === "hidden") {
            return true;
          }
          if (
            style.clip === "rect(0px, 0px, 0px, 0px)" ||
            style.clip === "rect(1px, 1px, 1px, 1px)" ||
            style.clipPath === "inset(50%)" ||
            style.clipPath === "inset(100%)"
          ) {
            return true;
          }
          return false;
        };

        const isHiddenDrawerOrOffscreen = (
          el: Element,
          style: CSSStyleDeclaration,
          r: DOMRect,
        ): boolean => {
          if (
            el.getAttribute("aria-hidden") === "true" &&
            (style.position === "fixed" || style.position === "absolute")
          ) {
            return true;
          }
          if ((el as HTMLElement).inert) return true;
          if (style.position === "fixed" || style.position === "absolute") {
            if (r.right <= 0 || r.bottom <= 0) return true;
            if (r.left >= window.innerWidth && style.pointerEvents === "none") return true;
          }
          return false;
        };

        const isVisible = (el: Element): boolean => {
          const style = window.getComputedStyle(el);
          if (
            style.display === "none" ||
            style.visibility === "hidden" ||
            parseFloat(style.opacity || "1") < 0.05
          ) {
            return false;
          }
          const r = el.getBoundingClientRect();
          if (r.width <= 0.5 || r.height <= 0.5) return false;
          if (isSrOnlyOrClipped(el, style, r)) return false;
          if (isHiddenDrawerOrOffscreen(el, style, r)) return false;

          let parent: Element | null = el.parentElement;
          while (parent && parent !== document.documentElement) {
            const ps = window.getComputedStyle(parent);
            if (
              ps.display === "none" ||
              ps.visibility === "hidden" ||
              parseFloat(ps.opacity || "1") < 0.05
            ) {
              return false;
            }
            const pr = parent.getBoundingClientRect();
            if (isSrOnlyOrClipped(parent, ps, pr) || isHiddenDrawerOrOffscreen(parent, ps, pr)) {
              return false;
            }
            parent = parent.parentElement;
          }
          return true;
        };

        const getStickyOrFixedAncestor = (el: Element): Element | null => {
          let curr: Element | null = el;
          while (curr && curr !== document.body && curr !== document.documentElement) {
            const pos = window.getComputedStyle(curr).position;
            if (pos === "sticky" || pos === "fixed") return curr;
            curr = curr.parentElement;
          }
          return null;
        };

        const getPageBaseBg = (): Rgba => {
          const bodyBg = parseColor(window.getComputedStyle(document.body).backgroundColor);
          const htmlBg = parseColor(window.getComputedStyle(document.documentElement).backgroundColor);
          let base: Rgba = { r: 255, g: 255, b: 255, a: 1 };
          if (htmlBg && htmlBg.a > 0) base = composite(htmlBg, base);
          if (bodyBg && bodyBg.a > 0) base = composite(bodyBg, base);
          return base;
        };

        const pageBaseBg = getPageBaseBg();

        const getEffectiveBg = (el: Element): Rgba | null => {
          const layers: Rgba[] = [];
          let curr: Element | null = el;
          while (curr) {
            const style = window.getComputedStyle(curr);
            if (style.backgroundImage && style.backgroundImage !== "none") {
              return null;
            }
            const parsed = parseColor(style.backgroundColor);
            if (parsed && parsed.a > 0) {
              layers.unshift(parsed);
              if (parsed.a >= 0.99) break;
            }
            curr = curr.parentElement;
          }
          let base: Rgba = pageBaseBg;
          if (layers.length > 0 && layers[0].a >= 0.99) {
            base = layers[0];
            for (let i = 1; i < layers.length; i += 1) {
              base = composite(layers[i], base);
            }
          } else {
            for (const layer of layers) {
              base = composite(layer, base);
            }
          }
          return base;
        };

        const relativeLuminance = (c: Rgba): number => {
          const toLinear = (channel: number): number => {
            const s = channel / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
        };

        const isDarkCanvas = relativeLuminance(pageBaseBg) < 0.28;

        const contrastRatio = (fg: Rgba, bg: Rgba): number => {
          const blendedFg = fg.a < 1 ? composite(fg, bg) : fg;
          const l1 = relativeLuminance(blendedFg);
          const l2 = relativeLuminance(bg);
          const lighter = Math.max(l1, l2);
          const darker = Math.min(l1, l2);
          return (lighter + 0.05) / (darker + 0.05);
        };

        const suggestCompliantColor = (fg: Rgba, bg: Rgba, targetRatio: number): string => {
          const bgLum = relativeLuminance(bg);
          const moveDark = bgLum > 0.4;
          for (let step = 1; step <= 20; step += 1) {
            const t = step / 20;
            const candidate: Rgba = moveDark
              ? {
                  r: Math.round(fg.r * (1 - t) + 15 * t),
                  g: Math.round(fg.g * (1 - t) + 23 * t),
                  b: Math.round(fg.b * (1 - t) + 42 * t),
                  a: 1,
                }
              : {
                  r: Math.round(fg.r * (1 - t) + 248 * t),
                  g: Math.round(fg.g * (1 - t) + 250 * t),
                  b: Math.round(fg.b * (1 - t) + 252 * t),
                  a: 1,
                };
            if (contrastRatio(candidate, bg) >= targetRatio) {
              return toHex(candidate);
            }
          }
          return moveDark ? "#0F172A" : "#F8FAFC";
        };

        const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
          const rn = r / 255;
          const gn = g / 255;
          const bn = b / 255;
          const max = Math.max(rn, gn, bn);
          const min = Math.min(rn, gn, bn);
          const l = (max + min) / 2;
          if (max === min) return [0, 0, l * 100];
          const d = max - min;
          const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          let h = 0;
          if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
          else if (max === gn) h = (bn - rn) / d + 2;
          else h = (rn - gn) / d + 4;
          return [h * 60, s * 100, l * 100];
        };

        const hasDirectText = (el: Element): boolean => {
          for (const node of Array.from(el.childNodes)) {
            if (node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 0) {
              return true;
            }
          }
          return false;
        };

        // Font load verification via document.fonts
        const loadedFontsSet = new Set<string>();
        const failedFontsSet = new Set<string>();
        if ("fonts" in document) {
          for (const face of Array.from(document.fonts)) {
            const fam = face.family.replace(/["']/g, "").trim();
            if (!fam) continue;
            if (face.status === "loaded") {
              loadedFontsSet.add(fam);
            } else if (face.status === "error") {
              failedFontsSet.add(fam);
            }
          }
        }

        for (const failedFont of Array.from(failedFontsSet)) {
          issues.push({
            id: nextId("font"),
            severity: "warning",
            category: "typography",
            selector: "document",
            message: `Declared custom font "${failedFont}" failed to load`,
            details: `Browser fell back to system fonts because @font-face for "${failedFont}" errored.`,
            suggestedFix: `Verify the @font-face src URL, CORS headers, or self-host "${failedFont}" as woff2.`,
          });
        }

        const allElements = Array.from(document.querySelectorAll("body *")).filter(isVisible);
        const fontSet = new Set<string>();
        for (const el of allElements) {
          const primaryFont = window
            .getComputedStyle(el)
            .fontFamily.split(",")[0]
            ?.replace(/["']/g, "")
            .trim();
          if (primaryFont) fontSet.add(primaryFont);
        }

        const viewportW = window.innerWidth;
        const viewportH = window.innerHeight;
        const isTouchViewport = viewportW < 1024;

        // 1. Horizontal Overflow
        const horizontalOverflowPx = Math.max(
          0,
          Math.round(document.documentElement.scrollWidth - viewportW),
        );

        if (horizontalOverflowPx > 1) {
          const overflowing = allElements.filter((el) => {
            const r = el.getBoundingClientRect();
            return r.right > viewportW + 2 || r.left < -2;
          });

          const specificOverflow = overflowing.filter(
            (el) => !overflowing.some((other) => other !== el && el.contains(other)),
          );

          const reported = specificOverflow.slice(0, 3);
          if (reported.length === 0) {
            issues.push({
              id: nextId("overflow"),
              severity: "error",
              category: "overflow",
              selector: "html",
              message: `Document overflows viewport horizontally by ${horizontalOverflowPx}px`,
              details: `scrollWidth (${document.documentElement.scrollWidth}px) exceeds innerWidth (${viewportW}px).`,
              suggestedFix: `Constrain wide elements with max-width: 100%; box-sizing: border-box; instead of fixed widths.`,
            });
          } else {
            for (const el of reported) {
              const r = el.getBoundingClientRect();
              const overPx = Math.round(Math.max(r.right - viewportW, -r.left));
              issues.push({
                id: nextId("overflow"),
                severity: "error",
                category: "overflow",
                selector: buildSelector(el),
                message: `Element overflows viewport horizontally by ${overPx}px`,
                details: `Bounding right=${Math.round(r.right)}px on ${viewportW}px viewport.`,
                suggestedFix: `Set max-width: 100%; width: auto; (or wrap container with overflow-x: auto) on ${buildSelector(el)}.`,
                rect: {
                  x: Math.max(0, Math.round(r.left + window.scrollX)),
                  y: Math.round(r.top + window.scrollY),
                  width: Math.min(
                    Math.round(r.width),
                    Math.max(40, viewportW - Math.max(0, Math.round(r.left)) - 4),
                  ),
                  height: Math.round(r.height),
                },
              });
            }
          }
        }

        // 2. Element Overlap Detection (sticky/fixed stacking-layer aware)
        const overlapCandidates = Array.from(
          document.querySelectorAll(
            "h1, h2, h3, h4, button, a, input, [data-badge], .badge, .floating-badge",
          ),
        ).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          return r.width >= 16 && r.height >= 14;
        });

        let overlapCount = 0;
        const reportedOverlapEls = new Set<Element>();

        for (let i = 0; i < overlapCandidates.length && overlapCount < 5; i += 1) {
          const a = overlapCandidates[i];
          const ra = a.getBoundingClientRect();
          const layerA = getStickyOrFixedAncestor(a);

          for (let j = i + 1; j < overlapCandidates.length && overlapCount < 5; j += 1) {
            const b = overlapCandidates[j];
            if (a.contains(b) || b.contains(a)) continue;
            if (reportedOverlapEls.has(a) && reportedOverlapEls.has(b)) continue;

            const layerB = getStickyOrFixedAncestor(b);
            if (layerA !== layerB) continue;

            const rb = b.getBoundingClientRect();
            const ix = Math.max(0, Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left));
            const iy = Math.max(0, Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top));
            if (ix < 8 || iy < 8) continue;

            const overlapArea = ix * iy;
            const minArea = Math.min(ra.width * ra.height, rb.width * rb.height);
            if (overlapArea / minArea < 0.12) continue;

            overlapCount += 1;
            reportedOverlapEls.add(a);
            reportedOverlapEls.add(b);
            const ux = Math.min(ra.left, rb.left) + window.scrollX;
            const uy = Math.min(ra.top, rb.top) + window.scrollY;
            const uw = Math.max(ra.right, rb.right) - Math.min(ra.left, rb.left);
            const uh = Math.max(ra.bottom, rb.bottom) - Math.min(ra.top, rb.top);

            issues.push({
              id: nextId("overlap"),
              severity: "error",
              category: "overlap",
              selector: `${buildSelector(a)} <> ${buildSelector(b)}`,
              message: `Visible elements overlap (${Math.round(ix)}x${Math.round(iy)}px collision)`,
              details: `${buildSelector(a)} collides with ${buildSelector(b)} in the same stacking flow.`,
              suggestedFix: `Use normal flex/grid flow instead of absolute positioning on ${buildSelector(a)} or add margin/padding >= ${Math.round(iy + 8)}px.`,
              rect: {
                x: Math.round(ux),
                y: Math.round(uy),
                width: Math.round(uw),
                height: Math.round(uh),
              },
            });
          }
        }

        // 3. True Alpha-Composited WCAG Color Contrast (collect all, deduplicated post-eval)
        let contrastCount = 0;
        for (const el of allElements) {
          if (contrastCount >= 24) break;
          if (!hasDirectText(el)) continue;
          if (el.getAttribute("aria-hidden") === "true") continue;
          const rawText = (el.textContent ?? "").trim();
          if (/^[★☆\s]+$/.test(rawText)) continue;
          const isGraphicalGlyphOnly = rawText.length <= 2 && !/[A-Za-z0-9]/.test(rawText);
          const style = window.getComputedStyle(el);
          if (style.backgroundImage && style.backgroundImage !== "none") continue;

          const fg = parseColor(style.color);
          if (!fg || fg.a < 0.05) continue;
          const bg = getEffectiveBg(el);
          if (!bg) continue;
          const ratio = contrastRatio(fg, bg);

          const fontSize = parseFloat(style.fontSize || "16");
          const fontWeight = parseInt(style.fontWeight || "400", 10);
          const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
          const threshold = isGraphicalGlyphOnly || isLargeText ? 3.0 : 4.5;

          if (ratio < threshold) {
            contrastCount += 1;
            // Short, noninteractive captions on a row of marks are secondary metadata.
            // Keep the AA finding and suggested fix. Body copy and controls remain errors.
            const group = el.parentElement;
            const markCaption = el.matches("p, small, figcaption") && fontSize <= 13 && rawText.length <= 64 &&
              !el.closest("a, button, [role=button]") && !el.querySelector("a, button, [tabindex]") &&
              group?.innerText.trim().toLowerCase() === rawText.toLowerCase() &&
              group.querySelectorAll("img, svg").length >= 3;
            const severity = (el.closest("footer") || markCaption) && ratio >= 3.0 ? "warning" : "error";
            const suggestedHex = suggestCompliantColor(fg, bg, threshold);
            issues.push({
              id: nextId("contrast"),
              severity,
              category: "contrast",
              selector: buildSelector(el),
              message: `Low text contrast (${ratio.toFixed(2)}:1 over ${toHex(bg)}, requires >= ${threshold.toFixed(1)}:1)`,
              details: `Text "${(el.textContent ?? "").trim().slice(0, 48)}" fails WCAG AA after alpha compositing.`,
              suggestedFix: `Set color: ${suggestedHex}; on ${buildSelector(el)} for >= ${threshold.toFixed(1)}:1 contrast against ${toHex(bg)}.`,
              rect: toRect(el.getBoundingClientRect()),
            });
          }
        }

        // 4. Viewport-Aware Tap Target Size (v0.5: desktop footer/meta 18-23px links -> warning; <18px desktop or <36px touch -> error)
        const interactiveEls = Array.from(
          document.querySelectorAll('a, button, input:not([type="hidden"]), select, [role="button"]'),
        ).filter(isVisible);

        let tapReported = 0;
        for (const el of interactiveEls) {
          if (tapReported >= 16) break;
          const isInlineProseLink =
            el.tagName.toLowerCase() === "a" &&
            el.closest("p, li, blockquote, dd") !== null &&
            window.getComputedStyle(el).display === "inline";
          if (isInlineProseLink) continue;

          const r = el.getBoundingClientRect();
          const minDim = Math.min(r.width, r.height);
          const inFooterOrMeta = el.closest("footer") !== null || el.tagName.toLowerCase() === "a";

          if (isTouchViewport) {
            const isCompactOverlayPin =
              Math.max(r.width, r.height) <= 38 &&
              (window.getComputedStyle(el).position === "absolute" ||
                el.closest("figure, [data-media], .media, .carousel, .slide") !== null);
            const touchFix = isCompactOverlayPin
              ? `Keep pin visually compact and expand transparent touch hit-area with position: relative; and ::after { content: ""; position: absolute; inset: -8px; } on ${buildSelector(el)}.`
              : `Set min-width: 40px; min-height: 40px; padding: 8px; on ${buildSelector(el)}.`;

            if (minDim < 36) {
              tapReported += 1;
              issues.push({
                id: nextId("tap"),
                severity: minDim < 24 ? "error" : "warning",
                category: "tap-target",
                selector: buildSelector(el),
                message: `Undersized touch target (${Math.round(r.width)}x${Math.round(r.height)}px, recommended >= 40x40px on touch viewports)`,
                details: `Touch targets under 36px-40px cause frequent mis-taps on mobile and tablet.`,
                suggestedFix: touchFix,
                rect: toRect(r),
              });
            } else if (minDim < 40) {
              tapReported += 1;
              issues.push({
                id: nextId("tap"),
                severity: "warning",
                category: "tap-target",
                selector: buildSelector(el),
                message: `Small touch target (${Math.round(r.width)}x${Math.round(r.height)}px, recommended >= 40x40px on touch viewports)`,
                details: `Increase touch padding to >= 40x40px for comfortable mobile ergonomics.`,
                suggestedFix: touchFix,
                rect: toRect(r),
              });
            }
          } else if (minDim < 18) {
            tapReported += 1;
            issues.push({
              id: nextId("tap"),
              severity: "error",
              category: "tap-target",
              selector: buildSelector(el),
              message: `Undersized tap target (${Math.round(r.width)}x${Math.round(r.height)}px, min 24x24px)`,
              details: `Tiny interactive control (< 18px) fails WCAG 2.2 Target Size Minimum.`,
              suggestedFix: `Set min-width: 28px; min-height: 28px; padding: 6px; on ${buildSelector(el)}.`,
              rect: toRect(r),
            });
          } else if (minDim < 24) {
            // Exempt wide desktop text links (height >= 19px, width >= 36px) from compact-target noise
            if (el.tagName.toLowerCase() === "a" && r.height >= 19 && r.width >= 36) continue;
            tapReported += 1;
            issues.push({
              id: nextId("tap"),
              severity: inFooterOrMeta ? "warning" : "error",
              category: "tap-target",
              selector: buildSelector(el),
              message: `Compact desktop target (${Math.round(r.width)}x${Math.round(r.height)}px, recommended >= 24x24px)`,
              details: `Small desktop link or control is slightly below 24x24px target size.`,
              suggestedFix: `Add padding: 4px 6px; min-height: 24px; on ${buildSelector(el)}.`,
              rect: toRect(r),
            });
          }
        }

        const hasLargeVisual = (root: Element, minWidth: number, minHeight: number) =>
          Array.from(root.querySelectorAll("img, video, canvas, svg, figure, div, [style*=background]")).some(media => {
            const r = media.getBoundingClientRect();
            return r.width >= minWidth && r.height >= minHeight && isVisible(media) &&
              (media.matches("img, video, canvas, svg") || getComputedStyle(media).backgroundImage.includes("url("));
          });
        // Judge a cluster of visible signals, never a map, a region picker or a card in isolation.
        const signatureWarning = (el: Element, message: string, details: string, suggestedFix: string) => {
          issues.push({
            id: nextId("signature"), severity: "warning", category: "ai-slop",
            selector: buildSelector(el), message, details, suggestedFix, rect: toRect(el.getBoundingClientRect()),
          });
        };
        const heading = allElements.find(el => el.matches("h1"));
        const opening = heading?.closest("section, [data-hero], .hero, header") ?? heading?.parentElement;
        if (opening) {
          const visible = (selector: string) => Array.from(opening.querySelectorAll(selector)).filter(isVisible);
          const map = visible("img, svg, canvas, figure, [class], [id], [aria-label], [data-map]").find(el => {
            const r = el.getBoundingClientRect();
            if (r.width < 140 || r.height < 74) return false;
            const labels = ["id", "class", "alt", "aria-label", "src", "data-map"].map(k => el.getAttribute(k)).join(" ");
            return /(?:^|[\W_])(?:map|world|globe|dotmap|worldmap)(?:$|[\W_])/i.test(labels) ||
              (el.matches("svg") && el.querySelectorAll("circle").length > 60);
          });
          const text = (opening as HTMLElement).innerText ?? "";
          const samples = text.match(/\b\d{1,4}(?:\.\d+)?\s*ms\b/gi)?.length ?? 0;
          const unnamed = [opening, ...visible("[data-hero-artifact]")].find(el =>
            el.hasAttribute("data-hero-artifact") && !el.getAttribute("data-hero-artifact")?.trim());
          const renderedProof = visible("video, [data-product-proof], [data-hero-artifact], output, [role=status], pre, table, figure").some(el => {
            if (el === unnamed || (map && el.contains(map))) return false;
            if (el.matches("video[src], video:has(source), figure:has(figcaption)") &&
                (el.matches("video") || hasLargeVisual(el, 120, 80))) return true;
            const evidence = el.textContent?.trim() ?? "";
            return evidence.length >= 16 && (el.matches("[data-product-proof], [data-hero-artifact]") ||
              /\b(release|deployed|commit|trace|handshake|acknowledged|benchmark|sampled|measured|request id)\b/i.test(evidence));
          });
          const hasRegions = /\b(regions?|latency|ping|locations?|[a-z]{2}-\d)\b/i.test(text);
          if (map && samples >= 4 && hasRegions && !renderedProof) {
            signatureWarning(map, "Generic map and region latency strip without visible product proof",
              samples + " latency values accompany a map. A location selector alone cannot demonstrate the product outcome.",
              "Show a named task with its input and result, such as a gateway reconnect and acknowledged event. Keep regional data in a secondary selector.");
          } else if (unnamed) {
            signatureWarning(unnamed, "Unnamed hero artifact", "The hero declares an artifact without a name.",
              "Give data-hero-artifact the subject name and render its view or result.");
          }
        }

        // Repeated editorial grids, product lists, plan rows and working previews are legitimate.
        const families = new Map<string, { first: Element; count: number }>();
        for (const grid of allElements) {
          if (grid.children.length < 3 || !grid.matches("main, section, div, ul") ||
              grid.closest("nav, header, footer, aside, [role=listbox], [role=tablist], [data-pricing]")) continue;
          if (!/grid|flex/.test(getComputedStyle(grid).display)) continue;
          const cards = Array.from(grid.children).filter(isVisible);
          if (cards.length < 3) continue;
          const first = cards[0].getBoundingClientRect();
          if (first.width < 140 || first.height < 78) continue;
          const pattern = (el: Element) => Array.from(el.children).map(child => child.tagName).join("/");
          const shape = pattern(cards[0]);
          const uniform = cards.every(card => {
            const rect = card.getBoundingClientRect();
            return Math.abs(rect.width - first.width) <= 4 && Math.abs(rect.height - first.height) <= 12 &&
              pattern(card) === shape && card.querySelector("h2,h3,h4") && card.querySelector("p") &&
              !card.querySelector("a, button, input, select, output, details, video, canvas, table, blockquote") &&
              !hasLargeVisual(card, 90, 58) && !/[$€£]\s*\d/.test(card.textContent ?? "");
          });
          if (!uniform) continue;
          const family = families.get(shape) ?? { first: grid, count: 0 };
          family.count += cards.length;
          families.set(shape, family);
          if (family.count >= 6) {
            signatureWarning(family.first, "Repetitive uniform SaaS cards", family.count +
              " matching heading and paragraph cards have no substantial media or interactive task.",
              "Replace one grid with a working example, annotated photograph or comparison. Combine redundant claims.");
            break;
          }
        }

        // 5. AI-Slop v1 + v2 Aesthetic Detectors
        // 5a. Purple/indigo AI-template gradients
        let slopGradientReported = 0;
        let prismaticUses = 0;
        let prismaticReported = false;
        for (const el of [document.body, ...allElements]) {
          const style = getComputedStyle(el);
          const paint = style.backgroundImage + " " + style.borderImageSource;
          if (!paint.includes("gradient(")) continue;
          const rgbMatches = Array.from(paint.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:,\s*([\d.]+))?/gi));
          const hues = new Set<number>();
          for (const match of rgbMatches) {
            const [h, s, l] = rgbToHsl(Number(match[1]), Number(match[2]), Number(match[3]));
            if (Number(match[4] ?? 1) >= 0.5 && s > 40 && l > 12 && l < 92) hues.add(Math.round(h / 60) % 6);
          }
          for (const [, lightness, chroma, hue, alpha] of paint.matchAll(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/gi)) {
            if (Number(alpha ?? 1) >= 0.5 && +chroma > 0.075 && +lightness > 0.2 && +lightness < 0.97)
              hues.add(Math.round(+hue / 60) % 6);
          }
          if (hues.size >= 3 || el.hasAttribute("data-prismatic")) {
            const rect = el.getBoundingClientRect();
            const primary = el.matches("a[href],button,[role=button]") && rect.height <= 96 &&
              el.matches("[data-primary], .primary, .cta, [class*=primary], [data-prismatic=cta]");
            const widths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].map(parseFloat);
            // A solid padding-box layer can mask the center of a 1px gradient border.
            const masked = style.backgroundClip === "padding-box, border-box" &&
              /^linear-gradient\((rgb\([^)]+\)), \1\), /.test(style.backgroundImage);
            const border = Math.max(...widths) === 1 && (masked ||
              (style.borderImageSource.includes("gradient(") && !style.backgroundImage.includes("gradient(")));
            const hairline = Math.min(rect.width, rect.height) <= 1 || border;
            const optedIn = accentMode === "prismatic" || (!accentMode && el.hasAttribute("data-prismatic"));
            prismaticUses++;
            if ((!optedIn || (!primary && !hairline) || prismaticUses > 1) && !prismaticReported) {
              prismaticReported = true;
              signatureWarning(el, "Prismatic accent exceeds its permitted scope",
                "Only one opted-in primary action or 1px hairline may use a spectrum.",
                "Keep full surfaces, cards and repeated controls solid. Set accentMode to prismatic for a single accent.");
            }
            continue;
          }
          if (slopGradientReported >= 2) continue;
          let hasPurpleViolet = false;
          let hasVividSecondary = false;

          for (const m of rgbMatches) {
            const [h, s, l] = rgbToHsl(Number(m[1]), Number(m[2]), Number(m[3]));
            if (s >= 42 && l >= 20 && l <= 80 && h >= 245 && h <= 315) {
              hasPurpleViolet = true;
            } else if (s >= 45 && l >= 25 && l <= 80 && ((h >= 175 && h <= 244) || h >= 316)) {
              hasVividSecondary = true;
            }
          }

          if (hasPurpleViolet && (hasVividSecondary || rgbMatches.length >= 2)) {
            slopGradientReported += 1;
            issues.push({
              id: nextId("slop"),
              severity: "warning",
              category: "ai-slop",
              selector: buildSelector(el),
              message: `Generic AI-template purple/indigo gradient detected`,
              details: `Replace cliche purple gradient with a deliberate surface palette from pick_style.`,
              suggestedFix: `Replace background gradient on ${buildSelector(el)} with solid background: var(--bg); and deliberate typographic hierarchy.`,
              rect: toRect(el.getBoundingClientRect()),
            });
          }
        }

        // 5b. Generic AI cliche & Copy-Slop v3 Detector
        const clicheRegex =
          /\b(unleash|revolutionize|next-gen ai|elevate your workflow|supercharge your|game-changing)\b/i;
        const headings = Array.from(document.querySelectorAll("h1, h2")).filter(isVisible);
        for (const h of headings) {
          const text = (h.textContent ?? "").trim();
          const match = text.match(clicheRegex);
          if (match) {
            issues.push({
              id: nextId("slop"),
              severity: "warning",
              category: "ai-slop",
              selector: buildSelector(h),
              message: `Generic AI cliche headline phrase ("${match[0]}")`,
              details: `Replace vague marketing filler with concrete product capabilities.`,
              suggestedFix: `Rewrite ${buildSelector(h)} to state what the product does concretely without "${match[0]}".`,
              rect: toRect(h.getBoundingClientRect()),
            });
            break;
          }
        }

        // 5b2. Copy-Slop v3: Formulaic antithetical slogans, LLM brochure clichés, dot-chained mono eyebrows
        const antitheticalRegex =
          /^\s*(?:two|one|three|four)\s+[a-z0-9-]+(?:\s+[a-z0-9-]+)?\.\s+one\s+[a-z0-9-]+(?:\s+[a-z0-9-]+){0,2}\.?\s*$/i;
        const brochureClicheRegex =
          /\b(shaped by|quiet light|tailored to|elevate your|reimagine|seamlessly|crafted for those who)\b|\bwhere\s+[a-z]{3,16}\s+meets\s+[a-z]{3,16}\b/i;

        const copyHeadingEls = Array.from(document.querySelectorAll("h1, h2, h3")).filter(isVisible);
        let antitheticalReported = false;
        let brochureReported = 0;

        for (const h of copyHeadingEls) {
          const text = (h.textContent ?? "").replace(/\s+/g, " ").trim();
          if (!antitheticalReported && antitheticalRegex.test(text)) {
            antitheticalReported = true;
            issues.push({
              id: nextId("copy"),
              severity: "warning",
              category: "copy-slop",
              selector: buildSelector(h),
              message: `LLM formulaic slogan detected ("${text.slice(0, 60)}")`,
              details: `Antithetical "Two X. One Y." taglines read like synthetic LLM brochure copy.`,
              suggestedFix: `Rewrite ${buildSelector(h)} as one plainspoken, factual statement about what the product physically does or measures.`,
              rect: toRect(h.getBoundingClientRect()),
            });
            continue;
          }
          if (brochureReported < 2) {
            const match = text.match(brochureClicheRegex);
            if (match) {
              brochureReported += 1;
              issues.push({
                id: nextId("copy"),
                severity: "warning",
                category: "copy-slop",
                selector: buildSelector(h),
                message: `LLM brochure phrase in heading ("${match[0]}")`,
                details: `Poetic filler like "${match[0]}" undermines authentic founder/engineering voice.`,
                suggestedFix: `Replace "${match[0]}" in ${buildSelector(h)} with concrete material, acoustic, or functional facts.`,
                rect: toRect(h.getBoundingClientRect()),
              });
            }
          }
        }

        // 5b2b. Repetitive AI Headline Cadence (v2.0.0): >= 3 h1/h2 headings where >= 75% end with a period in uniform 3-9 word sloganeering
        const cadenceHeadings = Array.from(document.querySelectorAll("h1, h2")).filter(
          (h) => isVisible(h) && !h.closest("header, nav, footer, dialog, code, pre"),
        );
        if (cadenceHeadings.length >= 3) {
          const sloganPeriodHeadings = cadenceHeadings.filter((h) => {
            const txt = (h.textContent ?? "").replace(/\s+/g, " ").trim();
            if (!/[^.]\.\s*$/.test(txt)) return false;
            const words = txt
              .replace(/\.+$/, "")
              .trim()
              .split(/\s+/)
              .filter(Boolean);
            return words.length >= 3 && words.length <= 9;
          });
          if (
            sloganPeriodHeadings.length >= 3 &&
            sloganPeriodHeadings.length / cadenceHeadings.length >= 0.75
          ) {
            const firstH = sloganPeriodHeadings[0];
            issues.push({
              id: nextId("copy"),
              severity: "warning",
              category: "copy-slop",
              selector: buildSelector(firstH),
              message: `Repetitive AI headline cadence: ${sloganPeriodHeadings.length}/${cadenceHeadings.length} h1/h2 headings end in a period with uniform sloganeering`,
              details: `Ending almost every section headline in a period across a 3-9 word cadence reads as synthetic AI template copy.`,
              suggestedFix: `Vary headline structure and punctuation across sections (mix unpunctuated titles, direct questions, and concrete technical statements) instead of ending every heading with a period.`,
              rect: toRect(firstH.getBoundingClientRect()),
            });
          }
        }

        // 5b2c. Boilerplate AI SaaS Phrases (v2.0.0)
        const saasBoilerplateRegex =
          /\b(no surprise bills|built to keep|everything you need to|start building today|scale effortlessly|zero friction)\b/i;
        let saasBoilerplateReported = 0;
        const saasCopyEls = Array.from(
          document.querySelectorAll("h1, h2, h3, p, span, li"),
        ).filter((el) => {
          if (!isVisible(el) || el.closest("code, pre, script, style, svg")) return false;
          const tag = el.tagName.toLowerCase();
          if (!["h1", "h2", "h3"].includes(tag) && !hasDirectText(el)) return false;
          const txt = (el.textContent ?? "").replace(/\s+/g, " ").trim();
          return txt.length >= 10 && txt.length <= 320;
        });
        for (const el of saasCopyEls) {
          if (saasBoilerplateReported >= 2) break;
          const txt = (el.textContent ?? "").replace(/\s+/g, " ").trim();
          const match = txt.match(saasBoilerplateRegex);
          if (match) {
            saasBoilerplateReported += 1;
            issues.push({
              id: nextId("copy"),
              severity: "warning",
              category: "copy-slop",
              selector: buildSelector(el),
              message: `Boilerplate AI SaaS phrase detected ("${match[0]}")`,
              details: `Generic SaaS marketing filler ("${match[0]}") undermines product specificity and voice credibility.`,
              suggestedFix: `Replace "${match[0]}" in ${buildSelector(el)} with concrete product mechanics, real trade-offs, or verifiable numbers.`,
              rect: toRect(el.getBoundingClientRect()),
            });
          }
        }

        const heroCopyPs = Array.from(document.querySelectorAll("p")).filter((p) => {
          if (!isVisible(p) || p.closest("footer, nav, code, pre")) return false;
          const r = p.getBoundingClientRect();
          const txt = (p.textContent ?? "").replace(/\s+/g, " ").trim();
          return r.top + window.scrollY <= 1600 && txt.length >= 12 && txt.length <= 320;
        });
        for (const p of heroCopyPs.slice(0, 8)) {
          if (brochureReported >= 2) break;
          const text = (p.textContent ?? "").replace(/\s+/g, " ").trim();
          const match = text.match(brochureClicheRegex);
          if (match) {
            brochureReported += 1;
            issues.push({
              id: nextId("copy"),
              severity: "warning",
              category: "copy-slop",
              selector: buildSelector(p),
              message: `LLM brochure phrase in hero/intro copy ("${match[0]}")`,
              details: `Generic brochure phrasing ("${match[0]}") weakens editorial credibility.`,
              suggestedFix: `Rewrite ${buildSelector(p)} with plainspoken, specific facts instead of "${match[0]}".`,
              rect: toRect(p.getBoundingClientRect()),
            });
          }
        }

        // Dot/pipe-chained mono eyebrow templates (e.g. "Copenhagen · M1 & D1 · Batch 04")
        const chainedEyebrows: Element[] = [];
        for (const el of allElements) {
          if (el.closest("header, nav, footer, table, code, pre, svg")) continue;
          const tag = el.tagName.toLowerCase();
          if (["button", "a", "input", "select", "th", "td", "h1"].includes(tag)) continue;
          if (!hasDirectText(el)) continue;
          const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
          if (text.length < 10 || text.length > 68) continue;
          if (text.startsWith("$") || /\b(p50|p95|p99|\d+ms|\d+%)\b/i.test(text)) continue;
          const style = window.getComputedStyle(el);
          const fontSize = parseFloat(style.fontSize || "16");
          if (fontSize > 14.5) continue;

          const segments = text
            .split(/\s*[·•|]\s*/)
            .map((s) => s.trim())
            .filter((s) => s.length > 0);
          if (segments.length >= 3 && segments.every((s) => s.length >= 2 && s.length <= 24)) {
            chainedEyebrows.push(el);
          }
        }

        if (chainedEyebrows.length > 0) {
          const heroOrRepeated =
            chainedEyebrows.length >= 2 ||
            chainedEyebrows.some((el) => el.getBoundingClientRect().top + window.scrollY < 900);
          if (heroOrRepeated) {
            const first = chainedEyebrows[0];
            const sample = (first.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 52);
            issues.push({
              id: nextId("copy"),
              severity: "warning",
              category: "copy-slop",
              selector: buildSelector(first),
              message: `Dot/pipe-chained mono eyebrow template detected ("${sample}")`,
              details: `3-segment separator eyebrows ("City · Model · Batch 04") have become a telltale AI wireframe cliche.`,
              suggestedFix: `Remove the chained metadata eyebrow on ${buildSelector(first)} and integrate essential model/location details cleanly into body copy or a quiet colophon.`,
              rect: toRect(first.getBoundingClientRect()),
            });
          }
        }

        // 5b3. LLM Placeholder Persona & Company Cliché Cast (v1.0.1)
        const personaCliches = [
          "Maya Chen",
          "Elena Rostova",
          "Marcus Vance",
          "Sarah Jenkins",
          "Alex Rivera",
          "Northstar Logistics",
          "Acme Corp",
        ];
        const visibleProseSample = allElements
          .filter((el) => !el.closest("code, pre, script, style") && hasDirectText(el))
          .map((el) => (el.textContent ?? "").trim())
          .join(" ");
        const matchedPersonas = personaCliches.filter((name) =>
          new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
            visibleProseSample,
          ),
        );
        const hasSyntheticDemoMetric = /\$\d{2,4}k\s*ARR\b|\bSpec\s*\d{3,4}\b/i.test(
          visibleProseSample,
        );
        if (
          matchedPersonas.length >= 2 ||
          (matchedPersonas.length >= 1 && hasSyntheticDemoMetric)
        ) {
          const matchedEl = allElements.find(
            (el) =>
              !el.closest("code, pre, script, style") &&
              hasDirectText(el) &&
              matchedPersonas.some((name) =>
                (el.textContent ?? "").toLowerCase().includes(name.toLowerCase()),
              ),
          );
          issues.push({
            id: nextId("copy"),
            severity: "warning",
            category: "copy-slop",
            selector: matchedEl ? buildSelector(matchedEl) : "main",
            message: `LLM placeholder cliché cast detected (${matchedPersonas.slice(0, 3).join(", ")})`,
            details: `Overused AI mock names ("Maya Chen", "Northstar Logistics", "Acme Corp") make product previews look synthetic.`,
            suggestedFix: `Replace generic LLM placeholder names (${matchedPersonas.slice(0, 3).join(", ")}) with grounded, domain-specific realistic entities and real workflow copy.`,
            rect: matchedEl ? toRect(matchedEl.getBoundingClientRect()) : undefined,
          });
        }

        // 5c. Eyebrow Spam Detector (> 3 small uppercase tracked labels in main content)
        const eyebrowEls: Element[] = [];
        for (const el of allElements) {
          if (el.closest("header, nav, footer, table, code, pre, svg")) continue;
          const tag = el.tagName.toLowerCase();
          if (["button", "a", "input", "select", "th", "td", "code", "pre", "h1"].includes(tag)) {
            continue;
          }
          if (!hasDirectText(el)) continue;
          const text = (el.textContent ?? "").trim();
          if (text.length < 3 || text.length > 42) continue;
          const style = window.getComputedStyle(el);
          const fontSize = parseFloat(style.fontSize || "16");
          if (fontSize > 13.5) continue;

          const letterCount = (text.match(/[A-Za-z]/g) ?? []).length;
          if (letterCount < 3) continue;
          const isAllCaps =
            style.textTransform === "uppercase" ||
            (text === text.toUpperCase() && /[A-Z]{2}/.test(text));
          if (isAllCaps) {
            eyebrowEls.push(el);
          }
        }

        if (eyebrowEls.length > 3) {
          issues.push({
            id: nextId("slop"),
            severity: "warning",
            category: "ai-slop",
            selector: buildSelector(eyebrowEls[0]),
            message: `Eyebrow spam: ${eyebrowEls.length} small uppercase eyebrow labels detected (max 3)`,
            details: `Repeating tiny ALL-CAPS labels above every section creates monotonous AI-template rhythm.`,
            suggestedFix: `Remove decorative micro-eyebrows above section headings and let heading scale and whitespace carry hierarchy.`,
            rect: toRect(eyebrowEls[0].getBoundingClientRect()),
          });
        }

        // 5d. Boxitis / Border Clutter (> 6 uniform bordered boxes or nested bordered boxes)
        const mainFlowBoxes = allElements.filter((el) => {
          if (complianceSpec?.isCommercialLightPreset && el.matches("details:has(summary), article:has(img, video)")) return false;
          if (el.closest("header, nav, footer")) return false;
          const tag = el.tagName.toLowerCase();
          if (["button", "a", "input", "select", "table", "thead", "tbody", "tr", "td", "th"].includes(tag)) {
            return false;
          }
          const r = el.getBoundingClientRect();
          if (r.width < 140 || r.height < 60 || r.width >= viewportW - 12) return false;
          const s = window.getComputedStyle(el);
          const hasFourBorders =
            parseFloat(s.borderTopWidth) >= 0.8 &&
            parseFloat(s.borderRightWidth) >= 0.8 &&
            parseFloat(s.borderBottomWidth) >= 0.8 &&
            parseFloat(s.borderLeftWidth) >= 0.8 &&
            s.borderTopStyle !== "none";
          if (!hasFourBorders) return false;
          const bc = parseColor(s.borderTopColor);
          if (!bc || bc.a < 0.08) return false;
          const bg = parseColor(s.backgroundColor);
          return bg !== null && bg.a >= 0.2;
        });

        if (mainFlowBoxes.length > 6) {
          issues.push({
            id: nextId("slop"),
            severity: "warning",
            category: "ai-slop",
            selector: buildSelector(mainFlowBoxes[0]),
            message: `Boxitis: ${mainFlowBoxes.length} uniform bordered containers in main flow (max 6)`,
            details: `Wrapping every content block in 1px bordered boxes flattens visual rhythm.`,
            suggestedFix: `Remove card borders on prose/feature blocks; alternate open borderless typography with a single full-bleed tonal band.`,
            rect: toRect(mainFlowBoxes[0].getBoundingClientRect()),
          });
        }

        let nestedReported = false;
        for (const child of mainFlowBoxes) {
          if (nestedReported) break;
          const parentBox = mainFlowBoxes.find(
            (other) => other !== child && other.contains(child),
          );
          if (parentBox) {
            nestedReported = true;
            issues.push({
              id: nextId("slop"),
              severity: "warning",
              category: "ai-slop",
              selector: `${buildSelector(parentBox)} > ${buildSelector(child)}`,
              message: `Nested bordered boxes detected (${buildSelector(child)} inside ${buildSelector(parentBox)})`,
              details: `Box-inside-box framing adds visual clutter without aiding comprehension.`,
              suggestedFix: `Remove the outer or inner border on ${buildSelector(child)} and use spacing or a subtle tonal shift instead.`,
              rect: toRect(child.getBoundingClientRect()),
            });
          }
        }

        // 5e. AI-Slop v2 Patterns: 01/02/03/04 indexed rows & 4-column stat strip below hero
        const indexMarkerEls = allElements.filter((el) => {
          if (el.closest("header, nav, footer, table, code, pre")) return false;
          if (el.children.length > 0) return false;
          const t = (el.textContent ?? "").trim();
          return /^0[1-4]$/.test(t);
        });
        const foundIndices = new Set(indexMarkerEls.map((el) => (el.textContent ?? "").trim()));
        if (foundIndices.has("01") && foundIndices.has("02") && foundIndices.has("03")) {
          issues.push({
            id: nextId("slop"),
            severity: "warning",
            category: "ai-slop",
            selector: buildSelector(indexMarkerEls[0].parentElement ?? indexMarkerEls[0]),
            message: `AI-slop v2 cliche: sequential 01/02/03 indexed feature rows detected`,
            details: `Numbered 01-04 feature lists have become a predictable AI dev-tool template pattern.`,
            suggestedFix: `Replace numbered 01-04 rows with an asymmetric borderless editorial spread or an interactive workflow showcase.`,
            rect: toRect((indexMarkerEls[0].parentElement ?? indexMarkerEls[0]).getBoundingClientRect()),
          });
        }

        let statStripReported = false;
        for (const container of allElements) {
          if (statStripReported) break;
          if (container.closest("header, nav, footer, table")) continue;
          if (container.getAttribute("aria-hidden") === "true") continue;
          const s = window.getComputedStyle(container);
          if (!/(flex|grid)/i.test(s.display)) continue;
          const cr = container.getBoundingClientRect();
          if (cr.top < 200 || cr.top > 1350 || cr.width < 600 || cr.height < 48 || cr.height > 220) continue;

          const visibleKids = Array.from(container.children).filter(isVisible);
          if (visibleKids.length !== 4) continue;
          const firstTop = visibleKids[0].getBoundingClientRect().top;
          const singleRow = visibleKids.every(
            (k) => Math.abs(k.getBoundingClientRect().top - firstTop) <= 10,
          );
          if (!singleRow) continue;

          const metricLikeKids = visibleKids.filter((k) => {
            if (k.querySelector("button, input, select, img")) return false;
            const txt = (k.textContent ?? "").replace(/\s+/g, " ").trim();
            return txt.length >= 3 && txt.length <= 60 && /\d/.test(txt);
          });

          if (metricLikeKids.length >= 3) {
            statStripReported = true;
            issues.push({
              id: nextId("slop"),
              severity: "warning",
              category: "ai-slop",
              selector: buildSelector(container),
              message: `AI-slop v2 cliche: generic 4-column stat strip detected below hero`,
              details: `A 4-column single-metric KPI banner directly under the hero reads as templated AI boilerplate.`,
              suggestedFix: `Replace the 4-stat strip with concrete narrative proof, a live interactive product state, or integrate key numbers into prose.`,
              rect: toRect(cr),
            });
          }
        }

        // 5f. Effect Circus Guard (v1.0): > 4 large colored glow shadows or > 6 heavy backdrop-blur panels in hero
        let coloredGlowHeroCount = 0;
        let heavyBlurHeroCount = 0;
        let firstGlowEl: Element | null = null;
        let firstBlurEl: Element | null = null;

        for (const el of allElements) {
          if (el.closest("header, nav, footer")) continue;
          const r = el.getBoundingClientRect();
          if (r.top >= viewportH || r.bottom <= 0 || r.width < 24 || r.height < 20) continue;
          const s = window.getComputedStyle(el);

          const shadow = s.boxShadow;
          if (shadow && shadow !== "none") {
            const colorMatches = Array.from(
              shadow.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/gi),
            );
            const pxMatches = Array.from(shadow.matchAll(/(-?[\d.]+)px/gi)).map((m) =>
              Math.abs(parseFloat(m[1])),
            );
            const hasLargeBlurOrSpread = pxMatches.some((px) => px >= 30);
            const hasColoredGlow = colorMatches.some((m) => {
              const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
              if (a < 0.15) return false;
              const [, sat] = rgbToHsl(Number(m[1]), Number(m[2]), Number(m[3]));
              return sat >= 35;
            });
            if (hasLargeBlurOrSpread && hasColoredGlow) {
              coloredGlowHeroCount += 1;
              if (!firstGlowEl) firstGlowEl = el;
            }
          }

          const bf =
            (s.backdropFilter && s.backdropFilter !== "none" ? s.backdropFilter : "") ||
            s.getPropertyValue("-webkit-backdrop-filter") ||
            "";
          const blurMatch = bf.match(/blur\(\s*([\d.]+)px\s*\)/i);
          if (blurMatch && parseFloat(blurMatch[1]) >= 8) {
            heavyBlurHeroCount += 1;
            if (!firstBlurEl) firstBlurEl = el;
          }
        }

        if (coloredGlowHeroCount > 4 && firstGlowEl) {
          issues.push({
            id: nextId("circus"),
            severity: "warning",
            category: "ai-slop",
            selector: buildSelector(firstGlowEl),
            message: `Effect circus: ${coloredGlowHeroCount} hero elements stack large colored glow shadows (max 4)`,
            details: `Stacking multiple giant colored glow shadows in one viewport creates noisy AI-template glare.`,
            suggestedFix: `Enforce the Minimalist Craft Budget (maxAmbientEffects: 1): remove excess colored glow box-shadows and keep at most one restrained ambient light wash.`,
            rect: toRect(firstGlowEl.getBoundingClientRect()),
          });
        }
        if (heavyBlurHeroCount > 6 && firstBlurEl) {
          issues.push({
            id: nextId("circus"),
            severity: "warning",
            category: "ai-slop",
            selector: buildSelector(firstBlurEl),
            message: `Effect circus: ${heavyBlurHeroCount} heavy backdrop-filter blur panels crowded in hero (max 6)`,
            details: `Layering more than 6 heavy frosted glass blurs inside one viewport degrades legibility and frame rate.`,
            suggestedFix: `Reserve frosted glass for 1-2 focal surfaces and use clean OKLCH tonal stepping elsewhere.`,
            rect: toRect(firstBlurEl.getBoundingClientRect()),
          });
        }

        // 5f2. Garish Neon CTA Fill on Dark Canvas (v1.2.0): catch neon cyan/lime/magenta CTA pills on dark backgrounds
        if (relativeLuminance(pageBaseBg) < 0.08) {
          let neonCtaReported = 0;
          const darkCtaCandidates = interactiveEls.filter((el) => {
            if (el.closest('[role="tablist"]') !== null || el.getAttribute("role") === "tab") {
              return false;
            }
            const r = el.getBoundingClientRect();
            return r.width >= 72 && r.height >= 30;
          });

          for (const el of darkCtaCandidates) {
            if (neonCtaReported >= 2) break;
            const s = window.getComputedStyle(el);
            const samples: Array<{ r: number; g: number; b: number }> = [];
            const bg = parseColor(s.backgroundColor);
            if (bg && bg.a >= 0.7) {
              samples.push({ r: bg.r, g: bg.g, b: bg.b });
            }
            if (s.backgroundImage && s.backgroundImage.includes("gradient(")) {
              const stops = Array.from(
                s.backgroundImage.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/gi),
              );
              for (const m of stops.slice(0, 3)) {
                samples.push({ r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) });
              }
            }

            let neonHit: { rgb: { r: number; g: number; b: number }; sat: number } | null = null;
            for (const rgb of samples) {
              const [h, sat, lum] = rgbToHsl(rgb.r, rgb.g, rgb.b);
              const isNeonHue = (h >= 75 && h <= 215) || (h >= 280 && h <= 340);
              if (isNeonHue && sat >= 70 && lum >= 44) {
                neonHit = { rgb, sat };
                break;
              }
            }

            if (neonHit) {
              neonCtaReported += 1;
              issues.push({
                id: nextId("slop"),
                severity: "warning",
                category: "ai-slop",
                selector: buildSelector(el),
                message: `Garish neon CTA fill (${toHex(neonHit.rgb)}) on dark canvas looks like a generic crypto/gamer template`,
                details: `High-saturation neon cyan/lime/magenta CTA fills (${Math.round(neonHit.sat)}% saturation) look loud against dark surfaces.`,
                suggestedFix: `Use crisp architectural ivory (background: #F4F5F7; color: #090A0D; box-shadow: 0 4px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.85);) or deep tonal glass on ${buildSelector(el)}, reserving saturated accents strictly for <= 14% ambient washes and small status dots.`,
                rect: toRect(el.getBoundingClientRect()),
              });
            }
          }
        }

        // 5g. Dead href="#" or javascript:void(0) links (v1.0 ux-integrity)
        let deadLinksReported = 0;
        const allAnchors = Array.from(document.querySelectorAll("a[href]")).filter(isVisible);
        for (const link of allAnchors) {
          if (deadLinksReported >= 3) break;
          const rawHref = (link.getAttribute("href") ?? "").trim();
          const isBareDeadHref = rawHref === "#" || /^javascript\s*:/i.test(rawHref);
          if (!isBareDeadHref) continue;
          const wiredAsWidget =
            link.getAttribute("role") === "button" ||
            link.hasAttribute("aria-controls") ||
            link.hasAttribute("aria-expanded");
          if (wiredAsWidget) continue;

          deadLinksReported += 1;
          issues.push({
            id: nextId("ux"),
            severity: "warning",
            category: "ux-integrity",
            selector: buildSelector(link),
            message: `Dead placeholder link (${rawHref}) on ${buildSelector(link)}`,
            details: `Links pointing to bare "#" or javascript:void(0) scroll to top or do nothing when clicked.`,
            suggestedFix: `Point ${buildSelector(link)} to a real destination/section ID, or convert it to a working <button type="button"> action.`,
            rect: toRect(link.getBoundingClientRect()),
          });
        }
        // 6. Typography Scale Ratio & Readable Line Measure (v0.4)
        const h1s = Array.from(document.querySelectorAll("h1")).filter(isVisible);
        const primaryH1 = h1s[0] ?? null;
        const prosePs = Array.from(document.querySelectorAll("p")).filter(
          (p) => isVisible(p) && (p.textContent ?? "").trim().length >= 30,
        );
        const bodySample = prosePs[0] ?? document.body;
        const bodyFontSizePx = Math.round(parseFloat(window.getComputedStyle(bodySample).fontSize || "16"));
        const h1FontSizePx = primaryH1
          ? Math.round(parseFloat(window.getComputedStyle(primaryH1).fontSize || "32"))
          : null;

        const isCompactAppShell =
          document.querySelector("aside") !== null && document.querySelector("table") !== null;

        if (viewportW >= 1024 && primaryH1 && h1FontSizePx !== null) {
          const ratio = h1FontSizePx / Math.max(1, bodyFontSizePx);
          if (ratio < 3.0 || (!isCompactAppShell && h1FontSizePx < 40)) {
            const targetPx = Math.max(48, Math.ceil(bodyFontSizePx * 3.5));
            issues.push({
              id: nextId("type"),
              severity: "warning",
              category: "typography",
              selector: buildSelector(primaryH1),
              message: `Timid display scale: h1 is ${h1FontSizePx}px (${ratio.toFixed(1)}x body ${bodyFontSizePx}px, target >= 3.0x / >= 48px)`,
              details: `Weak display-to-body ratio flattens desktop hero authority.`,
              suggestedFix: `Increase ${buildSelector(primaryH1)} font-size to >= ${targetPx}px with tight line-height (0.98-1.08) and restrained negative tracking (-0.02em to -0.025em).`,
              rect: toRect(primaryH1.getBoundingClientRect()),
            });
          }
        }

        let wideMeasureReported = 0;
        for (const p of prosePs) {
          if (wideMeasureReported >= 2) break;
          if ((p.textContent ?? "").trim().length <= 120) continue;
          const r = p.getBoundingClientRect();
          if (r.width > 760) {
            wideMeasureReported += 1;
            issues.push({
              id: nextId("type"),
              severity: "warning",
              category: "typography",
              selector: buildSelector(p),
              message: `Overly wide prose line measure (${Math.round(r.width)}px > 760px max)`,
              details: `Long paragraphs wider than ~75-80 characters hurt scanning and reading comfort.`,
              suggestedFix: `Add max-width: 65ch; (<= 720px) to ${buildSelector(p)}.`,
              rect: toRect(r),
            });
          }
        }

        // 6b. Heading Orphan & Typography Balance on desktop (v0.7)
        if (viewportW >= 1024) {
          const balanceCandidates = Array.from(document.querySelectorAll("h1, h2")).filter((h) => {
            if (!isVisible(h)) return false;
            const s = window.getComputedStyle(h);
            const fs = parseFloat(s.fontSize || "16");
            if (h.tagName.toLowerCase() === "h2" && fs < 32) return false;
            const tw = (s.getPropertyValue("text-wrap") || "").trim().toLowerCase();
            if (tw === "balance") return false;
            return (h.textContent ?? "").trim().split(/\s+/).length >= 4;
          });

          let orphanReported = 0;
          for (const h of balanceCandidates) {
            if (orphanReported >= 2) break;
            const lineBuckets = new Map<number, string[]>();
            const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              const txt = node.textContent ?? "";
              const wordRegex = /\S+/g;
              let m: RegExpExecArray | null;
              while ((m = wordRegex.exec(txt)) !== null) {
                const range = document.createRange();
                range.setStart(node, m.index);
                range.setEnd(node, m.index + m[0].length);
                const rects = range.getClientRects();
                if (rects.length === 0) continue;
                const bucket = Math.round(rects[0].top / 6);
                const existing = lineBuckets.get(bucket) ?? [];
                existing.push(m[0]);
                lineBuckets.set(bucket, existing);
              }
            }

            const sortedLineKeys = Array.from(lineBuckets.keys()).sort((a, b) => a - b);
            if (sortedLineKeys.length >= 2) {
              const lastLine = lineBuckets.get(sortedLineKeys[sortedLineKeys.length - 1]) ?? [];
              if (lastLine.length === 1) {
                const rawLastWord = lastLine[0];
                const cleanWord = rawLastWord.replace(/^[("'“‘]+|[.,!?;:)"'”’—–-]+$/g, "");
                if (cleanWord.length > 0 && cleanWord.length <= 6) {
                  orphanReported += 1;
                  issues.push({
                    id: nextId("type"),
                    severity: "warning",
                    category: "typography",
                    selector: buildSelector(h),
                    message: `Heading orphan: final line of ${buildSelector(h)} strands single short word "${rawLastWord}" without text-wrap: balance`,
                    details: `Multi-line display heading ends with a lone short word across ${sortedLineKeys.length} lines.`,
                    suggestedFix: `Add text-wrap: balance; or tighten max-width on ${buildSelector(h)} so "${rawLastWord}" does not sit alone on the last line.`,
                    rect: toRect(h.getBoundingClientRect()),
                  });
                }
              }
            }
          }
        }

        // 6c. Cramped Small-Text Negative Tracking (v1.1.0): restrict display tracking strictly to headlines >= 32px
        let crampedTrackingReported = 0;
        const smallTextEls = Array.from(
          document.querySelectorAll("h2, h3, h4, h5, h6, button, a, label, strong, span, div, p"),
        ).filter((el) => {
          if (!isVisible(el) || el.closest("code, pre, svg")) return false;
          if (!hasDirectText(el)) return false;
          const txt = (el.textContent ?? "").replace(/\s+/g, " ").trim();
          return txt.length >= 6;
        });

        for (const el of smallTextEls) {
          if (crampedTrackingReported >= 2) break;
          const s = window.getComputedStyle(el);
          const fs = parseFloat(s.fontSize || "16");
          if (Number.isNaN(fs) || fs <= 0 || fs > 18.5) continue;
          if (!s.letterSpacing || s.letterSpacing === "normal") continue;
          const lsPx = parseFloat(s.letterSpacing);
          if (Number.isNaN(lsPx)) continue;
          if (lsPx <= -0.45 || lsPx < -0.028 * fs) {
            crampedTrackingReported += 1;
            const emVal = (lsPx / fs).toFixed(3);
            issues.push({
              id: nextId("type"),
              severity: "warning",
              category: "typography",
              selector: buildSelector(el),
              message: `Cramped small-text tracking: ${buildSelector(el)} (${Math.round(fs)}px) uses tight negative letter-spacing (${lsPx.toFixed(2)}px / ${emVal}em)`,
              details: `Tight negative display tracking (-0.03em to -0.05em) squeezes letters together on small UI titles and labels (<= 18px).`,
              suggestedFix: `Reset letter-spacing: normal (or >= -0.01em) on ${buildSelector(el)}; reserve tight negative tracking strictly for display headlines >= 32px.`,
              rect: toRect(el.getBoundingClientRect()),
            });
          }
        }

        // 6d. Overly Tight Display Word-Crushing Check (v2.0.0): display headings >= 36px tighter than -0.032em without compensating word-spacing
        let crushedDisplayReported = 0;
        const displayHeadingEls = Array.from(document.querySelectorAll("h1, h2")).filter(
          (h) => isVisible(h) && !h.closest("code, pre, svg"),
        );
        for (const h of displayHeadingEls) {
          if (crushedDisplayReported >= 2) break;
          const s = window.getComputedStyle(h);
          const fs = parseFloat(s.fontSize || "16");
          if (Number.isNaN(fs) || fs < 36) continue;
          if (!s.letterSpacing || s.letterSpacing === "normal") continue;
          const lsPx = parseFloat(s.letterSpacing);
          if (Number.isNaN(lsPx)) continue;
          const wsPx =
            !s.wordSpacing || s.wordSpacing === "normal" ? 0 : parseFloat(s.wordSpacing) || 0;
          if (lsPx < -0.032 * fs && wsPx < 0.015 * fs) {
            crushedDisplayReported += 1;
            const emVal = (lsPx / fs).toFixed(3);
            issues.push({
              id: nextId("type"),
              severity: "warning",
              category: "typography",
              selector: buildSelector(h),
              message: `Crushed display word-spacing: ${buildSelector(h)} (${Math.round(fs)}px) uses overly tight tracking (${emVal}em < -0.032em) without compensating word-spacing`,
              details: `Negative tracking tighter than -0.032em crushes adjacent words together on large display headings.`,
              suggestedFix: `Relax letter-spacing to -0.02em..-0.025em and add word-spacing: 0.02em on ${buildSelector(h)}.`,
              rect: toRect(h.getBoundingClientRect()),
            });
          }
        }

        // 7. Layout Geometry & Alignment
        let unevenRowsReported = 0;
        for (const container of allElements) {
          if (unevenRowsReported >= 3) break;
          const style = window.getComputedStyle(container);
          if (!/(flex|grid)/i.test(style.display)) continue;

          const children = Array.from(container.children).filter((child) => {
            if (!isVisible(child)) return false;
            const r = child.getBoundingClientRect();
            const cStyle = window.getComputedStyle(child);
            const hasCardVisual =
              child.tagName.toLowerCase() === "article" ||
              child.classList.contains("card") ||
              (parseFloat(cStyle.borderTopWidth) > 0 && parseFloat(cStyle.borderBottomWidth) > 0) ||
              (cStyle.backgroundColor !== "rgba(0, 0, 0, 0)" &&
                cStyle.backgroundColor !== "transparent");
            return hasCardVisual && r.width >= 140 && r.height >= 60;
          });

          if (children.length < 2) continue;

          const rows: Element[][] = [];
          for (const child of children) {
            const top = child.getBoundingClientRect().top;
            const existingRow = rows.find(
              (row) => Math.abs(row[0].getBoundingClientRect().top - top) <= 10,
            );
            if (existingRow) {
              existingRow.push(child);
            } else {
              rows.push([child]);
            }
          }

          for (const row of rows) {
            if (row.length < 2) continue;
            const heights = row.map((el) => Math.round(el.getBoundingClientRect().height));
            const minH = Math.min(...heights);
            const maxH = Math.max(...heights);
            const delta = maxH - minH;
            if (delta > 20) {
              unevenRowsReported += 1;
              issues.push({
                id: nextId("align"),
                severity: "warning",
                category: "alignment",
                selector: buildSelector(container),
                message: `Uneven sibling card heights in row (${minH}px vs ${maxH}px, delta ${delta}px)`,
                details: `Sibling cards in the same horizontal row differ by ${delta}px (> 20px threshold).`,
                suggestedFix: `Apply align-items: stretch; (or display: grid; grid-auto-rows: 1fr;) on ${buildSelector(container)}.`,
                rect: toRect(container.getBoundingClientRect()),
              });
              break;
            }
          }
        }

        const containerCandidates = Array.from(
          document.querySelectorAll(
            "header, main > section, body > section, footer, .container, [data-container]",
          ),
        ).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          return r.width >= 320 && r.height >= 40;
        });

        const stackedContainers = containerCandidates.filter((el) => {
          const r = el.getBoundingClientRect();
          const isFullBleed = r.left <= 2 && r.width >= viewportW - 4;
          if (!isFullBleed) return true;
          return !containerCandidates.some((other) => other !== el && el.contains(other));
        });

        const contentLeftEdge = (el: Element): number => {
          const r = el.getBoundingClientRect();
          const s = window.getComputedStyle(el);
          const padLeft = parseFloat(s.paddingLeft) || 0;
          const isFullBleed = r.left <= 2 && r.width >= viewportW - 4;
          return Math.round(isFullBleed ? r.left + padLeft : r.left);
        };

        const leftEdges = stackedContainers
          .map((el) => ({ el, left: contentLeftEdge(el), top: el.getBoundingClientRect().top }))
          .filter((item) => item.left > 0 && item.left < viewportW * 0.45)
          .sort((a, b) => a.top - b.top);

        if (leftEdges.length >= 2) {
          const counts = new Map<number, number>();
          for (const item of leftEdges) {
            counts.set(item.left, (counts.get(item.left) ?? 0) + 1);
          }
          const anchorLeft = Array.from(counts.entries()).sort(
            (a, b) => b[1] - a[1] || a[0] - b[0],
          )[0][0];

          let alignReported = 0;
          for (const item of leftEdges) {
            if (alignReported >= 2) break;
            const diff = Math.abs(item.left - anchorLeft);
            if (diff >= 4 && diff <= 16) {
              alignReported += 1;
              issues.push({
                id: nextId("align"),
                severity: "warning",
                category: "alignment",
                selector: buildSelector(item.el),
                message: `Section left-edge micro-misalignment (${diff}px off ${anchorLeft}px grid rail)`,
                details: `${buildSelector(item.el)} starts at x=${item.left}px while primary container rail is x=${anchorLeft}px.`,
                suggestedFix: `Use the shared container max-width and horizontal padding so ${buildSelector(item.el)} aligns at x=${anchorLeft}px.`,
                rect: toRect(item.el.getBoundingClientRect()),
              });
            }
          }
        }

        // 8. Above-the-Fold Hierarchy (desktop >= 1024px)
        if (viewportW >= 1024) {
          const aboveFoldH1 = h1s.find((el) => {
            const r = el.getBoundingClientRect();
            return r.top >= -10 && r.top < viewportH && r.bottom > 0;
          });

          if (!aboveFoldH1) {
            issues.push({
              id: nextId("hierarchy"),
              severity: "error",
              category: "hierarchy",
              selector: h1s[0] ? buildSelector(h1s[0]) : "body",
              message: `No visible <h1> appears above the fold (${viewportW}x${viewportH})`,
              details: `Place the primary <h1> headline within the initial ${viewportH}px desktop viewport.`,
              suggestedFix: `Reduce top hero padding or move the primary <h1> above y=${viewportH}px.`,
              rect: h1s[0] ? toRect(h1s[0].getBoundingClientRect()) : undefined,
            });
          }

          const aboveFoldInteractive = interactiveEls.filter((el) => {
            const r = el.getBoundingClientRect();
            return r.top >= 0 && r.top < viewportH && r.bottom <= viewportH + 40;
          });

          if (aboveFoldInteractive.length === 0) {
            issues.push({
              id: nextId("hierarchy"),
              severity: "error",
              category: "hierarchy",
              selector: "body",
              message: `No primary interactive CTA appears above the fold (${viewportW}x${viewportH})`,
              details: `Provide a clear primary action button or link within the initial viewport.`,
              suggestedFix: `Place a primary CTA link or button directly under the hero copy within y < ${viewportH}px.`,
            });
          }

          const competingPrimaryCtas = aboveFoldInteractive.filter((el) => {
            if (
              el.closest('[role="tablist"]') !== null ||
              el.getAttribute("role") === "tab" ||
              el.getAttribute("role") === "switch"
            ) {
              return false;
            }
            const r = el.getBoundingClientRect();
            if (r.width < 72 || r.height < 30) return false;
            const style = window.getComputedStyle(el);
            const bg = parseColor(style.backgroundColor);
            if (!bg || bg.a < 0.7) return false;
            const parentBg = (el.parentElement ? getEffectiveBg(el.parentElement) : null) ?? pageBaseBg;
            const dist = Math.hypot(bg.r - parentBg.r, bg.g - parentBg.g, bg.b - parentBg.b);
            return dist >= 35;
          });

          if (competingPrimaryCtas.length > 3) {
            const firstRect = competingPrimaryCtas[0].getBoundingClientRect();
            issues.push({
              id: nextId("hierarchy"),
              severity: "warning",
              category: "hierarchy",
              selector: buildSelector(competingPrimaryCtas[0]),
              message: `CTA bloat: ${competingPrimaryCtas.length} competing primary buttons above the fold (max 3)`,
              details: `Keep 1 primary CTA and at most 1-2 secondary actions in the initial viewport.`,
              suggestedFix: `Demote secondary buttons to bordered ghost links (background: transparent) leaving 1 filled primary CTA.`,
              rect: toRect(firstRect),
            });
          }
        } else if (h1s.length === 0) {
          issues.push({
            id: nextId("a11y"),
            severity: "warning",
            category: "accessibility",
            selector: "body",
            message: `Page is missing a visible <h1> heading`,
            details: `Provide a single semantic <h1> to anchor page hierarchy.`,
            suggestedFix: `Add a single top-level <h1> element representing the page title.`,
          });
        }

        // 9. Style Compliance / Token Drift Mode
        const darkSections = allElements.filter(el => {
          if (!el.matches('section, [data-contrast-band="dark"]') || el.closest("header, footer") ||
              el.querySelector("h1") || el.parentElement?.closest('[data-contrast-band="dark"]')) return false;
          const r = el.getBoundingClientRect();
          const bg = getEffectiveBg(el);
          return r.width >= viewportW * 0.55 && r.height >= 100 && bg && relativeLuminance(bg) < 0.08;
        });
        const spotlight = darkSections.find(el => el.matches('[data-contrast-band="dark"]')) ??
          darkSections.find(el => hasLargeVisual(el, 120, 80));
        if (complianceSpec) {
          if (complianceSpec.isCommercialLightPreset) {
            const extra = darkSections.find(el => el !== spotlight && !spotlight?.contains(el));
            if (extra) issues.push({
              id: nextId("drift"),
              severity: "warning",
              category: "style-drift",
              selector: buildSelector(extra),
              message: "Dark section breaks light commercial polarity",
              details: "Reserve one dark section for a visual showcase.",
              suggestedFix: "Return to the light canvas outside the gallery or mark the intended gallery with data-contrast-band=dark.",
              rect: toRect(extra.getBoundingClientRect()),
            });
          }
          const allowedRgbs = complianceSpec.allowedColors
            .map((hex) => ({ hex, rgb: parseHex(hex) }))
            .filter(
              (item): item is { hex: string; rgb: { r: number; g: number; b: number } } =>
                item.rgb !== null,
            );

          const nearestAllowedColor = (c: { r: number; g: number; b: number }) => {
            let bestHex = allowedRgbs[0]?.hex ?? "#000000";
            let bestDist = Infinity;
            for (const item of allowedRgbs) {
              const d = Math.hypot(c.r - item.rgb.r, c.g - item.rgb.g, c.b - item.rgb.b);
              if (d < bestDist) {
                bestDist = d;
                bestHex = item.hex;
              }
            }
            return { hex: bestHex, dist: bestDist };
          };

          let colorDriftReported = 0;
          if (allowedRgbs.length > 0) {
            for (const el of allElements) {
              if (colorDriftReported >= 3) break;
              const style = window.getComputedStyle(el);
              const bg = parseColor(style.backgroundColor);
              if (!bg || bg.a < 0.35) continue;
              const r = el.getBoundingClientRect();
              if (r.width < 32 || r.height < 20) continue;

              const parentBg = el.parentElement
                ? getEffectiveBg(el.parentElement) ?? pageBaseBg
                : pageBaseBg;
              const flat = bg.a < 0.99 ? composite(bg, parentBg) : bg;
              const nearestFlat = nearestAllowedColor(flat);
              const nearestRaw = nearestAllowedColor(bg);
              const minDist = Math.min(nearestFlat.dist, nearestRaw.dist);

              if (complianceSpec.isCommercialLightPreset &&
                  (spotlight?.contains(el) || el.closest("[data-photo-hero]"))) {
                const [, sat] = rgbToHsl(flat.r, flat.g, flat.b);
                const lum = relativeLuminance(flat);
                if ((lum < 0.14 && sat < 28) || (lum > 0.72 && sat < 22)) continue;
              }

              if (minDist > 28) {
                colorDriftReported += 1;
                issues.push({
                  id: nextId("drift"),
                  severity: "warning",
                  category: "style-drift",
                  selector: buildSelector(el),
                  message: `Off-palette background ${toHex(flat)} drifts from ${complianceSpec.styleName}`,
                  details: `Computed fill ${toHex(flat)} exceeds palette tolerance (nearest token ${nearestFlat.hex}).`,
                  suggestedFix: `Replace background on ${buildSelector(el)} with ${nearestFlat.hex} (or the matching CSS variable).`,
                  rect: toRect(r),
                });
              }
            }
          }

          if (complianceSpec.allowedFonts.length > 0) {
            const approvedLower = complianceSpec.allowedFonts.map((f) => f.toLowerCase());
            const loadedLower = new Set(Array.from(loadedFontsSet).map((f) => f.toLowerCase()));

            const classifyFont = (fontName: string, fullStack = ""): "serif" | "sans" | "mono" => {
              const lower = fontName.toLowerCase();
              if (
                /mono|code|consolas|menlo|courier/.test(lower) ||
                /\bmonospace\b/i.test(fullStack)
              ) {
                return "mono";
              }
              if (
                /serif|garamond|playfair|newsreader|fraunces|lora|merriweather|baskerville|bodoni|caslon|editorial|georgia|times/.test(
                  lower,
                ) ||
                (/(^|,)\s*serif\s*(,|$)/i.test(fullStack) && !/sans-serif/i.test(fullStack))
              ) {
                return "serif";
              }
              return "sans";
            };

            const expectedDisplayCat = classifyFont(complianceSpec.allowedFonts[0] ?? "");
            const expectedBodyCat = classifyFont(
              complianceSpec.allowedFonts[1] ?? complianceSpec.allowedFonts[0] ?? "",
            );
            const expectedMonoCat = "mono";

            const systemHardDefaults = new Set([
              "arial",
              "times new roman",
              "times",
              "georgia",
              "tahoma",
              "verdana",
              "comic sans ms",
            ]);
            const overusedGenericFonts = new Set(["inter", "roboto", "open sans"]);
            const neutralPlatformFallbacks = new Set([
              "system-ui",
              "-apple-system",
              "blinkmacsystemfont",
              "segoe ui",
              "segoe ui variable display",
              "sans-serif",
              "serif",
              "monospace",
              "ui-monospace",
              "ui-sans-serif",
              "sfmono-regular",
              "consolas",
              "cascadia code",
              "menlo",
            ]);
            const knownExpressiveWebfonts = new Set([
              "instrument serif",
              "cormorant garamond",
              "playfair display",
              "newsreader",
              "fraunces",
              "editorial new",
              "libre baskerville",
              "dm serif display",
              "source serif 4",
              "plus jakarta sans",
              "bricolage grotesque",
              "space grotesk",
              "archivo",
              "ibm plex sans",
              "ibm plex mono",
              "jetbrains mono",
              "berkeley mono",
              "dm sans",
              "manrope",
              "satoshi",
              "geist",
              "geist mono",
              "syne",
              "outfit",
            ]);

            const fontCheckEls = Array.from(
              document.querySelectorAll("h1, h2, h3, p, button, a, code"),
            ).filter((el) => isVisible(el) && (el.textContent ?? "").trim().length > 0);

            const reportedBadFonts = new Set<string>();
            for (const el of fontCheckEls) {
              if (reportedBadFonts.size >= 2) break;
              const fullStack = window.getComputedStyle(el).fontFamily;
              const primary = fullStack.split(",")[0]?.replace(/["']/g, "").trim();
              if (!primary) continue;
              const lower = primary.toLowerCase();
              if (approvedLower.includes(lower) || reportedBadFonts.has(lower)) continue;

              const isHeading = /^h[1-3]$/i.test(el.tagName);
              const isMonoEl = el.tagName.toLowerCase() === "code";
              const expectedCat = isMonoEl
                ? expectedMonoCat
                : isHeading
                  ? expectedDisplayCat
                  : expectedBodyCat;
              const actualCat = classifyFont(primary, fullStack);

              // Allow neutral platform fallbacks on body/UI copy, but flag system defaults (Arial/Times/Georgia) or generic Inter/Roboto on expressive display headings
              if (neutralPlatformFallbacks.has(lower)) {
                if (!isHeading) continue;
                if (expectedDisplayCat === "sans") continue;
              }

              // Smart font-class tolerance: accept loaded or expressive webfonts that match the style's intended typographic category
              const isExpressiveOrLoaded =
                loadedLower.has(lower) || knownExpressiveWebfonts.has(lower);
              if (
                isExpressiveOrLoaded &&
                !systemHardDefaults.has(lower) &&
                !overusedGenericFonts.has(lower) &&
                actualCat === expectedCat
              ) {
                continue;
              }

              reportedBadFonts.add(lower);
              const fallbackTarget = isMonoEl
                ? complianceSpec.allowedFonts[2] ?? complianceSpec.allowedFonts[0]
                : isHeading
                  ? complianceSpec.allowedFonts[0]
                  : complianceSpec.allowedFonts[1] ?? complianceSpec.allowedFonts[0];

              const reasonNote = systemHardDefaults.has(lower)
                ? `System default "${primary}" undermines ${complianceSpec.styleName} typography`
                : overusedGenericFonts.has(lower)
                  ? `Overused generic font "${primary}" weakens ${complianceSpec.styleName} character`
                  : `Font "${primary}" (${actualCat}) breaks ${complianceSpec.styleName} ${expectedCat} typography`;

              issues.push({
                id: nextId("drift"),
                severity: "warning",
                category: "style-drift",
                selector: buildSelector(el),
                message: reasonNote,
                details: `Expected ${expectedCat} font (e.g. ${fallbackTarget}) for ${complianceSpec.styleName}.`,
                suggestedFix: `Set font-family: "${fallbackTarget}", ${expectedCat === "serif" ? "Georgia, serif" : "system-ui, sans-serif"}; on ${buildSelector(el)}.`,
                rect: toRect(el.getBoundingClientRect()),
              });
            }
          }

          let radiusDriftReported = 0;
          for (const el of allElements) {
            if (radiusDriftReported >= 2) break;
            const r = el.getBoundingClientRect();
            if (r.width < 80 || r.height < 42) continue;
            const style = window.getComputedStyle(el);
            const hasVisibleBox =
              (parseColor(style.backgroundColor)?.a ?? 0) > 0.1 ||
              parseFloat(style.borderTopWidth) > 0;
            if (!hasVisibleBox) continue;

            const radToken = style.borderRadius.split(" ")[0]?.trim() ?? "0px";
            if (radToken.includes("%")) continue;
            const radPx = parseFloat(radToken);
            if (Number.isNaN(radPx)) continue;

            const isPillControl =
              radPx >= 999 &&
              ((r.height <= 56 &&
                (/^(a|button)$/i.test(el.tagName) ||
                  el.getAttribute("role") === "tablist" ||
                  el.classList.contains("segmented-track") ||
                  el.classList.contains("trust-pill"))) ||
                (r.height <= 72 &&
                  el.querySelector("input") !== null && el.querySelector("button") !== null));
            if (radPx > complianceSpec.maxRadiusPx + 1 && !isPillControl) {
              radiusDriftReported += 1;
              issues.push({
                id: nextId("drift"),
                severity: "warning",
                category: "style-drift",
                selector: buildSelector(el),
                message: `Border-radius ${Math.round(radPx)}px exceeds ${complianceSpec.styleName} max (${complianceSpec.maxRadiusPx}px)`,
                details: `Over-rounded containers break the sharp geometric discipline of ${complianceSpec.styleName}.`,
                suggestedFix: `Set border-radius: ${complianceSpec.maxRadiusPx}px; on ${buildSelector(el)}.`,
                rect: toRect(r),
              });
            }
          }
        }

        // 10. Media & Accessibility (v0.4: strict decorative alt="" compliance, heading jumps, unlabeled icons)
        let brokenImages = 0;
        const imgs = Array.from(document.querySelectorAll("img"));
        for (const img of imgs) {
          const isDecorative =
            img.getAttribute("aria-hidden") === "true" ||
            img.getAttribute("role") === "presentation" ||
            img.getAttribute("role") === "none";

          if (img.complete && img.naturalWidth === 0) {
            brokenImages += 1;
            issues.push({
              id: nextId("media"),
              severity: "error",
              category: "media",
              selector: buildSelector(img),
              message: `Broken image (naturalWidth === 0)`,
              details: `src="${img.getAttribute("src") ?? ""}" failed to load.`,
              suggestedFix: `Fix the image path or replace "${img.getAttribute("src") ?? ""}" with a valid asset.`,
              rect: isVisible(img) ? toRect(img.getBoundingClientRect()) : undefined,
            });
          } else if (!isDecorative && !img.hasAttribute("alt")) {
            // Explicit alt="" is intentionally decorative per WCAG; only flag missing alt attribute
            issues.push({
              id: nextId("a11y"),
              severity: "warning",
              category: "accessibility",
              selector: buildSelector(img),
              message: `Image is missing alt attribute`,
              details: `Every <img> must declare alt="description" or explicit alt="" if purely decorative.`,
              suggestedFix: `Add alt="Descriptive summary" (or alt="" if decorative) to ${buildSelector(img)}.`,
              rect: isVisible(img) ? toRect(img.getBoundingClientRect()) : undefined,
            });
          }
        }

        const allHeadings = Array.from(
          document.querySelectorAll("h1, h2, h3, h4, h5, h6"),
        ).filter(isVisible);
        let prevHeadingLevel = 0;
        let headingJumpReported = 0;
        for (const h of allHeadings) {
          if (headingJumpReported >= 2) break;
          const level = Number(h.tagName.slice(1));
          if (prevHeadingLevel > 0 && level - prevHeadingLevel > 1) {
            headingJumpReported += 1;
            issues.push({
              id: nextId("a11y"),
              severity: "warning",
              category: "accessibility",
              selector: buildSelector(h),
              message: `Heading level skipped: <h${prevHeadingLevel}> to <h${level}>`,
              details: `Document outline jumps from h${prevHeadingLevel} directly to h${level} ("${(h.textContent ?? "").trim().slice(0, 40)}").`,
              suggestedFix: `Change ${buildSelector(h)} to <h${prevHeadingLevel + 1}> to preserve sequential heading hierarchy.`,
              rect: toRect(h.getBoundingClientRect()),
            });
          }
          prevHeadingLevel = level;
        }

        let unlabeledReported = 0;
        const labelCheckControls = Array.from(
          document.querySelectorAll('button, a[href], [role="button"]'),
        ).filter(isVisible);

        for (const ctrl of labelCheckControls) {
          if (unlabeledReported >= 5) break;
          const text = (ctrl.textContent ?? "").replace(/\s+/g, " ").trim();
          const ariaLabel = (ctrl.getAttribute("aria-label") ?? "").trim();
          const titleAttr = (ctrl.getAttribute("title") ?? "").trim();
          const labelledBy = (ctrl.getAttribute("aria-labelledby") ?? "")
            .split(/\s+/)
            .map((id) => (id ? document.getElementById(id)?.textContent?.trim() ?? "" : ""))
            .join(" ")
            .trim();
          const imgAlt = (ctrl.querySelector("img[alt]")?.getAttribute("alt") ?? "").trim();
          const svgTitle = (ctrl.querySelector("svg title")?.textContent ?? "").trim();
          const innerAriaLabel = (ctrl.querySelector("[aria-label]")?.getAttribute("aria-label") ?? "").trim();

          if (!text && !ariaLabel && !titleAttr && !labelledBy && !imgAlt && !svgTitle && !innerAriaLabel) {
            unlabeledReported += 1;
            issues.push({
              id: nextId("a11y"),
              severity: "error",
              category: "accessibility",
              selector: buildSelector(ctrl),
              message: `Unlabeled icon-only interactive control has no accessible name`,
              details: `${buildSelector(ctrl)} has no visible text, aria-label, title, or accessible inner label.`,
              suggestedFix: `Add aria-label="Descriptive action" to ${buildSelector(ctrl)}.`,
              rect: toRect(ctrl.getBoundingClientRect()),
            });
          }
        }

        // 10b. Strict Real Visual Media Check (v1.2.0): text-only coded boxes CANNOT satisfy media-richness on their own
        // Respect scroll-reveal wrappers (below-fold opacity:0 ancestors) while excluding display:none / visibility:hidden nodes
        const isLaidOutMedia = (el: Element): boolean => {
          const s = window.getComputedStyle(el);
          if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity || "1") < 0.05) {
            return false;
          }
          const r = el.getBoundingClientRect();
          if (r.width <= 1 || r.height <= 1) return false;
          let parent: Element | null = el.parentElement;
          while (parent && parent !== document.documentElement) {
            const ps = window.getComputedStyle(parent);
            if (ps.display === "none" || ps.visibility === "hidden") return false;
            if ((parent as HTMLElement).inert) return false;
            parent = parent.parentElement;
          }
          return true;
        };

        const hasLoadedHeroImg = Array.from(document.querySelectorAll("img")).some((img) => {
          if (!isLaidOutMedia(img) || !img.complete || img.naturalWidth < 120) return false;
          const r = img.getBoundingClientRect();
          return r.width >= 120 && r.height >= 80;
        });
        const hasActiveCanvas = Array.from(document.querySelectorAll("canvas")).some((c) => {
          if (!isLaidOutMedia(c)) return false;
          const r = c.getBoundingClientRect();
          return r.width >= 160 && r.height >= 120;
        });
        const hasHeroVideo = Array.from(document.querySelectorAll("video")).some((v) => {
          if (!isLaidOutMedia(v)) return false;
          const r = v.getBoundingClientRect();
          return r.width >= 160 && r.height >= 90;
        });
        const isTinyUnreadableSvg = (svg: SVGSVGElement): boolean => {
          const textNodes = Array.from(svg.querySelectorAll("text")).filter(
            (t) => isLaidOutMedia(t) && (t.textContent ?? "").trim().length > 0,
          );
          if (textNodes.length < 2) return false;
          const sr = svg.getBoundingClientRect();
          const vb = svg.viewBox?.baseVal;
          const scaleX = vb && vb.width > 0 ? sr.width / vb.width : 1;
          const scaleY = vb && vb.height > 0 ? sr.height / vb.height : scaleX;
          const scale = Math.min(scaleX, scaleY);
          let tinyCount = 0;
          for (const t of textNodes) {
            const rawFs = parseFloat(window.getComputedStyle(t).fontSize || "12") || 12;
            if (rawFs * scale < 9) tinyCount += 1;
          }
          return tinyCount >= 2;
        };
        const hasComplexSvg = Array.from(document.querySelectorAll("svg")).some((svg) => {
          if (!isLaidOutMedia(svg) || svg.closest("header, nav, footer")) return false;
          const r = svg.getBoundingClientRect();
          if (r.width < 180 || r.height < 120) return false;
          if (isTinyUnreadableSvg(svg)) return false;
          return svg.querySelectorAll("path, circle, rect, polygon, line, polyline, ellipse").length >= 4;
        });

        // HTML product stages still count for mobile hero framing when paired with real page media
        const htmlProductStages = Array.from(
          document.querySelectorAll('[data-hero-stage], [data-product-stage], main div, main section'),
        ).filter((el) => {
          if (!isVisible(el) || el.closest("header, nav, footer")) return false;
          if (primaryH1 && el.contains(primaryH1)) return false;
          const r = el.getBoundingClientRect();
          if (r.width < 260 || r.height < 160) return false;
          if (el.hasAttribute("data-hero-stage") || el.hasAttribute("data-product-stage")) {
            return true;
          }
          if (r.height > 920 || el.tagName.toLowerCase() === "article") return false;
          const s = window.getComputedStyle(el);
          const bg = parseColor(s.backgroundColor);
          const hasSurfaceContrast =
            (s.boxShadow !== "none" && s.boxShadow.trim().length > 0) ||
            (bg !== null &&
              bg.a >= 0.5 &&
              Math.hypot(bg.r - pageBaseBg.r, bg.g - pageBaseBg.g, bg.b - pageBaseBg.b) >= 12);
          if (!hasSurfaceContrast) return false;
          const interactiveControls = el.querySelectorAll(
            'button, [role="tab"], [role="switch"], input, select',
          ).length;
          const structuredLeaves = Array.from(el.querySelectorAll("div, span, p, td, th, li")).filter(
            (n) => hasDirectText(n),
          ).length;
          return interactiveControls >= 2 && structuredLeaves >= 4;
        });

        const hasInteractiveVisualArtifact = Array.from(
          document.querySelectorAll('[data-visual-artifact], [data-hero-stage], [data-product-stage]'),
        ).some((el) => {
          if (!isVisible(el) || el.closest("header, nav, footer")) return false;
          const r = el.getBoundingClientRect();
          if (r.width < 280 || r.height < 160) return false;
          const interactiveCount = el.querySelectorAll(
            'button, [role="tab"], [role="switch"], input[type="range"], input[type="number"], select',
          ).length;
          if (interactiveCount < 2) return false;
          const hasStructuredArtifact =
            el.hasAttribute("data-visual-artifact") ||
            el.querySelector("pre, code, table, svg, canvas") !== null;
          return hasStructuredArtifact;
        });

        const hasVisualCenterpiece =
          hasLoadedHeroImg ||
          hasActiveCanvas ||
          hasHeroVideo ||
          hasComplexSvg ||
          hasInteractiveVisualArtifact;

        if (!isCompactAppShell && !hasVisualCenterpiece) {
          issues.push({
            id: nextId("richness"),
            severity: "warning",
            category: "media-richness",
            selector: "main",
            message: `Zero visual media detected: page relies purely on coded text boxes with no imagery, video, active canvas, or interactive domain visual artifact`,
            details: `Static text-only [data-hero-stage] log containers cannot substitute for authentic domain visuals (<img> >=120x80, <video> >=160px, <canvas> >=160x120, rich non-icon <svg> >=180x120, or an interactive config-diff/calculator artifact).`,
            suggestedFix: `Add an authentic domain visual: a live interactive Old-Way vs New-Way config diff or economic calculator, art-directed photography, a looping product video, or a subtle <LivingAtmosphereCanvas /> — never a generic floating 3D glass cube or monolith.`,
          });
        }

        // v1.0.1: Unreadable Miniature Inline SVG Diagrams (< 9px effective rendered <text>)
        let tinySvgReported = 0;
        const diagramSvgs = Array.from(document.querySelectorAll("svg")).filter((svg) => {
          if (!isVisible(svg) || svg.closest("header, nav, footer")) return false;
          if (svg.getAttribute("aria-hidden") === "true") return false;
          const r = svg.getBoundingClientRect();
          return r.width >= 140 && r.height >= 80;
        });
        for (const svg of diagramSvgs) {
          if (tinySvgReported >= 2) break;
          const textNodes = Array.from(svg.querySelectorAll("text")).filter(
            (t) => isVisible(t) && (t.textContent ?? "").trim().length > 0,
          );
          if (textNodes.length < 3) continue;

          const sr = svg.getBoundingClientRect();
          const vb = svg.viewBox?.baseVal;
          const scaleX = vb && vb.width > 0 ? sr.width / vb.width : 1;
          const scaleY = vb && vb.height > 0 ? sr.height / vb.height : scaleX;
          const scale = Math.min(scaleX, scaleY);

          let tinyCount = 0;
          let minEffectivePx = Infinity;
          for (const t of textNodes) {
            const rawFs = parseFloat(window.getComputedStyle(t).fontSize || "12") || 12;
            const effectivePx = rawFs * scale;
            if (effectivePx < minEffectivePx) minEffectivePx = effectivePx;
            if (effectivePx < 9) tinyCount += 1;
          }

          if (tinyCount >= 2) {
            tinySvgReported += 1;
            issues.push({
              id: nextId("svgtext"),
              severity: "warning",
              category: viewportW <= 480 ? "mobile-craft" : "typography",
              selector: buildSelector(svg),
              message: `Unreadable miniature SVG diagram: ${tinyCount} labels in ${buildSelector(svg)} render below 9px (${minEffectivePx.toFixed(1)}px effective)`,
              details: `Cramped hand-coded inline SVG flowcharts shrink into unreadable microscopic dust.`,
              suggestedFix: `Replace the inline SVG diagram in ${buildSelector(svg)} with real, responsive HTML/CSS product UI (>= 12px font-size) inside a full-width [data-hero-stage] container.`,
              rect: toRect(sr),
            });
          }
        }

        // Section Polarity / Visual Rhythm Check on tall pages (> 1600px)
        const rhythmBands = Array.from(
          document.querySelectorAll("main > section, body > section, main > div"),
        ).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          return r.height >= 140 && r.width >= viewportW * 0.6;
        });
        const distinctBandColors: Array<{ r: number; g: number; b: number }> = [];
        for (const band of rhythmBands) {
          const eff = getEffectiveBg(band) ?? pageBaseBg;
          const already = distinctBandColors.some(
            (c) => Math.hypot(c.r - eff.r, c.g - eff.g, c.b - eff.b) <= 12,
          );
          if (!already) distinctBandColors.push({ r: eff.r, g: eff.g, b: eff.b });
        }
        const distinctSectionBackgrounds = Math.max(1, distinctBandColors.length);
        const docScrollHeight = document.documentElement.scrollHeight;

        if (!isCompactAppShell && docScrollHeight > 1600 && rhythmBands.length >= 3 && distinctSectionBackgrounds <= 1) {
          issues.push({
            id: nextId("rhythm"),
            severity: "warning",
            category: "visual-rhythm",
            selector: "main",
            message: `Flat visual rhythm: all ${rhythmBands.length} sections share identical background ${toHex(pageBaseBg)} across ${docScrollHeight}px`,
            details: `Tall landing pages without a contrasting dark/light polarity or tonal band feel monotonous.`,
            suggestedFix: `Add at least one full-bleed contrasting showcase band (var(--contrast-bg) or var(--surface-alt)) to create a focal climax.`,
          });
        }

        // 10b1. Full-Page Section Rhythm & Cookie-Cutter Card Grid Guard (v1.1.0 layout-balance)
        const docSections = Array.from(document.querySelectorAll("section")).filter((sec) => {
          if (!isVisible(sec) || sec.closest("header, nav, footer")) return false;
          const r = sec.getBoundingClientRect();
          return r.height >= 100 && r.width >= viewportW * 0.5;
        });

        const isThreeColBoxedCardSection = (sec: Element): boolean => {
          const secBg = getEffectiveBg(sec) ?? pageBaseBg;
          const gridCandidates = [sec, ...Array.from(sec.querySelectorAll("div, ul"))].filter(
            (el) => {
              if (!isVisible(el) || el.closest("header, nav, footer, table")) return false;
              const s = window.getComputedStyle(el);
              return /(flex|grid)/i.test(s.display);
            },
          );

          for (const grid of gridCandidates) {
            const kids = Array.from(grid.children).filter((child) => {
              if (!isVisible(child)) return false;
              const cr = child.getBoundingClientRect();
              if (cr.width < 150 || cr.height < 68) return false;
              const cs = window.getComputedStyle(child);
              const bc = parseColor(cs.borderTopColor);
              const hasFullBorder =
                parseFloat(cs.borderTopWidth) >= 0.8 &&
                parseFloat(cs.borderRightWidth) >= 0.8 &&
                parseFloat(cs.borderBottomWidth) >= 0.8 &&
                parseFloat(cs.borderLeftWidth) >= 0.8 &&
                cs.borderTopStyle !== "none" &&
                bc !== null &&
                bc.a >= 0.06;
              const bg = parseColor(cs.backgroundColor);
              const hasElevatedSurface =
                (cs.boxShadow !== "none" && cs.boxShadow.trim().length > 0) ||
                (bg !== null &&
                  bg.a >= 0.35 &&
                  Math.hypot(bg.r - secBg.r, bg.g - secBg.g, bg.b - secBg.b) >= 8);
              return hasFullBorder || hasElevatedSurface;
            });

            if (kids.length < 3) continue;
            const rows: Element[][] = [];
            for (const k of kids) {
              const top = k.getBoundingClientRect().top;
              const row = rows.find((r) => Math.abs(r[0].getBoundingClientRect().top - top) <= 16);
              if (row) row.push(k);
              else rows.push([k]);
            }

            const hasThreeColRow = rows.some((row) => {
              if (row.length !== 3) return false;
              const widths = row.map((el) => el.getBoundingClientRect().width);
              return Math.max(...widths) - Math.min(...widths) <= 44;
            });
            if (hasThreeColRow) return true;
          }
          return false;
        };

        let runStartEl: Element | null = null;
        let currentRun = 0;
        let maxRun = 0;
        let maxRunStartEl: Element | null = null;
        for (const sec of docSections) {
          if (isThreeColBoxedCardSection(sec)) {
            if (currentRun === 0) runStartEl = sec;
            currentRun += 1;
            if (currentRun > maxRun) {
              maxRun = currentRun;
              maxRunStartEl = runStartEl;
            }
          } else {
            currentRun = 0;
            runStartEl = null;
          }
        }

        if (!isCompactAppShell && maxRun >= 3 && maxRunStartEl) {
          issues.push({
            id: nextId("balance"),
            severity: "warning",
            category: "layout-balance",
            selector: buildSelector(maxRunStartEl),
            message: `Cookie-cutter lower-page rhythm: ${maxRun} consecutive <section> blocks repeat an identical 3-column boxed card grid`,
            details: `Stacking three or more consecutive 3-column card grids flattens pacing across lower sections.`,
            suggestedFix: `Alternate lower-page section rhythms (e.g. full-width product stage -> borderless asymmetric editorial spread -> structured hairline ledger or pricing rail).`,
            rect: toRect(maxRunStartEl.getBoundingClientRect()),
          });
        }

        // 10b1b. Predictable 6-Section AI SaaS Skeleton Advisory (v2.0.0 layout-balance)
        // Only flags when a single page combines ALL FOUR textbook template tropes simultaneously:
        // logo strip + 4-card bento/2x2 grid + 3-column pricing containing "Most popular" + FAQ accordion
        if (!isCompactAppShell && viewportW >= 1024) {
          let hasLogoStrip = false;
          let hasFourCardBento = false;
          let hasMostPopularThreeColPricing = false;
          let hasFaqAccordion = false;
          let skeletonAnchorEl: Element | null = null;

          const sectionsAndBands = Array.from(
            document.querySelectorAll("section, main > div, body > div"),
          ).filter((el) => isVisible(el) && !el.closest("header, nav, footer"));

          for (const band of sectionsAndBands) {
            const br = band.getBoundingClientRect();
            const bandText = ((band as HTMLElement).innerText || band.textContent || "")
              .replace(/\s+/g, " ")
              .trim();

            if (!hasLogoStrip && br.height <= 220 && br.width >= 480) {
              const hasTrustCue =
                /\b(trusted by|used by|backed by|powering teams|loved by teams|teams running)\b/i.test(
                  bandText,
                );
              const logoMarks = band.querySelectorAll("svg, img, li, span").length;
              if (hasTrustCue && logoMarks >= 3) {
                hasLogoStrip = true;
                if (!skeletonAnchorEl) skeletonAnchorEl = band;
              }
            }

            if (!hasFaqAccordion) {
              const detailsCount = band.querySelectorAll("details").length;
              const expandedBtns = band.querySelectorAll("button[aria-expanded]").length;
              const hasFaqHeading = Array.from(band.querySelectorAll("h2, h3")).some((h) =>
                /\b(faq|frequently asked|common questions)\b/i.test(h.textContent ?? ""),
              );
              if (detailsCount >= 3 || (hasFaqHeading && (expandedBtns >= 3 || detailsCount >= 2))) {
                hasFaqAccordion = true;
              }
            }

            if (!hasMostPopularThreeColPricing && /\bmost\s+popular\b/i.test(bandText)) {
              const pricingContainers = [band, ...Array.from(band.querySelectorAll("div, ul"))].filter(
                (el) => {
                  if (!isVisible(el)) return false;
                  const s = window.getComputedStyle(el);
                  return /(flex|grid)/i.test(s.display);
                },
              );
              for (const pc of pricingContainers) {
                const kids = Array.from(pc.children).filter((k) => {
                  if (!isVisible(k)) return false;
                  const kr = k.getBoundingClientRect();
                  return kr.width >= 160 && kr.height >= 120;
                });
                if (kids.length === 3) {
                  const tops = kids.map((k) => k.getBoundingClientRect().top);
                  if (Math.max(...tops) - Math.min(...tops) <= 24) {
                    const hasPriceText = kids.some((k) =>
                      /(\$\d+|€\d+|\/mo\b|\/month\b|\bfree\b|\benterprise\b)/i.test(
                        (k as HTMLElement).innerText || k.textContent || "",
                      ),
                    );
                    if (hasPriceText) {
                      hasMostPopularThreeColPricing = true;
                      break;
                    }
                  }
                }
              }
            }
          }

          let hasPhotoAndGallery = false;
          if (hasLogoStrip && hasMostPopularThreeColPricing && hasFaqAccordion) {
            const hero = document.querySelector("h1")?.closest("section, [data-photo-hero], .hero");
            hasPhotoAndGallery = !!hero && !!spotlight &&
              (hasLargeVisual(hero, Math.min(320, viewportW * 0.7), 180) ||
                getComputedStyle(hero).backgroundImage.includes("url(")) && hasLargeVisual(spotlight, 120, 80);

            const bentoContainers = Array.from(document.querySelectorAll("main div, section div, section, ul")).filter(
              (el) => {
                if (!isVisible(el) || el.closest("header, nav, footer, table")) return false;
                const s = window.getComputedStyle(el);
                return /(flex|grid)/i.test(s.display);
              },
            );
            for (const bc of bentoContainers) {
              const kids = Array.from(bc.children).filter((k) => {
                if (!isVisible(k)) return false;
                const kr = k.getBoundingClientRect();
                if (kr.width < 180 || kr.height < 90) return false;
                const cs = window.getComputedStyle(k);
                const hasCardFrame =
                  k.tagName.toLowerCase() === "article" ||
                  parseFloat(cs.borderTopWidth) >= 0.8 ||
                  (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent");
                return hasCardFrame;
              });
              if (kids.length === 4) {
                const tops = kids.map((k) => Math.round(k.getBoundingClientRect().top / 20));
                const distinctRows = new Set(tops).size;
                if (distinctRows >= 2) {
                  if (kids.filter(k => hasLargeVisual(k, 100, 60)).length >= 2) continue;
                  hasFourCardBento = true;
                  break;
                }
              }
            }
          }

          if (
            !hasPhotoAndGallery &&
            hasLogoStrip &&
            hasFourCardBento &&
            hasMostPopularThreeColPricing &&
            hasFaqAccordion
          ) {
            issues.push({
              id: nextId("balance"),
              severity: "warning",
              category: "layout-balance",
              selector: skeletonAnchorEl ? buildSelector(skeletonAnchorEl) : "main",
              message: `Predictable 6-section AI SaaS skeleton detected (logo strip + 4-card bento + 3-col "Most popular" pricing + FAQ accordion)`,
              details: `Combining every textbook SaaS template section in sequence makes the page feel unmistakably AI-generated.`,
              suggestedFix: `Call get_creative_brief and adopt a distinct narrativeArc (editorial-manifesto, interactive-proof-first, split-sticky-narrative, or swiss-catalog-index) omitting logo bars, 2x2 bentos, and boilerplate FAQ stacks.`,
              rect: skeletonAnchorEl ? toRect(skeletonAnchorEl.getBoundingClientRect()) : undefined,
            });
          }
        }

        if (horizontalOverflowPx <= 1) {
          for (const sec of docSections) {
            const sr = sec.getBoundingClientRect();
            if (sr.top + window.scrollY < viewportH) continue;
            const ss = window.getComputedStyle(sec);
            if (ss.overflowX !== "visible") continue;
            if (sec.scrollWidth > Math.max(sec.clientWidth, viewportW) + 8) {
              issues.push({
                id: nextId("balance"),
                severity: "warning",
                category: "layout-balance",
                selector: buildSelector(sec),
                message: `Lower-page section leaks horizontally (${sec.scrollWidth}px > ${Math.round(sr.width)}px)`,
                details: `A below-the-fold section overflows its container width and may clip when overflow-x is hidden on body.`,
                suggestedFix: `Constrain child widths inside ${buildSelector(sec)} with max-width: 100% or add an explicit overflow-x: auto scroll wrapper for wide tables.`,
                rect: toRect(sr),
              });
              break;
            }
          }
        }

        // 10b2. Duplicate Hero/Section Image Reuse (v0.7) + Hotspot & Photo Overlay Clutter (v0.6/v0.7)
        const largeNonDecorImgs = Array.from(document.querySelectorAll("img")).filter((img) => {
          if (!isVisible(img)) return false;
          if (
            img.getAttribute("aria-hidden") === "true" ||
            img.getAttribute("role") === "presentation" ||
            img.getAttribute("role") === "none"
          ) {
            return false;
          }
          if (!img.complete || img.naturalWidth === 0) return false;
          const r = img.getBoundingClientRect();
          return r.width >= 240 && r.height >= 160;
        });

        const imgBySrc = new Map<string, Array<{ el: HTMLImageElement; section: Element; rect: DOMRect }>>();
        for (const img of largeNonDecorImgs) {
          const rawSrc = (img.currentSrc || img.getAttribute("src") || "").trim();
          if (!rawSrc) continue;
          const normalizedSrc = rawSrc.startsWith("data:") ? rawSrc : rawSrc.split("#")[0];
          const section =
            img.closest('section, article, main > div, [role="region"], header, footer') ??
            img.parentElement ??
            document.body;
          const list = imgBySrc.get(normalizedSrc) ?? [];
          list.push({ el: img, section, rect: img.getBoundingClientRect() });
          imgBySrc.set(normalizedSrc, list);
        }

        const uniqueLargeImages = imgBySrc.size;
        let duplicateImageCount = 0;
        let reuseReported = 0;

        for (const [, occurrences] of imgBySrc.entries()) {
          if (occurrences.length < 2) continue;
          const distinctSections = new Set(occurrences.map((o) => o.section));
          const verticalSpan =
            Math.max(...occurrences.map((o) => o.rect.top + window.scrollY)) -
            Math.min(...occurrences.map((o) => o.rect.top + window.scrollY));
          if (distinctSections.size >= 2 || verticalSpan >= 180) {
            duplicateImageCount += occurrences.length - 1;
            if (reuseReported < 2) {
              reuseReported += 1;
              const second = occurrences[1];
              issues.push({
                id: nextId("reuse"),
                severity: "error",
                category: "media-reuse",
                selector: buildSelector(second.el),
                message: `Duplicate section photograph: identical image reused across ${distinctSections.size} sections (${occurrences.length} instances)`,
                details: `Repeating the hero or showcase photo in lower sections exposes templated assembly.`,
                suggestedFix: `Replace the repeated image on ${buildSelector(second.el)} with a distinct detail shot, cutaway, or dedicated visual asset.`,
                rect: toRect(second.rect),
              });
            }
          }
        }

        const mediaEls = Array.from(document.querySelectorAll("img, video, canvas")).filter((el) => {
          if (!isVisible(el)) return false;
          if (
            el.getAttribute("aria-hidden") === "true" ||
            el.getAttribute("role") === "presentation"
          ) {
            return false;
          }
          const r = el.getBoundingClientRect();
          return r.width >= 200 && r.height >= 140;
        });

        // Compute hero media coverage percentage of initial viewport for Red-Team Gate
        let heroMediaCoveragePct = 0;
        const heroVisualCandidates = [
          ...mediaEls,
          ...htmlProductStages,
          ...Array.from(document.querySelectorAll("svg")).filter((svg) => {
            if (!isVisible(svg) || svg.closest("header, nav, footer")) return false;
            const r = svg.getBoundingClientRect();
            const primitives = svg.querySelectorAll("path, circle, rect, line, polygon, polyline").length;
            return r.width >= 200 && r.height >= 140 && primitives >= 4;
          }),
        ];
        for (const vis of heroVisualCandidates) {
          const vr = vis.getBoundingClientRect();
          const ix = Math.max(0, Math.min(vr.right, viewportW) - Math.max(vr.left, 0));
          const iy = Math.max(0, Math.min(vr.bottom, viewportH) - Math.max(vr.top, 0));
          const pct = Math.min(100, Math.round(((ix * iy) / Math.max(1, viewportW * viewportH)) * 100));
          if (pct > heroMediaCoveragePct) heroMediaCoveragePct = pct;
        }

        let overlayClutterReported = 0;
        const overlayBtns = Array.from(document.querySelectorAll('button, [role="button"]')).filter(
          (el) => isVisible(el) && el.closest("header, nav") === null,
        );
        const overlayTextCandidates = Array.from(
          document.querySelectorAll("span, p, div, h1, h2, h3, h4, figcaption, a, button"),
        ).filter((el) => isVisible(el) && hasDirectText(el) && el.closest("header, nav") === null);

        for (const media of mediaEls) {
          if (overlayClutterReported >= 3) break;
          const mr = media.getBoundingClientRect();
          const mediaArea = mr.width * mr.height;
          if (mediaArea <= 0) continue;

          const overlappingBtns = overlayBtns.filter((btn) => {
            if (btn.contains(media) || media.contains(btn)) return false;
            const br = btn.getBoundingClientRect();
            const cx = br.left + br.width / 2;
            const cy = br.top + br.height / 2;
            return cx >= mr.left && cx <= mr.right && cy >= mr.top && cy <= mr.bottom;
          });

          const symbolOnlyPins = overlappingBtns.filter((btn) => {
            const t = (btn.textContent ?? "").replace(/\s+/g, "").trim();
            return t.length === 0 || /^[+•·i×x?]$/i.test(t);
          });

          const isPhotoHeroBackdrop =
            media.closest("[data-photo-hero]") !== null ||
            (mr.width >= viewportW * 0.65 &&
              mr.height >= 320 &&
              (!!media.parentElement?.querySelector("h1") || !!media.closest("section")?.querySelector("h1")));

          if (symbolOnlyPins.length >= 2) {
            overlayClutterReported += 1;
            issues.push({
              id: nextId("overlay"),
              severity: "warning",
              category: "overlay-clutter",
              selector: buildSelector(media),
              message: `Hotspot clutter: ${symbolOnlyPins.length} unlabeled symbol pins overlaid on ${buildSelector(media)} (max 1 labeled pill)`,
              details: `Scattering multiple unlabeled '+' pins obscures photography, especially on mobile.`,
              suggestedFix: `Remove unnecessary hotspots or keep at most 1 crisp labeled pill directly over a focal subject (expand touch hit-area invisibly via ::after { inset: -8px }).`,
              rect: toRect(mr),
            });
          } else if (overlappingBtns.length > 0 && !isPhotoHeroBackdrop) {
            const totalOverlayArea = overlappingBtns.reduce((acc, btn) => {
              const br = btn.getBoundingClientRect();
              return acc + br.width * br.height;
            }, 0);
            const pct = Math.round((totalOverlayArea / mediaArea) * 100);
            if (pct > 6) {
              overlayClutterReported += 1;
              issues.push({
                id: nextId("overlay"),
                severity: "warning",
                category: "overlay-clutter",
                selector: buildSelector(media),
                message: `Oversized photo overlay buttons obstruct ${pct}% of ${buildSelector(media)} (max 6%)`,
                details: `Large overlaid buttons compete with and obscure the focal photograph.`,
                suggestedFix: `Move controls outside the media frame or keep at most 1 compact labeled pill.`,
                rect: toRect(mr),
              });
            }
          }

          // Photo Text-Overlay Overload (v0.7): >= 3 separate text/badge blocks stacked over a photo
          const rawOverlaidTexts = overlayTextCandidates.filter((el) => {
            if (el === media || el.contains(media) || media.contains(el)) return false;
            const er = el.getBoundingClientRect();
            const cx = er.left + er.width / 2;
            const cy = er.top + er.height / 2;
            return cx >= mr.left && cx <= mr.right && cy >= mr.top && cy <= mr.bottom;
          });
          const leafOverlaidTexts = rawOverlaidTexts.filter(
            (el) => !rawOverlaidTexts.some((other) => other !== el && el.contains(other)),
          );
          const isFullBleedHeroMedia =
            isPhotoHeroBackdrop || (mr.width >= viewportW * 0.85 && mr.height >= viewportH * 0.55);
          const smallOverlayChips = leafOverlaidTexts.filter((el) => {
            const er = el.getBoundingClientRect();
            const tag = el.tagName.toLowerCase();
            return !["h1", "h2", "p", "button", "a"].includes(tag) && er.height <= 44 && er.width <= 280;
          });

          if (
            (!isFullBleedHeroMedia && leafOverlaidTexts.length >= 3) ||
            (isFullBleedHeroMedia && (smallOverlayChips.length >= 3 || leafOverlaidTexts.length >= (isPhotoHeroBackdrop ? 7 : 5)))
          ) {
            overlayClutterReported += 1;
            issues.push({
              id: nextId("overlay"),
              severity: "warning",
              category: "overlay-clutter",
              selector: buildSelector(media),
              message: `Photo text-overlay overload: ${leafOverlaidTexts.length} overlaid text/badge blocks stacked on ${buildSelector(media)}`,
              details: `Piling multiple captions, pills, or labels over a photograph suffocates the subject.`,
              suggestedFix: `Move secondary captions and badges below or beside ${buildSelector(media)} and leave the photograph clean.`,
              rect: toRect(mr),
            });
          }

          // Instructional meta-clutter overlaid on or inside media wrapper
          const mediaParent = media.parentElement;
          if (mediaParent) {
            const helperCandidates = Array.from(mediaParent.querySelectorAll("span, p, div")).filter(
              (el) => isVisible(el) && hasDirectText(el),
            );
            for (const helper of helperCandidates) {
              const txt = (helper.textContent ?? "").trim();
              const match = txt.match(/\b(tap any|click any marker|click to explore|click pins)\b/i);
              if (match) {
                issues.push({
                  id: nextId("overlay"),
                  severity: "warning",
                  category: "overlay-clutter",
                  selector: buildSelector(helper),
                  message: `Instructional meta-clutter overlaid on media ("${match[0]}")`,
                  details: `Helper pills explaining how to click markers clutter editorial photography.`,
                  suggestedFix: `Remove "${txt.slice(0, 42)}" and remove unnecessary photo overlays.`,
                  rect: toRect(helper.getBoundingClientRect()),
                });
                break;
              }
            }
          }
        }

        // 10b3. Brand Trust & Header Logo Craft (v0.6)
        let brandIssueReported = 0;
        const trustCandidates = Array.from(
          document.querySelectorAll("a, div, p, section, aside"),
        ).filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          if (r.width > 540 || r.height > 150) return false;
          const txt = (el.textContent ?? "").replace(/\s+/g, " ").trim();
          return (
            txt.length >= 8 &&
            txt.length <= 160 &&
            /\b(google|trustpilot)\b/i.test(txt) &&
            /(\breviews?\b|\brating\b|★|\b[45]\.\d\b)/i.test(txt)
          );
        });

        const specificTrustBlocks = trustCandidates.filter(
          (el) => !trustCandidates.some((other) => other !== el && el.contains(other)),
        );

        for (const block of specificTrustBlocks.slice(0, 2)) {
          if (brandIssueReported >= 2) break;
          const txt = (block.textContent ?? "").replace(/\s+/g, " ").trim();
          const hasBrandVisual = block.querySelector("svg, img") !== null;
          if (!hasBrandVisual) {
            brandIssueReported += 1;
            issues.push({
              id: nextId("brand"),
              severity: "warning",
              category: "brand-craft",
              selector: buildSelector(block),
              message: `Unbranded third-party rating block ("${txt.slice(0, 36)}") lacks an authentic brand SVG mark`,
              details: `Plain-text platform claims look synthetic compared to authentic inline brand marks.`,
              suggestedFix: `Add the authentic inline SVG brand mark (e.g. 4-color Google G SVG + #FBBC05 gold stars) without trapping it in a stiff bordered box.`,
              rect: toRect(block.getBoundingClientRect()),
            });
            continue;
          }

          if (/\bgoogle\b/i.test(txt) && txt.includes("★")) {
            const starHolder =
              Array.from(block.querySelectorAll("span, div")).find(
                (n) => hasDirectText(n) && (n.textContent ?? "").includes("★"),
              ) ?? block;
            const starRgb = parseColor(window.getComputedStyle(starHolder).color);
            if (starRgb) {
              const [h, s] = rgbToHsl(starRgb.r, starRgb.g, starRgb.b);
              const isWarmGold = h >= 28 && h <= 60 && s >= 45;
              if (!isWarmGold) {
                brandIssueReported += 1;
                issues.push({
                  id: nextId("brand"),
                  severity: "warning",
                  category: "brand-craft",
                  selector: buildSelector(starHolder),
                  message: `Google rating stars use off-brand monochrome color (${toHex(starRgb)}) instead of authentic gold (#FBBC05)`,
                  details: `Mismatched green/gray stars break visual trust on Google Reviews proof.`,
                  suggestedFix: `Set star color to #FBBC05 and pair with the authentic 4-color Google G inline SVG.`,
                  rect: toRect(starHolder.getBoundingClientRect()),
                });
              }
            }
          }
        }

        // Boxed app-icon header logo detector
        const headerBrandLink = Array.from(document.querySelectorAll("header a")).find(isVisible);
        if (headerBrandLink) {
          const boxedMark = Array.from(headerBrandLink.querySelectorAll("span, div")).find((box) => {
            if (!isVisible(box) || box.querySelector("svg") === null) return false;
            const br = box.getBoundingClientRect();
            if (br.width < 22 || br.width > 48 || br.height < 22 || br.height > 48) return false;
            if (Math.abs(br.width - br.height) > 6) return false;
            const bs = window.getComputedStyle(box);
            const rad = parseFloat(bs.borderRadius) || 0;
            if (rad < 4 || rad >= 999) return false;
            const hasBorder = parseFloat(bs.borderTopWidth) > 0 && bs.borderTopStyle !== "none";
            const bg = parseColor(bs.backgroundColor);
            const hasFill = bg !== null && bg.a >= 0.4;
            return hasBorder || hasFill;
          });

          if (boxedMark) {
            issues.push({
              id: nextId("brand"),
              severity: "warning",
              category: "brand-craft",
              selector: buildSelector(boxedMark),
              message: `Generic boxed app-icon header logo detected in ${buildSelector(headerBrandLink)}`,
              details: `Trapping a small generic icon inside a rounded square makes a brand header look like a boilerplate template.`,
              suggestedFix: `Replace the boxed square icon in ${buildSelector(headerBrandLink)} with a clean standalone typographic wordmark or minimal unboxed custom SVG mark.`,
              rect: toRect(boxedMark.getBoundingClientRect()),
            });
          }
        }

        // v1.0.1: Shipping Metadata & Favicon Check (brand-craft)
        const docTitle = (document.title ?? "").trim();
        const isGenericTitle =
          docTitle.length === 0 ||
          /^(vite \+ react(?:\s*\+\s*ts)?|vite app|react app|create next app|next\.js app|document|untitled|sveltekit|astro)$/i.test(
            docTitle,
          );
        if (isGenericTitle) {
          issues.push({
            id: nextId("brand"),
            severity: "warning",
            category: "brand-craft",
            selector: "head > title",
            message: `Generic scaffolder <title> ("${docTitle || "(empty)"}")`,
            details: `Default starter titles expose unfinished boilerplate in browser tabs and search results.`,
            suggestedFix: `Set a specific product <title> in <head> (e.g. "Product — Clear Value Summary").`,
          });
        }

        const iconLinks = Array.from(
          document.querySelectorAll(
            'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]',
          ),
        );
        const scaffolderIcon = iconLinks.find((lnk) =>
          /(?:^|\/)(vite|next|react|svelte|nuxt|angular|vue)\.svg(?:\?|$)/i.test(
            (lnk.getAttribute("href") ?? "").trim(),
          ),
        );
        if (scaffolderIcon) {
          const badHref = (scaffolderIcon.getAttribute("href") ?? "").trim();
          issues.push({
            id: nextId("brand"),
            severity: "warning",
            category: "brand-craft",
            selector: 'link[rel="icon"]',
            message: `Default scaffolder favicon (${badHref}) detected instead of custom brand icon`,
            details: `Shipping starter icons like vite.svg signals an unpolished AI template.`,
            suggestedFix: `Replace ${badHref} with a custom brand SVG/ICO favicon in <head>.`,
          });
        } else if (iconLinks.length === 0) {
          issues.push({
            id: nextId("brand"),
            severity: "warning",
            category: "brand-craft",
            selector: "head",
            message: `Missing <link rel="icon"> favicon in <head>`,
            details: `Production pages should ship a custom brand favicon.`,
            suggestedFix: `Add <link rel="icon" type="image/svg+xml" href="/favicon.svg" /> to <head>.`,
          });
        }

        const hasOgTitle =
          (
            document
              .querySelector('meta[property="og:title"], meta[name="og:title"]')
              ?.getAttribute("content") ?? ""
          ).trim().length > 0;
        const hasOgDesc =
          (
            document
              .querySelector('meta[property="og:description"], meta[name="og:description"]')
              ?.getAttribute("content") ?? ""
          ).trim().length > 0;
        if (!hasOgTitle || !hasOgDesc) {
          const missingOg = [
            ...(!hasOgTitle ? ["og:title"] : []),
            ...(!hasOgDesc ? ["og:description"] : []),
          ];
          issues.push({
            id: nextId("brand"),
            severity: "warning",
            category: "brand-craft",
            selector: "head",
            message: `Missing OpenGraph shipping metadata (${missingOg.join(", ")}) in <head>`,
            details: `Links shared in Slack, X, or iMessage render broken previews without og:title and og:description.`,
            suggestedFix: `Add <meta property="og:title" ... /> and <meta property="og:description" ... /> inside <head>.`,
          });
        }

        // 10b4. Mobile Text Clipping, Nav Access, First-Screen Visual Balance & Sticky Header Polarity Seam (v0.6/v0.7)
        let mobileHasNavAccess: boolean | null = null;
        let mobileFirstVisualY: number | null = null;

        if (viewportW <= 480) {
          let clippedReported = 0;
          const textBlocks = Array.from(
            document.querySelectorAll("p, h1, h2, h3, h4, figcaption, span, div"),
          ).filter((el) => isVisible(el) && hasDirectText(el));

          for (const el of textBlocks) {
            if (clippedReported >= 2) break;
            const s = window.getComputedStyle(el);
            const hidesOverflow = s.overflowY === "hidden" || s.overflowY === "clip";
            if (!hidesOverflow) continue;
            const clamp = s.getPropertyValue("-webkit-line-clamp").trim();
            if ((clamp && clamp !== "none") || s.textOverflow === "ellipsis") continue;
            if (el.clientHeight >= 14 && el.scrollHeight > el.clientHeight + 4) {
              clippedReported += 1;
              issues.push({
                id: nextId("mobile"),
                severity: "warning",
                category: "mobile-craft",
                selector: buildSelector(el),
                message: `Clipped mobile text on ${buildSelector(el)} (scrollHeight=${el.scrollHeight}px > clientHeight=${el.clientHeight}px)`,
                details: `Fixed height + overflow:hidden truncates copy on 390px mobile viewports.`,
                suggestedFix: `Remove fixed height / overflow: hidden (use min-height or auto height) on ${buildSelector(el)}.`,
                rect: toRect(el.getBoundingClientRect()),
              });
            }
          }

          // Mobile header navigation access check (v0.7)
          const pageHeader = Array.from(document.querySelectorAll('header, [role="banner"]')).find(
            isVisible,
          );
          if (pageHeader) {
            const visibleHeaderLinks = Array.from(pageHeader.querySelectorAll("a[href]")).filter(
              isVisible,
            );
            const nonBrandLinks = visibleHeaderLinks.slice(1);
            const hasMenuTrigger = Array.from(
              pageHeader.querySelectorAll('button, [role="button"], summary'),
            ).some((btn) => {
              if (!isVisible(btn)) return false;
              if (btn.hasAttribute("aria-expanded") || btn.hasAttribute("aria-controls")) {
                return true;
              }
              const meta = [
                btn.getAttribute("aria-label") ?? "",
                btn.getAttribute("title") ?? "",
                btn.id ?? "",
                btn.className?.toString() ?? "",
                btn.textContent ?? "",
              ].join(" ");
              if (/\b(menu|nav|navigation|drawer|sidebar|toggle)\b/i.test(meta)) return true;
              const svgLines = btn.querySelectorAll("svg line, svg path, svg rect").length;
              return svgLines >= 2;
            });

            if (nonBrandLinks.length <= 1 && !hasMenuTrigger) {
              mobileHasNavAccess = false;
              issues.push({
                id: nextId("mobile"),
                severity: "warning",
                category: "mobile-craft",
                selector: buildSelector(pageHeader),
                message: `Missing mobile navigation: header exposes ${nonBrandLinks.length} nav link(s) on ${viewportW}px without an accessible menu/drawer button`,
                details: `Desktop nav links appear collapsed or absent on mobile with no drawer trigger.`,
                suggestedFix: `Keep navigation links accessible on mobile or add <button type="button" aria-label="Open menu" aria-expanded="false"> in ${buildSelector(pageHeader)}.`,
                rect: toRect(pageHeader.getBoundingClientRect()),
              });
            } else {
              mobileHasNavAccess = true;
            }
          }

          // Buried mobile hero visual check (v0.7/v1.0.1): accept real [data-hero-stage] HTML product windows alongside media
          if (!isCompactAppShell && primaryH1 && primaryH1.getBoundingClientRect().top < 600) {
            const mediaMobileVisuals = Array.from(
              document.querySelectorAll("img, canvas, video, svg"),
            ).filter((el) => {
              if (!isVisible(el) || el.closest("header, nav, footer")) return false;
              if (el.getAttribute("aria-hidden") === "true") return false;
              const r = el.getBoundingClientRect();
              if (r.width < 180 || r.height < 120) return false;
              if (el.tagName.toLowerCase() === "img") {
                const img = el as HTMLImageElement;
                return img.complete && img.naturalWidth > 0;
              }
              if (el.tagName.toLowerCase() === "svg") {
                return el.querySelectorAll("path, circle, rect, line, polygon, polyline").length >= 4;
              }
              return true;
            });
            const mobileVisuals = [...mediaMobileVisuals, ...htmlProductStages];

            if (mobileVisuals.length > 0) {
              const tops = mobileVisuals.map((v) => ({
                el: v,
                y: Math.round(v.getBoundingClientRect().top + window.scrollY),
              }));
              tops.sort((a, b) => a.y - b.y);
              mobileFirstVisualY = tops[0].y;
              if (mobileFirstVisualY > 560) {
                issues.push({
                  id: nextId("mobile"),
                  severity: "warning",
                  category: "mobile-craft",
                  selector: buildSelector(tops[0].el),
                  message: `Buried mobile hero visual: first meaningful media starts at y=${mobileFirstVisualY}px (> 560px) on ${viewportW}x${viewportH}`,
                  details: `Stacked heading, long copy, and buttons consume over two-thirds of the first mobile viewport before showing the product visual.`,
                  suggestedFix: `Use a visual-first mobile hero (order hero media higher, tighten mobile H1/lead copy, and avoid dual stacked full-width CTA buttons pushing media past y=560px).`,
                  rect: toRect(tops[0].el.getBoundingClientRect()),
                });
              }
            }
          }
        }

        const stickyHeader = Array.from(document.querySelectorAll('header, [role="banner"]')).find(
          (el) => {
            if (!isVisible(el)) return false;
            const s = window.getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return (
              (s.position === "sticky" || s.position === "fixed") &&
              r.top <= 4 &&
              r.height >= 40 &&
              r.height <= 120
            );
          },
        );
        if (stickyHeader) {
          const hs = window.getComputedStyle(stickyHeader);
          const hr = stickyHeader.getBoundingClientRect();
          const hBg = parseColor(hs.backgroundColor);
          const hasBackdrop =
            (hs.backdropFilter && hs.backdropFilter !== "none") ||
            (hs.getPropertyValue("-webkit-backdrop-filter") &&
              hs.getPropertyValue("-webkit-backdrop-filter") !== "none");
          if (hBg && hBg.a >= 0.92 && relativeLuminance(hBg) > 0.78 && !hasBackdrop) {
            const belowEl = document.elementFromPoint(
              Math.round(viewportW / 2),
              Math.min(viewportH - 10, Math.round(hr.bottom + 24)),
            );
            const belowBg = belowEl ? getEffectiveBg(belowEl) : null;
            if (belowBg && relativeLuminance(belowBg) < 0.22) {
              issues.push({
                id: nextId("mobile"),
                severity: "warning",
                category: "mobile-craft",
                selector: buildSelector(stickyHeader),
                message: `Harsh solid light sticky header (${toHex(hBg)}) clashes over dark section (${toHex(belowBg)}) without glass translucency`,
                details: `An opaque white sticky bar creates an abrupt seam over dark contrast bands.`,
                suggestedFix: `Use translucent background with backdrop-filter: blur(14px); or scroll-aware polarity classes on ${buildSelector(stickyHeader)}.`,
                rect: toRect(hr),
              });
            }
          }
        }

        // Interactive Controls & Reduced-Motion Awareness
        const interactiveStateControls = Array.from(
          document.querySelectorAll(
            'button, [role="tab"], input:not([type="hidden"]), select, details, [aria-expanded], [data-mode], [data-open-configurator]',
          ),
        ).filter(isVisible);

        if (!isCompactAppShell && interactiveStateControls.length === 0) {
          issues.push({
            id: nextId("motion"),
            severity: "warning",
            category: "motion-craft",
            selector: "main",
            message: `Static page: no state-changing interactive controls (tabs, mode toggles, hotspots, or modal triggers) detected`,
            details: `High-craft product pages respond to user input with real interactive state changes.`,
            suggestedFix: `Add interactive mode toggle pills, pinned visual hotspots, or a multi-step configurator modal.`,
          });
        }

        let hasReducedMotionRule = false;
        try {
          for (const sheet of Array.from(document.styleSheets)) {
            let rules: CSSRuleList;
            try {
              rules = sheet.cssRules;
            } catch {
              continue;
            }
            for (const rule of Array.from(rules)) {
              if (
                rule instanceof CSSMediaRule &&
                /prefers-reduced-motion/i.test(rule.conditionText || rule.media.mediaText)
              ) {
                hasReducedMotionRule = true;
                break;
              }
            }
            if (hasReducedMotionRule) break;
          }
        } catch {
          // Ignore stylesheet read errors
        }

        if (motionMode === "click-only") {
          const loop = document.getAnimations().find(animation =>
            animation.playState === "running" && animation.effect instanceof KeyframeEffect &&
            animation.effect.target && isVisible(animation.effect.target) &&
            (animation.effect.getTiming().iterations === Infinity || animation.timeline !== document.timeline));
          const target = loop?.effect instanceof KeyframeEffect ? loop.effect.target :
            allElements.find(el => el.matches("video[autoplay], marquee"));
          if (target) issues.push({
            id: nextId("motion"), severity: "warning", category: "motion-craft",
            selector: buildSelector(target), rect: toRect(target.getBoundingClientRect()),
            message: "Automatic motion in click-only mode",
            details: "An idle animation, scroll timeline or autoplaying media is active.",
            suggestedFix: "Render a still first. Change views on click or keyboard activation.",
          });
        }

        let animatedElementCount = 0;
        for (const el of allElements) {
          const s = window.getComputedStyle(el);
          const hasAnim = s.animationName && s.animationName !== "none";
          const maxDur = Math.max(
            ...s.transitionDuration.split(",").map((d) => parseFloat(d) || 0),
          );
          if (hasAnim || maxDur > 0) animatedElementCount += 1;
        }

        if (animatedElementCount >= 3 && !hasReducedMotionRule) {
          issues.push({
            id: nextId("motion"),
            severity: "warning",
            category: "motion-craft",
            selector: "document",
            message: `Missing @media (prefers-reduced-motion: reduce) fallback for ${animatedElementCount} animated/transitioning elements`,
            details: `Pages with transitions or animations should provide reduced-motion fallbacks for accessibility.`,
            suggestedFix: `Add @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }.`,
          });
        }

        // Identify primary CTA for real Playwright :hover physics test
        const primaryCtaCandidates = interactiveEls.filter((el) => {
          if (el.closest('[role="tablist"]') !== null) return false;
          const r = el.getBoundingClientRect();
          if (r.width < 72 || r.height < 30 || r.top < 0 || r.bottom > viewportH) return false;
          const style = window.getComputedStyle(el);
          const bg = parseColor(style.backgroundColor);
          if (!bg || bg.a < 0.7) return false;
          const parentBg = el.parentElement ? getEffectiveBg(el.parentElement) : null;
          if (!parentBg) return true;
          return Math.hypot(bg.r - parentBg.r, bg.g - parentBg.g, bg.b - parentBg.b) >= 35;
        });

        const preferredCta =
          primaryCtaCandidates.find((el) => el.closest("header") === null) ??
          primaryCtaCandidates[0] ??
          null;

        let primaryCta: PrimaryCtaTarget | null = null;
        if (preferredCta) {
          const r = preferredCta.getBoundingClientRect();
          const s = window.getComputedStyle(preferredCta);
          const maxTransDur = Math.max(
            ...s.transitionDuration.split(",").map((d) => parseFloat(d) || 0),
          );
          const ctaSelector = buildSelector(preferredCta);
          const ctaRadToken = s.borderRadius.split(" ")[0]?.trim() ?? "0px";
          const ctaRadPx = ctaRadToken.includes("%") ? 999 : parseFloat(ctaRadToken) || 0;
          const ctaHasShadow = s.boxShadow !== "none" && s.boxShadow.trim().length > 0;
          const ctaHasGradient = s.backgroundImage.includes("gradient(");
          const ctaBorderColor = parseColor(s.borderTopColor);
          const ctaHasBorder =
            parseFloat(s.borderTopWidth || "0") > 0 &&
            s.borderTopStyle !== "none" &&
            ctaBorderColor !== null &&
            ctaBorderColor.a >= 0.08;
          const isBrutalistStyle = /brutal/i.test(complianceSpec?.styleName ?? "");

          if (!isCompactAppShell && !isBrutalistStyle) {
            if (ctaRadPx <= 2) {
              issues.push({
                id: nextId("motion"),
                severity: "warning",
                category: "motion-craft",
                selector: ctaSelector,
                message: `Harsh sharp primary CTA (${Math.round(ctaRadPx)}px radius): flat boxy corners feel rigid on modern landing pages`,
                details: `Soft pill (9999px) or rounded (12px-14px) specular buttons feel more tactile and inviting than 0px-2px rectangles.`,
                suggestedFix: `Set border-radius: 9999px; box-shadow: 0 6px 16px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.24); on ${ctaSelector}.`,
                rect: toRect(r),
              });
            } else if (!ctaHasShadow && !ctaHasGradient && !ctaHasBorder) {
              issues.push({
                id: nextId("motion"),
                severity: "warning",
                category: "motion-craft",
                selector: ctaSelector,
                message: `Flat primary CTA lacks tactile 3D depth (${ctaSelector} has no specular shadow, gradient, or edge highlight)`,
                details: `Adding a subtle top inner highlight and soft elevation makes primary buttons feel physical.`,
                suggestedFix: `Add box-shadow: 0 1px 2px rgba(0,0,0,0.12), 0 6px 16px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.24); on ${ctaSelector}.`,
                rect: toRect(r),
              });
            }
          }

          primaryCta = {
            selector: ctaSelector,
            cx: Math.round(r.left + r.width / 2),
            cy: Math.round(r.top + r.height / 2),
            hasCssTransition: maxTransDur > 0,
            preHover: {
              transform: s.transform,
              backgroundColor: s.backgroundColor,
              boxShadow: s.boxShadow,
              borderColor: s.borderColor,
              opacity: s.opacity,
              filter: s.filter,
            },
            rect: toRect(r),
          };
        }

        // Concentric Radius Consistency check (v0.8): flag nested panels/buttons/inputs with larger radius than parent container
        let concentricReported = 0;
        const roundedContainers = allElements.filter((el) => {
          if (el.closest("header, nav, footer")) return false;
          const tag = el.tagName.toLowerCase();
          if (!["div", "section", "article", "aside", "form", "dialog"].includes(tag)) return false;
          const pr = el.getBoundingClientRect();
          if (pr.width < 140 || pr.height < 64) return false;
          const ps = window.getComputedStyle(el);
          const pRadToken = ps.borderRadius.split(" ")[0]?.trim() ?? "0px";
          if (pRadToken.includes("%")) return false;
          const pRad = parseFloat(pRadToken);
          if (Number.isNaN(pRad) || pRad < 4 || pRad >= 999) return false;
          const hasFill = (parseColor(ps.backgroundColor)?.a ?? 0) >= 0.25;
          const hasBorder = parseFloat(ps.borderTopWidth || "0") > 0 && ps.borderTopStyle !== "none";
          return hasFill || hasBorder;
        });

        for (const parent of roundedContainers) {
          if (concentricReported >= 2) break;
          const pr = parent.getBoundingClientRect();
          const pRad = parseFloat(window.getComputedStyle(parent).borderRadius.split(" ")[0] ?? "0");
          const nested = Array.from(
            parent.querySelectorAll("div, button, a, input, select, article"),
          ).filter((child) => child !== parent && isVisible(child));

          for (const child of nested) {
            if (concentricReported >= 2) break;
            const cr = child.getBoundingClientRect();
            if (cr.width < 48 || cr.height < 28) continue;
            const cs = window.getComputedStyle(child);
            const cRadToken = cs.borderRadius.split(" ")[0]?.trim() ?? "0px";
            if (cRadToken.includes("%")) continue;
            const cRad = parseFloat(cRadToken);
            if (Number.isNaN(cRad) || cRad <= pRad + 2) continue;

            // Exempt full pill controls (9999px or half-height pills) and circular badges/avatars
            const isFullPill =
              cRad >= 999 ||
              (cr.height <= 52 && cRad >= cr.height * 0.45) ||
              (Math.abs(cr.width - cr.height) <= 4 && cRad >= cr.width * 0.45);
            if (isFullPill) continue;

            const cHasFill = (parseColor(cs.backgroundColor)?.a ?? 0) >= 0.25;
            const cHasBorder = parseFloat(cs.borderTopWidth || "0") > 0 && cs.borderTopStyle !== "none";
            if (!cHasFill && !cHasBorder) continue;

            const edgeDistX = Math.min(Math.abs(cr.left - pr.left), Math.abs(pr.right - cr.right));
            const edgeDistY = Math.min(Math.abs(cr.top - pr.top), Math.abs(pr.bottom - cr.bottom));
            if (edgeDistX > 36 && edgeDistY > 48 && child.parentElement !== parent) continue;

            concentricReported += 1;
            const parentSel = buildSelector(parent);
            const childSel = buildSelector(child);
            const recommended = Math.max(4, Math.round(pRad - 4));
            issues.push({
              id: nextId("align"),
              severity: "warning",
              category: "alignment",
              selector: `${parentSel} > ${childSel}`,
              message: `Broken concentric radii: ${childSel} (${Math.round(cRad)}px) has larger border-radius than parent ${parentSel} (${Math.round(pRad)}px)`,
              details: `Inner corners larger than outer container corners disrupt visual harmony (outer = inner + padding).`,
              suggestedFix: `Set border-radius: ${recommended}px; on ${childSel} (or increase ${parentSel} border-radius to >= ${Math.round(cRad + 8)}px).`,
              rect: toRect(cr),
            });
          }
        }

        // Probe both scroll endpoints. A rectangle alone cannot tell which layer receives the click.
        const bottomBars = allElements.filter(el => {
          const css = getComputedStyle(el);
          return (css.position === "fixed" || css.position === "sticky") &&
            css.bottom !== "auto" && !el.closest('dialog, [role="dialog"]');
        });
        if (bottomBars.length) {
          const controls = allElements.filter(el =>
            el.matches('a[href], button, summary, input, select, textarea, [role="button"], [role="switch"]') &&
            !el.matches(':disabled, [aria-disabled="true"]')
          );
          const reported = new Set<Element>();
          const probe = () => {
            for (const bar of bottomBars) {
              if (reported.has(bar) || reported.size >= 2) continue;
              const br = bar.getBoundingClientRect();
              if (br.top < viewportH * 0.5 || br.bottom < viewportH - 80 ||
                  br.width < 120 || br.height < 32 || br.height > 240) continue;
              for (const control of controls) {
                if (bar.contains(control) || control.contains(bar)) continue;
                const cr = control.getBoundingClientRect();
                const left = Math.max(0, br.left, cr.left);
                const top = Math.max(0, br.top, cr.top);
                const w = Math.min(viewportW, br.right, cr.right) - left;
                const h = Math.min(viewportH, br.bottom, cr.bottom) - top;
                if (w < 12 || h < 8 || w * h < cr.width * cr.height * 0.15) continue;
                const hits = document.elementsFromPoint(left + w / 2, top + h / 2);
                if (!bar.contains(hits[0]) || !hits.includes(control)) continue;
                reported.add(bar);
                issues.push({
                  id: nextId("overlap"),
                  severity: "error",
                  category: "overlap",
                  selector: `${buildSelector(bar)} <> ${buildSelector(control)}`,
                  message: `Sticky bottom overlay obscures clickable control (${Math.round(w)}x${Math.round(h)}px collision)`,
                  details: `${buildSelector(bar)} intercepts clicks on ${buildSelector(control)} at scrollY=${Math.round(window.scrollY)}.`,
                  suggestedFix: "Reserve bottom space for the bar or dock it in normal flow.",
                  rect: toRect(br),
                });
                break;
              }
            }
          };
          probe();
          const start = window.scrollY;
          if (document.documentElement.scrollHeight > viewportH) {
            try {
              window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
              probe();
            } finally {
              window.scrollTo({ top: start, behavior: "instant" });
            }
          }
        }

        return {
          issues,
          isDarkCanvas,
          primaryCta,
          metrics: {
            horizontalOverflowPx,
            fontFamilies: Array.from(fontSet).slice(0, 12),
            loadedFonts: Array.from(loadedFontsSet),
            failedFonts: Array.from(failedFontsSet),
            brokenImages,
            h1FontSizePx,
            bodyFontSizePx,
            borderedBoxCount: mainFlowBoxes.length,
            hasVisualCenterpiece,
            hasHoverTransition: primaryCta?.hasCssTransition ?? false,
            hasReducedMotionRule,
            distinctSectionBackgrounds,
            heroMediaCoveragePct,
            uniqueLargeImages,
            duplicateImageCount,
            mobileHasNavAccess,
            mobileFirstVisualY,
            totalElementsChecked: allElements.length,
          },
        };
      },
      { complianceSpec: compliance, accentMode: options.accentMode, motionMode: options.motionMode },
    );

    const aesthetics = await measure(page);
    const referenceDeltas = options.referenceUrl
      ? await compareReference(context, normalizeTargetUrl(options.referenceUrl), viewport, timeoutMs, aesthetics)
      : undefined;
    const tiles = options.captureTiles || options.includeImages
      ? await captureAuditTiles(context, targetUrl, timeoutMs) : undefined;

    // 10c. Real Playwright :hover physics test on primary CTA
    if (rawAudit.primaryCta && options.motionMode !== "click-only") {
      const cta = rawAudit.primaryCta;
      let hoverChanged = false;
      try {
        await page.mouse.move(cta.cx, cta.cy);
        await page.waitForTimeout(120);
        hoverChanged = await page.evaluate(
          ({ cx, cy, pre }) => {
            const el = document.elementFromPoint(cx, cy)?.closest('a, button, [role="button"]');
            if (!el) return false;
            const s = window.getComputedStyle(el);
            return (
              s.transform !== pre.transform ||
              s.backgroundColor !== pre.backgroundColor ||
              s.boxShadow !== pre.boxShadow ||
              s.borderColor !== pre.borderColor ||
              s.opacity !== pre.opacity ||
              s.filter !== pre.filter
            );
          },
          { cx: cta.cx, cy: cta.cy, pre: cta.preHover },
        );
        await page.mouse.move(0, 0);
      } catch {
        hoverChanged = cta.hasCssTransition;
      }

      rawAudit.metrics.hasHoverTransition = cta.hasCssTransition && hoverChanged;
      if (!cta.hasCssTransition || !hoverChanged) {
        rawAudit.issues.push({
          id: `motion-hover-${rawAudit.issues.length + 1}`,
          severity: "warning",
          category: "motion-craft",
          selector: cta.selector,
          message: `Dead flat primary CTA: ${cta.selector} lacks tactile hover physics or CSS transition`,
          details: `hasCssTransition=${String(cta.hasCssTransition)}, hoverVisualChange=${String(hoverChanged)}.`,
          suggestedFix: `Add transition: transform 160ms cubic-bezier(0.22,1,0.36,1), box-shadow 160ms ease; with :hover { transform: translateY(-1px); box-shadow: 0 8px 20px rgba(0,0,0,0.18); } and :active { transform: scale(0.97); } on ${cta.selector}.`,
          rect: cta.rect,
        });
      }
    }

    // 11. Keyboard :focus-visible integrity check (Tab through up to 8 primary interactive elements)
    const preFocusSnapshots = await page.evaluate(() => {
      const snaps: Record<
        string,
        { borderColor: string; backgroundColor: string; boxShadow: string }
      > = {};
      const els = Array.from(
        document.querySelectorAll(
          'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), [tabindex="0"]',
        ),
      );
      els.forEach((el, idx) => {
        const key = `ad-tab-${idx}`;
        el.setAttribute("data-ad-focus-key", key);
        const s = window.getComputedStyle(el);
        snaps[key] = {
          borderColor: s.borderColor,
          backgroundColor: s.backgroundColor,
          boxShadow: s.boxShadow,
        };
      });
      return snaps;
    });

    const seenFocused = new Set<string>();
    let focusIssuesAdded = 0;
    for (let step = 0; step < 8 && focusIssuesAdded < 2; step += 1) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate((snaps) => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body || el === document.documentElement) return null;
        const r = el.getBoundingClientRect();
        if (r.width <= 2 || r.height <= 2) return null;
        const s = window.getComputedStyle(el);
        if (s.clip === "rect(0px, 0px, 0px, 0px)" || el.classList.contains("sr-only")) return null;

        const key = el.getAttribute("data-ad-focus-key") ?? "";
        const prev = key ? snaps[key] : undefined;
        const outlineWidth = parseFloat(s.outlineWidth || "0");
        const outlineColorMatch = s.outlineColor.match(
          /rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*([\d.]+))?\s*\)/i,
        );
        const outlineAlpha = outlineColorMatch?.[1] !== undefined ? parseFloat(outlineColorMatch[1]) : 1;
        const outlineHidden =
          s.outlineStyle === "none" || outlineWidth === 0 || outlineAlpha < 0.1;
        const hasShadow = s.boxShadow !== "none" && (!prev || s.boxShadow !== prev.boxShadow);
        const borderChanged = prev !== undefined && s.borderColor !== prev.borderColor;
        const bgChanged = prev !== undefined && s.backgroundColor !== prev.backgroundColor;

        const selector = el.id
          ? `#${el.id}`
          : `${el.tagName.toLowerCase()}${el.classList.length ? `.${Array.from(el.classList).slice(0, 2).join(".")}` : ""}`;

        return {
          key: key || selector,
          selector,
          suppressed: outlineHidden && !hasShadow && !borderChanged && !bgChanged,
          rect: {
            x: Math.round(r.left + window.scrollX),
            y: Math.round(r.top + window.scrollY),
            width: Math.round(r.width),
            height: Math.round(r.height),
          },
        };
      }, preFocusSnapshots);

      if (!focused || seenFocused.has(focused.key)) continue;
      seenFocused.add(focused.key);
      if (focused.suppressed) {
        focusIssuesAdded += 1;
        rawAudit.issues.push({
          id: `ux-focus-${rawAudit.issues.length + 1}`,
          severity: "warning",
          category: "ux-integrity",
          selector: focused.selector,
          message: `Keyboard :focus-visible ring is suppressed on ${focused.selector}`,
          details: `Element has outline: none (0px) with no compensating box-shadow or border/background focus indicator.`,
          suggestedFix: `Add :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; } to ${focused.selector}.`,
          rect: focused.rect,
        });
      }
    }

    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document
        .querySelectorAll("[data-ad-focus-key]")
        .forEach((el) => el.removeAttribute("data-ad-focus-key"));
    });

    // 12. Safe Functional UX Click Probes & Modal Escape Dismissal (v1.0 ux-integrity)
    const initialOriginUrl = page.url().split("#")[0];
    const probeCandidates = await page.evaluate(() => {
      const isVis = (el: Element): boolean => {
        const s = window.getComputedStyle(el);
        if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity || "1") < 0.05) {
          return false;
        }
        const r = el.getBoundingClientRect();
        return r.width >= 16 && r.height >= 16;
      };
      const buildSel = (el: Element): string => {
        const h = el as HTMLElement;
        if (h.id) return `#${h.id}`;
        const tag = el.tagName.toLowerCase();
        const cls = Array.from(el.classList).filter((c) => !c.startsWith("__art_director")).slice(0, 2);
        return cls.length ? `${tag}.${cls.join(".")}` : tag;
      };

      const raw = Array.from(
        document.querySelectorAll('button:not([disabled]):not([type="submit"]), [role="tab"], [role="switch"]'),
      ).filter((el) => {
        if (!isVis(el)) return false;
        if (el.getAttribute("aria-disabled") === "true") return false;
        if (el.closest("footer, form")) return false;
        // Skip already-active tabs/toggles (clicking active tab is legitimately a no-op)
        if (
          el.getAttribute("aria-selected") === "true" ||
          el.getAttribute("aria-pressed") === "true" ||
          (el.classList.contains("active") && el.closest('[role="tablist"], .segmented-track, .mode-pills') !== null)
        ) {
          return false;
        }
        const meta = `${el.id} ${el.className?.toString() ?? ""} ${el.getAttribute("aria-label") ?? ""} ${(el.textContent ?? "").trim()}`;
        if (/\b(cookie|consent|accept all|reject all|privacy|close|dismiss|back to top)\b/i.test(meta)) {
          return false;
        }
        const r = el.getBoundingClientRect();
        return r.top + window.scrollY <= Math.max(window.innerHeight * 2.2, 1800);
      });

      // Prioritize main-content buttons first, then header controls, capping at 4 probes
      const inMain = raw.filter((el) => el.closest("header, nav") === null);
      const inHeader = raw.filter((el) => el.closest("header, nav") !== null);
      const chosen = [...inMain, ...inHeader].slice(0, 4);

      return chosen.map((el, idx) => {
        el.setAttribute("data-ad-probe-idx", String(idx));
        const r = el.getBoundingClientRect();
        return {
          idx,
          selector: buildSel(el),
          rect: {
            x: Math.round(r.left + window.scrollX),
            y: Math.round(r.top + window.scrollY),
            width: Math.round(r.width),
            height: Math.round(r.height),
          },
        };
      });
    });

    let placeboReported = 0;
    let trappedModalReported = 0;
    let navigatedAway = false;

    for (const cand of probeCandidates) {
      if (navigatedAway) break;
      try {
        const pre = await page.evaluate(() => {
          const w = window as unknown as {
            __adMutCount?: number;
            __adObserver?: MutationObserver;
          };
          w.__adMutCount = 0;
          if (w.__adObserver) w.__adObserver.disconnect();
          w.__adObserver = new MutationObserver((records) => {
            for (const rec of records) {
              if (
                rec.type === "attributes" &&
                (rec.attributeName === "data-ad-probe-idx" || rec.attributeName === "data-ad-focus-key")
              ) {
                continue;
              }
              w.__adMutCount = (w.__adMutCount ?? 0) + 1;
            }
          });
          w.__adObserver.observe(document.body, {
            attributes: true,
            childList: true,
            subtree: true,
            characterData: true,
          });

          const countDialogs = () =>
            Array.from(
              document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]'),
            ).filter((d) => {
              const s = window.getComputedStyle(d);
              const r = d.getBoundingClientRect();
              return (
                s.display !== "none" &&
                s.visibility !== "hidden" &&
                parseFloat(s.opacity || "1") >= 0.05 &&
                r.width >= 60 &&
                r.height >= 40
              );
            }).length;

          const videoStates = Array.from(document.querySelectorAll("video"))
            .map((v) => `${v.paused ? "p" : "r"}:${Math.round(v.currentTime)}`)
            .join("|");

          let canvasSig = "";
          try {
            const firstCanvas = document.querySelector("canvas");
            if (firstCanvas) canvasSig = String(firstCanvas.toDataURL().length);
          } catch {
            canvasSig = "";
          }

          return {
            url: location.href,
            scrollY: Math.round(window.scrollY),
            openDialogs: countDialogs(),
            videoStates,
            canvasSig,
          };
        });

        const loc = page.locator(`[data-ad-probe-idx="${cand.idx}"]`).first();
        if (!(await loc.isVisible())) continue;
        await loc.click({ timeout: 2000 });
        await page.waitForTimeout(130);

        if (page.url().split("#")[0] !== initialOriginUrl) {
          navigatedAway = true;
          continue;
        }

        const post = await page.evaluate(() => {
          const w = window as unknown as {
            __adMutCount?: number;
            __adObserver?: MutationObserver;
          };
          if (w.__adObserver) {
            w.__adObserver.disconnect();
            w.__adObserver = undefined;
          }
          const dialogs = Array.from(
            document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]'),
          ).filter((d) => {
            const s = window.getComputedStyle(d);
            const r = d.getBoundingClientRect();
            return (
              s.display !== "none" &&
              s.visibility !== "hidden" &&
              parseFloat(s.opacity || "1") >= 0.05 &&
              r.width >= 60 &&
              r.height >= 40
            );
          });
          const lastDialog = dialogs[dialogs.length - 1] ?? null;
          const dialogSel = lastDialog
            ? (lastDialog as HTMLElement).id
              ? `#${(lastDialog as HTMLElement).id}`
              : lastDialog.tagName.toLowerCase()
            : "";
          const dialogRect = lastDialog
            ? (() => {
                const r = lastDialog.getBoundingClientRect();
                return {
                  x: Math.round(r.left + window.scrollX),
                  y: Math.round(r.top + window.scrollY),
                  width: Math.round(r.width),
                  height: Math.round(r.height),
                };
              })()
            : undefined;

          const videoStates = Array.from(document.querySelectorAll("video"))
            .map((v) => `${v.paused ? "p" : "r"}:${Math.round(v.currentTime)}`)
            .join("|");

          let canvasSig = "";
          try {
            const firstCanvas = document.querySelector("canvas");
            if (firstCanvas) canvasSig = String(firstCanvas.toDataURL().length);
          } catch {
            canvasSig = "";
          }

          return {
            mutCount: w.__adMutCount ?? 0,
            url: location.href,
            scrollY: Math.round(window.scrollY),
            openDialogs: dialogs.length,
            dialogSel,
            dialogRect,
            videoStates,
            canvasSig,
          };
        });

        const observedEffect =
          post.mutCount > 0 ||
          post.url !== pre.url ||
          Math.abs(post.scrollY - pre.scrollY) >= 4 ||
          post.openDialogs !== pre.openDialogs ||
          post.videoStates !== pre.videoStates ||
          post.canvasSig !== pre.canvasSig;

        if (!observedEffect && placeboReported < 2) {
          placeboReported += 1;
          rawAudit.issues.push({
            id: `ux-placebo-${rawAudit.issues.length + 1}`,
            severity: "warning",
            category: "ux-integrity",
            selector: cand.selector,
            message: `Placebo/no-op button: clicking ${cand.selector} produced zero DOM, state, scroll, or dialog change`,
            details: `Visible interactive controls must perform a real observable action instead of doing nothing.`,
            suggestedFix: `Wire ${cand.selector} to a real interactive state change, modal/drawer, or navigation target—or remove it if decorative.`,
            rect: cand.rect,
          });
        }

        // Modal / Drawer Escape Dismissal Test
        if (post.openDialogs > pre.openDialogs && trappedModalReported < 2) {
          await page.keyboard.press("Escape");
          await page.waitForTimeout(130);
          const dialogsAfterEsc = await page.evaluate(() =>
            Array.from(
              document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]'),
            ).filter((d) => {
              const s = window.getComputedStyle(d);
              const r = d.getBoundingClientRect();
              return (
                s.display !== "none" &&
                s.visibility !== "hidden" &&
                parseFloat(s.opacity || "1") >= 0.05 &&
                r.width >= 60 &&
                r.height >= 40
              );
            }).length,
          );

          if (dialogsAfterEsc >= post.openDialogs) {
            trappedModalReported += 1;
            rawAudit.issues.push({
              id: `ux-modal-esc-${rawAudit.issues.length + 1}`,
              severity: "error",
              category: "ux-integrity",
              selector: post.dialogSel || cand.selector,
              message: `Trapped modal ignores Escape key: ${post.dialogSel || "dialog"} stayed open after pressing Escape`,
              details: `All dialogs and drawers must close on Escape and return keyboard focus to the trigger.`,
              suggestedFix: `Add a keydown listener for Escape (or use native <dialog>.showModal() without blocking cancel) to close ${post.dialogSel || "the modal"} and restore focus.`,
              rect: post.dialogRect ?? cand.rect,
            });

            // Clean up trapped modal so subsequent probes or screenshots are unobstructed
            await page.evaluate(() => {
              document
                .querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')
                .forEach((d) => {
                  if (d instanceof HTMLDialogElement && d.open) d.close();
                  else (d as HTMLElement).style.display = "none";
                });
            });
          }
        }
      } catch {
        // Safely skip detached/obscured/unclickable controls without false positives
      }
    }

    if (navigatedAway) {
      try {
        await page.goto(targetUrl, { waitUntil: "load", timeout: timeoutMs });
      } catch {
        // Ignore reload error after external nav
      }
    } else {
      await page.evaluate(() => {
        document
          .querySelectorAll("[data-ad-probe-idx]")
          .forEach((el) => el.removeAttribute("data-ad-probe-idx"));
        window.scrollTo(0, 0);
      });
    }

    // Deduplicate identical findings and compute calibrated per-category score
    const dedupedIssues = deduplicateIssues(rawAudit.issues);
    const errors = dedupedIssues.filter((i) => i.severity === "error").length;
    const warnings = dedupedIssues.filter((i) => i.severity === "warning").length;
    const score = calculateCalibratedScore(dedupedIssues);
    const passed = errors === 0 && score >= 80;

    // Session audit diffing
    const auditKey = normalizeAuditKey(targetUrl);
    const currentKeys = new Set(dedupedIssues.map(issueFingerprint));
    const previous = sessionAudits.get(auditKey);
    let diff: AuditDiff | undefined;

    if (previous) {
      let fixedCount = 0;
      let remainingCount = 0;
      for (const prevKey of previous.issueKeys) {
        if (currentKeys.has(prevKey)) {
          remainingCount += 1;
        } else {
          fixedCount += 1;
        }
      }

      const newRegressions: string[] = [];
      const seenNew = new Set<string>();
      for (const issue of dedupedIssues) {
        const key = issueFingerprint(issue);
        if (!previous.issueKeys.has(key) && !seenNew.has(key)) {
          seenNew.add(key);
          newRegressions.push(`[${issue.category}] ${issue.selector}: ${issue.message}`);
        }
      }

      diff = {
        previousScore: previous.score,
        scoreDelta: score - previous.score,
        fixedCount,
        newRegressions,
        remainingCount,
      };
    }

    sessionAudits.set(auditKey, { score, issueKeys: currentKeys });

    // Annotated redline screenshot (clean previews were already captured pristine before interactive probes)
    if (options.screenshotPath && shouldAnnotate) {
      resolvedScreenshotPath = resolve(options.screenshotPath);
      mkdirSync(dirname(resolvedScreenshotPath), { recursive: true });

      if (shouldAnnotate) {
        await page.evaluate(
          ({
            issues,
            score,
            errors,
            warnings,
          }: {
            issues: AuditIssue[];
            score: number;
            errors: number;
            warnings: number;
          }) => {
            const overlay = document.createElement("div");
            overlay.id = "__art_director_overlay__";
            overlay.style.cssText = [
              "position: absolute",
              "top: 0",
              "left: 0",
              `width: ${Math.max(document.documentElement.scrollWidth, window.innerWidth)}px`,
              `height: ${Math.max(document.documentElement.scrollHeight, window.innerHeight)}px`,
              "pointer-events: none",
              "z-index: 2147483647",
              "font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            ].join(";");

            issues.forEach((issue, idx) => {
              if (!issue.rect) return;
              const isError = issue.severity === "error";
              const stroke = isError ? "#E11D48" : "#D97706";
              const fill = isError ? "rgba(225, 29, 72, 0.10)" : "rgba(217, 119, 6, 0.10)";

              const box = document.createElement("div");
              box.style.cssText = [
                "position: absolute",
                `left: ${Math.max(2, issue.rect.x)}px`,
                `top: ${Math.max(2, issue.rect.y)}px`,
                `width: ${Math.max(16, issue.rect.width)}px`,
                `height: ${Math.max(16, issue.rect.height)}px`,
                `border: 2px solid ${stroke}`,
                `background: ${fill}`,
                "box-sizing: border-box",
                "border-radius: 3px",
              ].join(";");

              const tag = document.createElement("div");
              const suffix = issue.count && issue.count > 1 ? ` (x${issue.count})` : "";
              tag.textContent = `#${idx + 1} ${issue.category.toUpperCase()}${suffix}`;
              const labelTop = issue.rect.y > 26 ? -22 : 2;
              const alignRight = issue.rect.x + 150 > window.innerWidth;
              tag.style.cssText = [
                "position: absolute",
                `top: ${labelTop}px`,
                alignRight ? "right: -2px" : "left: -2px",
                `background: ${stroke}`,
                "color: #FFFFFF",
                "font-size: 11px",
                "font-weight: 700",
                "line-height: 1",
                "padding: 4px 7px",
                "border-radius: 2px",
                "white-space: nowrap",
                "letter-spacing: 0.04em",
                "box-shadow: 0 2px 6px rgba(0,0,0,0.28)",
              ].join(";");

              box.appendChild(tag);
              overlay.appendChild(box);
            });

            const hud = document.createElement("div");
            const scoreColor = score >= 80 ? "#4ADE80" : score >= 50 ? "#FBBF24" : "#FB7185";
            hud.style.cssText = [
              "position: fixed",
              "bottom: 16px",
              "right: 16px",
              "background: rgba(11, 13, 16, 0.94)",
              "color: #F8FAFC",
              "border: 1px solid #334155",
              "border-radius: 6px",
              "padding: 12px 16px",
              "font-size: 12px",
              "line-height: 1.5",
              "box-shadow: 0 10px 30px rgba(0,0,0,0.35)",
              "z-index: 2147483647",
            ].join(";");

            hud.innerHTML = [
              `<div style="font-weight:700;letter-spacing:0.06em;margin-bottom:4px;color:#94A3B8;">TECHNICAL HYGIENE</div>`,
              `<div style="display:flex;gap:14px;align-items:baseline;">`,
              `  <span style="font-size:18px;font-weight:700;color:${scoreColor};">${score}/100</span>`,
              `  <span style="color:#FB7185;font-weight:600;">${errors} ERRORS</span>`,
              `  <span style="color:#FBBF24;font-weight:600;">${warnings} WARNINGS</span>`,
              `</div>`,
            ].join("");

            overlay.appendChild(hud);
            document.body.appendChild(overlay);
          },
          { issues: dedupedIssues, score, errors, warnings },
        );

        await page.screenshot({
          path: resolvedScreenshotPath,
          fullPage,
        });

        await page.evaluate(() => {
          document.getElementById("__art_director_overlay__")?.remove();
        });
      } else {
        await page.screenshot({
          path: resolvedScreenshotPath,
          fullPage,
        });
      }
    }

    const metrics = { ...rawAudit.metrics, ...aesthetics };
    const hygieneLabel = passed
      ? `Technical Hygiene: ${score}/100 (HYGIENE PASS — NOT art-direction approval)`
      : `Technical Hygiene: ${score}/100 (HYGIENE FAIL)`;
    const styleLabel = compliance?.styleName ?? options.styleId ?? "custom";

    return {
      url: targetUrl,
      viewport,
      passed,
      score,
      hygieneLabel,
      summary: {
        errors,
        warnings,
        total: dedupedIssues.length,
      },
      issues: dedupedIssues,
      diff,
      screenshotPath: resolvedScreenshotPath,
      cleanScreenshotPath: resolvedCleanScreenshotPath,
      visualCritiqueChecklist: buildVisualCritiqueChecklist(
        metrics,
        rawAudit.isDarkCanvas,
        viewport.width,
        styleLabel,
      ),
      critiqueReminder:
        "Technical Hygiene is NOT art-direction approval. Inspect clean desktop (1440x900) and mobile (390x844) screenshots and run all 7 Creative Director Rejection Pass checks before shipping.",
      metrics,
      referenceDeltas,
      tiles,
      visionNote: tiles
        ? "Pass 1: inspect the four local tiles for hierarchy, visual proof and clipping. Pass 2: after fixes, recapture and compare only affected tiles. Stop after two passes."
        : "Pass 1: review metrics and findings. Pass 2: verify fixes against a fresh audit. Enable captureTiles for local visual review.",
    };
  } finally {
    await browser.close();
  }
}
