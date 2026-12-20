import { swapBrand } from "./color.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { buildStackTokenSnippet, detectProjectStack } from "./stack.js";
import type {
  ColorMode,
  DetailedAnatomy,
  ExtractedCommercialAnatomy,
  ExtractedGeometry,
  ExtractedPalette,
  ExtractedTypographyRole,
  ExtractStyleInput,
  ExtractStyleResult,
} from "./types.js";

const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };
const DEFAULT_TIMEOUT_MS = 15000;

const DESKTOP_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MOBILE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

function normalizeTargetUrl(rawUrl: string): string {
  if (/^(https?|file):\/\//i.test(rawUrl)) {
    return rawUrl;
  }
  return pathToFileURL(resolve(rawUrl)).href;
}

interface RawExtractedData {
  mode: ColorMode;
  palette: ExtractedPalette;
  typography: {
    displayFont: string;
    bodyFont: string;
    monoFont: string | null;
    loadedFonts: string[];
    scale: {
      h1: ExtractedTypographyRole | null;
      h2: ExtractedTypographyRole | null;
      body: ExtractedTypographyRole;
    };
  };
  geometry: ExtractedGeometry;
  anatomy: ExtractedCommercialAnatomy;
}

function generateExtractedCssVariables(data: RawExtractedData): string {
  const { palette, typography, geometry } = data;
  const monoStack = typography.monoFont
    ? `"${typography.monoFont}", ui-monospace, monospace`
    : "ui-monospace, SFMono-Regular, Menlo, monospace";

  return [
    `:root {`,
    `  /* Palette (${data.mode}) */`,
    `  --bg: ${palette.bg};`,
    `  --surface: ${palette.surface};`,
    `  --ink: ${palette.ink};`,
    `  --muted: ${palette.muted};`,
    `  --border: ${palette.border};`,
    `  --accent: ${palette.accent};`,
    ``,
    `  /* Typography */`,
    `  --font-display: "${typography.displayFont}", system-ui, sans-serif;`,
    `  --font-body: "${typography.bodyFont}", system-ui, sans-serif;`,
    `  --font-mono: ${monoStack};`,
    ``,
    `  /* Geometry */`,
    `  --radius: ${geometry.dominantRadius};`,
    `  --radius-base: ${geometry.dominantRadius};`,
    `  --container-max: ${geometry.containerMaxWidth};`,
    `}`,
  ].join("\n");
}

function generateExtractedTailwindTheme(data: RawExtractedData): string {
  const { palette, typography, geometry } = data;
  const monoStack = typography.monoFont
    ? `"${typography.monoFont}", ui-monospace, monospace`
    : "ui-monospace, SFMono-Regular, Menlo, monospace";

  return [
    `@theme {`,
    `  --color-bg: ${palette.bg};`,
    `  --color-surface: ${palette.surface};`,
    `  --color-ink: ${palette.ink};`,
    `  --color-muted: ${palette.muted};`,
    `  --color-border: ${palette.border};`,
    `  --color-accent: ${palette.accent};`,
    `  --font-display: "${typography.displayFont}", system-ui, sans-serif;`,
    `  --font-sans: "${typography.bodyFont}", system-ui, sans-serif;`,
    `  --font-mono: ${monoStack};`,
    `  --radius-base: ${geometry.dominantRadius};`,
    `}`,
  ].join("\n");
}

function buildStyleContract(data: RawExtractedData): string[] {
  const { palette, typography, geometry } = data;
  const surfaceRule =
    geometry.surfaceTreatment === "hairline-borders"
      ? `Separate surfaces with crisp 1px borders (${palette.border}) rather than drop shadows.`
      : geometry.surfaceTreatment === "elevated-shadows"
        ? `Use restrained elevation shadows to separate ${palette.surface} cards from ${palette.bg}.`
        : `Combine subtle 1px borders (${palette.border}) with minimal elevation only on interactive overlays.`;

  const h1Spec = typography.scale.h1
    ? `${typography.scale.h1.fontSize} / ${typography.scale.h1.lineHeight} (weight ${typography.scale.h1.fontWeight})`
    : "preserve clear display hierarchy over body copy";

  return [
    `Anchor the ${data.mode} canvas on ${palette.bg} with ${palette.surface} panels and ${palette.ink} primary ink.`,
    `Reserve ${palette.accent} strictly for primary interactive actions and active states; keep secondary copy at ${palette.muted}.`,
    `Pair "${typography.displayFont}" display headings (${h1Spec}) with "${typography.bodyFont}" body text (${typography.scale.body.fontSize}).`,
    surfaceRule,
    `Keep border-radius centered around ${geometry.dominantRadius} and constrain primary page containers to ${geometry.containerMaxWidth}.`,
  ];
}

function designDocument(data: RawExtractedData, rules: string[]) {
  const tokens = { ...data.palette, displayFont: data.typography.displayFont, bodyFont: data.typography.bodyFont,
    radius: data.geometry.dominantRadius, maxWidth: data.geometry.containerMaxWidth };
  return [
    "---", "tokens:", ...Object.entries(tokens).map(([key, value]) => "  " + key + ": " + JSON.stringify(value)),
    "---", "", "# Design rules", "", ...rules.map(rule => "- " + rule),
    "- Verify contrast after any palette change, including hover and focus states.",
    "", "## Composition", "", "Start with " + data.anatomy.layoutId + " and the " + data.anatomy.styleId + " preset.",
    ...(data.anatomy.sectionSequence ?? []).map((s, i) =>
      (i + 1) + ". " + s.polarity + " section, " + s.bgHex + ", " + s.grid + ", " + Math.round(s.mediaAreaRatio * 100) + "% media."),
    "",
  ].join("\n");
}

export async function extractStyle(input: ExtractStyleInput): Promise<ExtractStyleResult> {
  const targetUrl = normalizeTargetUrl(input.url);
  const preset = input.viewport ?? "desktop";
  const viewport = preset === "mobile" ? MOBILE_VIEWPORT : DESKTOP_VIEWPORT;
  const userAgent = preset === "mobile" ? MOBILE_USER_AGENT : DESKTOP_USER_AGENT;
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport,
      userAgent,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    let responseStatus: number | null = null;
    try {
      const response = await page.goto(targetUrl, {
        waitUntil: "domcontentloaded",
        timeout: timeoutMs,
      });
      responseStatus = response ? response.status() : null;
      await page.waitForLoadState("networkidle", { timeout: Math.min(4000, timeoutMs) }).catch(() => {
        // Proceed after DOM content loaded if long-polling keeps network active
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      if (/timeout/i.test(reason)) {
        throw new Error(
          `Timed out after ${timeoutMs}ms loading "${targetUrl}". The site may be slow, unreachable, or blocking headless browsers.`,
        );
      }
      throw new Error(`Failed to load "${targetUrl}": ${reason}`);
    }

    if (responseStatus !== null && responseStatus >= 400) {
      throw new Error(
        `Target "${targetUrl}" responded with HTTP ${responseStatus} (access may be blocked or page not found).`,
      );
    }

    await page.evaluate(async () => {
      if ("fonts" in document) {
        try {
          await document.fonts.ready;
        } catch {
          // Ignore offline font errors
        }
      }
    });

    const extracted = await page.evaluate((deep): RawExtractedData => {
      type Rgb = { r: number; g: number; b: number; a: number };

      const parseColor = (cssColor: string): Rgb | null => {
        const m = cssColor.match(
          /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i,
        );
        if (!m) return null;
        let alpha = 1;
        if (m[4] !== undefined) {
          alpha = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : Number(m[4]);
        }
        return {
          r: Math.round(Number(m[1])),
          g: Math.round(Number(m[2])),
          b: Math.round(Number(m[3])),
          a: Math.max(0, Math.min(1, alpha)),
        };
      };

      const toHex = (c: { r: number; g: number; b: number }): string => {
        const part = (n: number) =>
          Math.max(0, Math.min(255, Math.round(n)))
            .toString(16)
            .padStart(2, "0");
        return `#${part(c.r)}${part(c.g)}${part(c.b)}`.toUpperCase();
      };

      const colorDist = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }): number =>
        Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

      const luminance = (c: { r: number; g: number; b: number }): number => {
        const lin = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
      };

      const saturation = (c: { r: number; g: number; b: number }): number => {
        const rn = c.r / 255;
        const gn = c.g / 255;
        const bn = c.b / 255;
        const max = Math.max(rn, gn, bn);
        const min = Math.min(rn, gn, bn);
        const l = (max + min) / 2;
        if (max === min) return 0;
        const d = max - min;
        return (l > 0.5 ? d / (2 - max - min) : d / (max + min)) * 100;
      };

      const compositeOver = (
        fg: Rgb,
        bg: { r: number; g: number; b: number },
      ): { r: number; g: number; b: number } => {
        const a = Math.max(0, Math.min(1, fg.a));
        return {
          r: Math.round(fg.r * a + bg.r * (1 - a)),
          g: Math.round(fg.g * a + bg.g * (1 - a)),
          b: Math.round(fg.b * a + bg.b * (1 - a)),
        };
      };

      type Bucket = { r: number; g: number; b: number; weight: number };

      const addColorToBuckets = (
        buckets: Bucket[],
        c: { r: number; g: number; b: number },
        weight: number,
      ) => {
        if (weight <= 0) return;
        for (const bucket of buckets) {
          if (colorDist(bucket, c) <= 18) {
            const total = bucket.weight + weight;
            bucket.r = Math.round((bucket.r * bucket.weight + c.r * weight) / total);
            bucket.g = Math.round((bucket.g * bucket.weight + c.g * weight) / total);
            bucket.b = Math.round((bucket.b * bucket.weight + c.b * weight) / total);
            bucket.weight = total;
            return;
          }
        }
        buckets.push({ r: c.r, g: c.g, b: c.b, weight });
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
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0.5 || rect.height <= 0.5) return false;
        if (rect.width <= 2 && rect.height <= 2 && style.overflow === "hidden") return false;
        return true;
      };

      const loadedFontsSet = new Set<string>();
      if ("fonts" in document) {
        for (const face of Array.from(document.fonts)) {
          if (face.status === "loaded") {
            const name = face.family.replace(/["']/g, "").trim();
            if (name) loadedFontsSet.add(name);
          }
        }
      }
      const loadedFonts = Array.from(loadedFontsSet);

      const resolveFontName = (familyStack: string): string => {
        const parts = familyStack
          .split(",")
          .map((p) => p.replace(/["']/g, "").trim())
          .filter(Boolean);
        for (const p of parts) {
          if (loadedFonts.some((lf) => lf.toLowerCase() === p.toLowerCase())) {
            return p;
          }
        }
        return parts[0] ?? "system-ui";
      };

      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      const visibleEls = Array.from(document.querySelectorAll("body *")).filter(isVisible);

      const heading = document.querySelector("h1");
      const hero = heading?.closest("[data-photo-hero], section, .hero") ?? heading?.parentElement;
      const heroMedia = visibleEls.find(el => {
        const r = el.getBoundingClientRect();
        if (r.top >= viewportH || r.width < Math.min(360, viewportW * 0.7) || r.height < 180) return false;
        if (hero && !hero.contains(el) && !el.contains(hero) && !el.closest("[data-photo-hero]")) return false;
        if (el instanceof HTMLImageElement) return el.complete && el.naturalWidth >= 200;
        return el.matches("video, [data-photo-hero]") || /url\(/i.test(getComputedStyle(el).backgroundImage);
      });

      // Step 1: Visual-area weighted viewport canvas (handles React/Next wrapper divs painting bg)
      const canvasBuckets: Bucket[] = [];
      const bodyBgParsed = parseColor(window.getComputedStyle(document.body).backgroundColor);
      const htmlBgParsed = parseColor(window.getComputedStyle(document.documentElement).backgroundColor);

      let fallbackBase = { r: 255, g: 255, b: 255 };
      if (htmlBgParsed && htmlBgParsed.a > 0.1) {
        fallbackBase = compositeOver(htmlBgParsed, fallbackBase);
        addColorToBuckets(canvasBuckets, fallbackBase, viewportW * viewportH * 0.45);
      }
      if (bodyBgParsed && bodyBgParsed.a > 0.1) {
        fallbackBase = compositeOver(bodyBgParsed, fallbackBase);
        addColorToBuckets(canvasBuckets, fallbackBase, viewportW * viewportH * 0.75);
      }

      for (const el of visibleEls) {
        const rect = el.getBoundingClientRect();
        if (el.matches('[data-contrast-band="dark"]') || (heroMedia && (el === hero || el === heroMedia))) continue;
        if (rect.width < viewportW * 0.85 || rect.height < 220) continue;
        const bg = parseColor(window.getComputedStyle(el).backgroundColor);
        if (!bg || bg.a < 0.7) continue;
        const visH = Math.min(rect.height, viewportH * 1.5);
        const area = rect.width * visH;
        addColorToBuckets(canvasBuckets, compositeOver(bg, fallbackBase), area);
      }

      canvasBuckets.sort((a, b) => b.weight - a.weight);
      const bgRgb = canvasBuckets[0]
        ? { r: canvasBuckets[0].r, g: canvasBuckets[0].g, b: canvasBuckets[0].b }
        : fallbackBase;
      const mode: ColorMode = luminance(bgRgb) < 0.28 ? "dark" : "light";

      // Step 2: Area-weighted surface, text, border, and accent sampling
      const surfaceBuckets: Bucket[] = [];
      const textBuckets: Bucket[] = [];
      const borderBuckets: Bucket[] = [];
      const accentBuckets: Bucket[] = [];
      const radiusCounts = new Map<string, number>();
      const containerWidths: number[] = [];

      let borderCount = 0;
      let shadowCount = 0;
      let cardShadowCount = 0;

      for (const el of visibleEls) {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const area = rect.width * rect.height;
        const tag = el.tagName.toLowerCase();
        const isInteractive = tag === "button" || tag === "a" || el.getAttribute("role") === "button";

        // Background -> surface vs accent (weighted by rendered area)
        const bg = parseColor(style.backgroundColor);
        if (bg && bg.a > 0.15) {
          const flat = compositeOver(bg, bgRgb);
          const distFromBg = colorDist(flat, bgRgb);
          const sat = saturation(flat);
          const isFullCanvas = rect.width >= viewportW * 0.92 && rect.height >= viewportH * 0.7;

          if (isInteractive && distFromBg > 20) {
            const interactiveWeight = Math.max(10, Math.sqrt(area)) * (sat >= 25 ? 2.5 : 1);
            addColorToBuckets(accentBuckets, flat, interactiveWeight);
          } else if (!isInteractive && !isFullCanvas && rect.width >= 100 && rect.height >= 40 && distFromBg > 8) {
            const surfaceWeight = Math.min(400_000, area) / 1000;
            addColorToBuckets(surfaceBuckets, flat, surfaceWeight);
          }

          if (sat >= 35 && distFromBg > 25 && rect.width < viewportW * 0.55 && rect.height < viewportH * 0.45) {
            const accentWeight = Math.max(8, Math.sqrt(area)) * (isInteractive ? 3 : 0.8);
            addColorToBuckets(accentBuckets, flat, accentWeight);
          }
        }

        // Direct text -> ink vs muted vs link accent (weighted by text area)
        let textLen = 0;
        for (const node of Array.from(el.childNodes)) {
          if (node.nodeType === Node.TEXT_NODE) {
            textLen += (node.textContent ?? "").trim().length;
          }
        }
        if (textLen > 0) {
          const fg = parseColor(style.color);
          if (fg && fg.a > 0.2) {
            const flatFg = compositeOver(fg, bgRgb);
            const sat = saturation(flatFg);
            const fontSize = parseFloat(style.fontSize) || 14;
            const textWeight = Math.min(600, textLen) * fontSize;
            if (isInteractive && sat >= 30 && colorDist(flatFg, bgRgb) > 35) {
              addColorToBuckets(accentBuckets, flatFg, Math.sqrt(textWeight) * 1.5);
            } else {
              addColorToBuckets(textBuckets, flatFg, textWeight);
            }
          }
        }

        // Active 1px-2px borders (weighted by rendered perimeter)
        const borderSides: Array<[number, string, string]> = [
          [parseFloat(style.borderTopWidth) || 0, style.borderTopStyle, style.borderTopColor],
          [parseFloat(style.borderRightWidth) || 0, style.borderRightStyle, style.borderRightColor],
          [parseFloat(style.borderBottomWidth) || 0, style.borderBottomStyle, style.borderBottomColor],
          [parseFloat(style.borderLeftWidth) || 0, style.borderLeftStyle, style.borderLeftColor],
        ];
        const activeBorderSide = borderSides.find(([w, s]) => w > 0 && w <= 2.5 && s !== "none");
        const bw = activeBorderSide ? activeBorderSide[0] : 0;
        if (activeBorderSide) {
          borderCount += 1;
          const bc = parseColor(activeBorderSide[2]);
          if (bc && bc.a >= 0.04) {
            const flatBc = compositeOver(bc, bgRgb);
            if (colorDist(flatBc, bgRgb) > 4) {
              const perimeterWeight = Math.min(2400, rect.width + rect.height) * (bc.a < 0.6 ? 1.5 : 1);
              addColorToBuckets(borderBuckets, flatBc, perimeterWeight);
            }
          }
        }

        if (style.boxShadow && style.boxShadow !== "none" && rect.width >= 60 && rect.height >= 28) {
          shadowCount += 1;
          if (rect.width >= 160 && rect.height >= 56 && !isInteractive) {
            cardShadowCount += 1;
          }
        }

        // Border radius (full-box panels, cards, and styled interactive buttons)
        const hasFullBoxBorder = borderSides.every(([w, s]) => w > 0 && s !== "none");
        const hasDistinctFill =
          bg !== null &&
          bg.a > 0.15 &&
          colorDist(compositeOver(bg, bgRgb), bgRgb) > 8 &&
          rect.width < viewportW - 32;

        if (
          rect.width >= 40 &&
          rect.height >= 24 &&
          (hasFullBoxBorder || hasDistinctFill || (isInteractive && (bw > 0 || (bg !== null && bg.a > 0.15))))
        ) {
          const rad = style.borderRadius.split(" ")[0]?.trim();
          if (rad && rad !== "0%" && !rad.includes("%")) {
            const px = Math.round(parseFloat(rad));
            if (!Number.isNaN(px) && px >= 0 && px <= 32) {
              const key = `${px}px`;
              radiusCounts.set(key, (radiusCounts.get(key) ?? 0) + 1);
            }
          }
        }

        const mw = style.maxWidth;
        if (mw && mw.endsWith("px")) {
          const val = Math.round(parseFloat(mw));
          if (val >= 720 && val <= 1600 && rect.width >= 600) {
            containerWidths.push(val);
          }
        }
      }

      surfaceBuckets.sort((a, b) => b.weight - a.weight);
      textBuckets.sort((a, b) => b.weight - a.weight);
      borderBuckets.sort((a, b) => b.weight - a.weight);
      accentBuckets.sort((a, b) => {
        const satScoreA = a.weight * (saturation(a) >= 25 ? 2.4 : 1);
        const satScoreB = b.weight * (saturation(b) >= 25 ? 2.4 : 1);
        return satScoreB - satScoreA;
      });

      const bgLum = luminance(bgRgb);
      const contrastWithBg = (c: { r: number; g: number; b: number }) => {
        const l = luminance(c);
        return (Math.max(l, bgLum) + 0.05) / (Math.min(l, bgLum) + 0.05);
      };

      const viableInkBuckets = textBuckets.filter((b) => contrastWithBg(b) >= 4.5 && (saturation(b) < 45 || Math.max(b.r, b.g, b.b) - Math.min(b.r, b.g, b.b) < 36));
      const inkCandidate =
        (viableInkBuckets.length > 0
          ? [...viableInkBuckets].sort((a, b) => contrastWithBg(b) - contrastWithBg(a))[0]
          : textBuckets.find((b) => contrastWithBg(b) >= 4.5)) ??
        textBuckets[0] ??
        (mode === "dark" ? { r: 241, g: 245, b: 249, weight: 1 } : { r: 15, g: 23, b: 42, weight: 1 });

      const mutedCandidate =
        textBuckets.find(
          (b) =>
            colorDist(b, inkCandidate) > 25 &&
            contrastWithBg(b) >= 4.5 &&
            contrastWithBg(b) < contrastWithBg(inkCandidate) - 0.5,
        ) ??
        textBuckets.find((b) => colorDist(b, inkCandidate) > 20) ??
        (mode === "dark" ? { r: 148, g: 163, b: 184, weight: 1 } : { r: 100, g: 116, b: 139, weight: 1 });

      const surfaceCandidate =
        surfaceBuckets.find(b => (luminance(b) < 0.28) === (mode === "dark")) ??
        (mode === "dark"
          ? {
              r: Math.min(255, bgRgb.r + 12),
              g: Math.min(255, bgRgb.g + 14),
              b: Math.min(255, bgRgb.b + 18),
              weight: 1,
            }
          : { r: 255, g: 255, b: 255, weight: 1 });

      const borderCandidate =
        borderBuckets[0] ??
        (mode === "dark" ? { r: 38, g: 46, b: 58, weight: 1 } : { r: 203, g: 213, b: 225, weight: 1 });

      const accentCandidate =
        accentBuckets.find((b) => colorDist(b, bgRgb) > 30 && colorDist(b, surfaceCandidate) > 25) ??
        accentBuckets[0] ??
        inkCandidate;

      // Typography extraction
      const readRole = (el: Element | null): ExtractedTypographyRole | null => {
        if (!el) return null;
        const s = window.getComputedStyle(el);
        return {
          fontFamily: resolveFontName(s.fontFamily),
          fontSize: s.fontSize,
          lineHeight: s.lineHeight,
          fontWeight: s.fontWeight,
        };
      };

      const h1El = Array.from(document.querySelectorAll("h1")).find(isVisible) ?? null;
      const h2El = Array.from(document.querySelectorAll("h2")).find(isVisible) ?? null;
      const bodySampleEl = Array.from(document.querySelectorAll("p")).find(isVisible) ?? document.body;
      const monoEl =
        Array.from(document.querySelectorAll("code, pre, kbd, samp")).find(isVisible) ??
        visibleEls.find((el) => /mono|consolas|menlo|courier/i.test(window.getComputedStyle(el).fontFamily)) ??
        null;

      const h1Role = readRole(h1El);
      const h2Role = readRole(h2El);
      const bodyRole = readRole(bodySampleEl) ?? {
        fontFamily: resolveFontName(window.getComputedStyle(document.body).fontFamily),
        fontSize: window.getComputedStyle(document.body).fontSize,
        lineHeight: window.getComputedStyle(document.body).lineHeight,
        fontWeight: window.getComputedStyle(document.body).fontWeight,
      };
      const monoRole = readRole(monoEl);

      // Radii & surface treatment
      const sortedRadii = Array.from(radiusCounts.entries()).sort((a, b) => b[1] - a[1]);
      const nonZeroRadii = sortedRadii.filter(([r]) => r !== "0px");
      const zeroCount = radiusCounts.get("0px") ?? 0;
      const radii = sortedRadii.slice(0, 4).map(([r]) => r);
      const dominantRadius =
        nonZeroRadii.length > 0 && zeroCount <= nonZeroRadii[0][1] * 2
          ? nonZeroRadii[0][0]
          : (radii[0] ?? "4px");

      let surfaceTreatment: "hairline-borders" | "elevated-shadows" | "mixed" = "hairline-borders";
      if (shadowCount > borderCount * 1.25 && shadowCount >= 2) {
        surfaceTreatment = "elevated-shadows";
      } else if (shadowCount >= 2 && borderCount >= 2) {
        surfaceTreatment = "mixed";
      }

      let containerMaxWidth = "1240px";
      if (containerWidths.length > 0) {
        const freq = new Map<number, number>();
        for (const w of containerWidths) {
          freq.set(w, (freq.get(w) ?? 0) + 1);
        }
        const topWidth = Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
        if (topWidth) containerMaxWidth = `${topWidth[0]}px`;
      }

      // Commercial anatomy signals
      const hasPhotographicHero = Boolean(heroMedia);
      const hasDarkContrastBand = mode === "light" && visibleEls.some(el => {
        if (!el.matches('section, main > div, body > div, [data-contrast-band="dark"]') ||
            el.closest("header, nav, footer") || el.querySelector("h1") || el.contains(heroMedia ?? null)) return false;
        const r = el.getBoundingClientRect();
        if (r.width < viewportW * 0.65 || r.height < 160) return false;
        const bg = parseColor(getComputedStyle(el).backgroundColor);
        return !!bg && bg.a >= 0.75 && luminance(compositeOver(bg, bgRgb)) < 0.08;
      });
      const hasDropdownNav = visibleEls.some(el =>
        !!el.closest('nav, header, [role="navigation"], [role="banner"]') &&
        el.matches('button[aria-expanded], [aria-haspopup="menu"], [aria-haspopup="true"], details > summary')
      );

      const ctaFill = (el: Element) => {
        const css = getComputedStyle(el);
        const stop = css.backgroundImage.match(/gradient\(.*?(rgba?\([^)]+\))/)?.[1];
        return parseColor(stop ?? css.backgroundColor);
      };
      let ctaColorStrategy: "brand-vivid" | "solid-ink" | "ivory-dark" =
        mode === "dark" ? "ivory-dark" : "solid-ink";
      const primaryCtaEl = Array.from(
        document.querySelectorAll('a, button, input[type="submit"], [role="button"]'),
      )
        .filter((el) => {
          if (!isVisible(el)) return false;
          const r = el.getBoundingClientRect();
          if (r.width < 72 || r.height < 30 || r.top + window.scrollY > 960) return false;
          const bg = ctaFill(el);
          if (!bg || bg.a < 0.75) return false;
          return colorDist(compositeOver(bg, bgRgb), bgRgb) >= 35;
        })
        .sort((a, b) => {
          const ar = a.getBoundingClientRect();
          const br = b.getBoundingClientRect();
          return br.width * br.height - ar.width * ar.height;
        })[0];

      if (primaryCtaEl) {
        const bg = ctaFill(primaryCtaEl);
        if (bg) {
          const flatCta = compositeOver(bg, bgRgb);
          const ctaLum = luminance(flatCta);
          const ctaSat = saturation(flatCta);
          if (mode === "dark" && ctaLum >= 0.7) {
            ctaColorStrategy = "ivory-dark";
          } else if (ctaLum > 0.025 && ctaSat >= 35) {
            ctaColorStrategy = "brand-vivid";
          } else {
            ctaColorStrategy = "solid-ink";
          }
        }
      } else if (mode === "light" && saturation(accentCandidate) >= 35) {
        ctaColorStrategy = "brand-vivid";
      }

      const surfaceElevation: "soft-shadow" | "hairline-flat" =
        cardShadowCount >= 1 ||
        (shadowCount >= 2 &&
          (surfaceTreatment === "elevated-shadows" || shadowCount >= borderCount * 0.35))
          ? "soft-shadow"
          : "hairline-flat";

      const displayFontName = h1Role?.fontFamily ?? h2Role?.fontFamily ?? bodyRole.fontFamily;
      const isSerifDisplay = /(?<!sans-)serif|newsreader|garamond|fraunces|playfair/i.test(displayFontName);
      let styleId = "tactile-minimal";
      let layoutId = "product-stage-unified";

      if (mode === "light") {
        if ((hasPhotographicHero || hasDropdownNav) && (ctaColorStrategy === "brand-vivid" || hasDarkContrastBand)) {
          styleId = "commercial-product";
          layoutId = "commercial-action-hero";
        } else if (hasPhotographicHero) {
          styleId = "consumer-editorial";
          layoutId = "consumer-showcase-split";
        } else if (isSerifDisplay) {
          styleId = "paper-atelier";
          layoutId = "editorial-media-split";
        }
      } else {
        const isWarmDark = bgRgb.r >= 14 && bgRgb.r >= bgRgb.b && Math.abs(bgRgb.r - bgRgb.b) <= 5;
        styleId = isWarmDark ? "warm-charcoal" : "obsidian-minimal";
        layoutId = "visual-cinema-hero";
      }

      function details(): DetailedAnatomy {
        const background = (el: Element | null): Rgb => {
          if (!el) return { ...bgRgb, a: 1 };
          const color = parseColor(getComputedStyle(el).backgroundColor);
          if (!color || color.a === 0) return background(el.parentElement);
          return color.a >= 1 ? color : { ...compositeOver(color, background(el.parentElement)), a: 1 };
        };
        const header = visibleEls.find(el => el.matches('header, [role="banner"], nav'));
        const headerCss = header && getComputedStyle(header);
        const h1 = h1El && getComputedStyle(h1El);
        const links = (el?: Element) => Array.from(el?.querySelectorAll("a[href]") ?? []).filter(isVisible);
        const foot = visibleEls.find(el => el.matches('body > footer, [role="contentinfo"], footer:not(article footer, section footer)'));
        const footLinks = links(foot);
        const groups = Array.from(foot?.querySelectorAll("ul, nav, [data-footer-column]") ?? [])
          .filter(el => isVisible(el) && links(el).length && !el.querySelector("ul, nav, [data-footer-column]"));
        const columns = (root: Element) => {
          const grid = [root, ...root.querySelectorAll("*")].find(el => getComputedStyle(el).display === "grid");
          return grid ? getComputedStyle(grid).gridTemplateColumns : "";
        };
        const columnCount = foot ? Math.max(groups.length, columns(foot).split(" ").filter(Boolean).length, footLinks.length ? 1 : 0) : 0;
        const sections = visibleEls.filter(el => el.matches('section, [data-contrast-band], [data-section]') &&
          !el.parentElement?.closest("section, [data-section], header, footer, nav"));
        const sequence = sections.length ? sections : visibleEls.filter(el => el.matches("main > *"));
        const sectionSequence = sequence.slice(0, 40).map((section): DetailedAnatomy["sectionSequence"][number] => {
          const bounds = section.getBoundingClientRect();
          const bg = background(section);
          const media = [section, ...section.querySelectorAll("img,video,canvas,svg,div,figure")].filter(el =>
            isVisible(el) && (el.matches("img,video,canvas,svg") || getComputedStyle(el).backgroundImage.includes("url(")));
          const area = media.reduce((sum, el) => {
            const r = el.getBoundingClientRect();
            const w = Math.max(0, Math.min(bounds.right, r.right) - Math.max(bounds.left, r.left));
            const h = Math.max(0, Math.min(bounds.bottom, r.bottom) - Math.max(bounds.top, r.top));
            return sum + w * h;
          }, 0);
          return {
            heading: (section.querySelector("h1,h2,h3")?.textContent ?? "").trim().slice(0, 100),
            bgHex: toHex(bg), polarity: luminance(bg) < 0.28 ? "dark" : "light",
            grid: columns(section) || getComputedStyle(section).display,
            mediaAreaRatio: Math.min(1, area / (bounds.width * bounds.height)),
          };
        });
        const shadows = new Set<string>();
        for (const el of visibleEls) {
          const shadow = getComputedStyle(el).boxShadow;
          if (shadow !== "none") shadows.add(shadow);
          if (shadows.size === 6) break;
        }
        return {
          navigation: {
            linkCount: links(header).length,
            dropdownCount: Array.from(header?.querySelectorAll("button[aria-expanded], [aria-haspopup], details") ?? []).filter(isVisible).length,
            sticky: ["sticky", "fixed"].includes(headerCss?.position ?? ""),
            heightPx: Math.round(header?.getBoundingClientRect().height ?? 0),
          },
          hero: { openTypeFeatures: h1?.fontFeatureSettings ?? "normal", h1TrackingPx: parseFloat(h1?.letterSpacing ?? "") || 0,
            alignment: h1?.textAlign ?? "start", hasInput: !!hero?.querySelector('input:not([type=hidden]),textarea') },
          sectionSequence,
          elevationSystem: { treatment: surfaceTreatment, shadows: [...shadows], borderCount },
          footer: { type: !foot ? "none" : columnCount >= 2 ? "directory" : "compact", columnCount, linkCount: footLinks.length,
            hasLocalePicker: !!foot?.querySelector('[hreflang], [aria-label*="language" i], [aria-label*="locale" i], select[name*="lang" i], select[name*="locale" i]'),
            hasLegalRow: /copyright|©|privacy|terms of|legal/i.test(foot?.textContent ?? ""),
            invertedDark: !!foot && mode === "light" && luminance(background(foot)) < 0.28 },
        };
      }

      return {
        mode,
        palette: {
          bg: toHex(bgRgb),
          surface: toHex(surfaceCandidate),
          ink: toHex(inkCandidate),
          muted: toHex(mutedCandidate),
          border: toHex(borderCandidate),
          accent: toHex(accentCandidate),
        },
        typography: {
          displayFont: displayFontName,
          bodyFont: bodyRole.fontFamily,
          monoFont: monoRole?.fontFamily ?? null,
          loadedFonts,
          scale: {
            h1: h1Role,
            h2: h2Role,
            body: bodyRole,
          },
        },
        geometry: {
          radii: radii.length > 0 ? radii : ["0px"],
          dominantRadius,
          surfaceTreatment,
          containerMaxWidth,
        },
        anatomy: {
          hasPhotographicHero,
          hasDarkContrastBand,
          hasDropdownNav,
          ctaColorStrategy,
          surfaceElevation,
          styleId,
          layoutId,
          ...(deep ? details() : {}),
        },
      };
    }, input.depth === "anatomy");

    if (input.brandPrimaryHex) extracted.palette = swapBrand(extracted.palette, input.brandPrimaryHex);
    const styleContract = buildStyleContract(extracted);

    const cssVariables = generateExtractedCssVariables(extracted);
    const tailwindTheme = generateExtractedTailwindTheme(extracted);
    const detectedStack = detectProjectStack(input.projectDir, input.format ?? "auto");
    const tokenSnippet = buildStackTokenSnippet(detectedStack.format, cssVariables, tailwindTheme, {
      label: `Extracted (${targetUrl})`,
      bg: extracted.palette.bg,
      surface: extracted.palette.surface,
      ink: extracted.palette.ink,
      muted: extracted.palette.muted,
      border: extracted.palette.border,
      accent: extracted.palette.accent,
      displayFont: extracted.typography.displayFont,
      bodyFont: extracted.typography.bodyFont,
      monoFont: extracted.typography.monoFont ?? "ui-monospace",
      radiusMd: extracted.geometry.dominantRadius,
      containerMax: extracted.geometry.containerMaxWidth,
    });

    return {
      url: targetUrl,
      viewport,
      mode: extracted.mode,
      palette: extracted.palette,
      typography: extracted.typography,
      geometry: extracted.geometry,
      anatomy: extracted.anatomy,
      detectedStack,
      tokenSnippet,
      cssVariables,
      tailwindTheme,
      styleContract,
      ...(input.emitDesignMd ? { designMd: designDocument(extracted, styleContract) } : {}),
    };
  } finally {
    await browser.close();
  }
}
