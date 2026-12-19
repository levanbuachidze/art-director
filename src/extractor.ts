import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import type {
  ColorMode,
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
    scale: {
      h1: ExtractedTypographyRole | null;
      h2: ExtractedTypographyRole | null;
      body: ExtractedTypographyRole;
    };
  };
  geometry: ExtractedGeometry;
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

    const extracted = await page.evaluate((): RawExtractedData => {
      type Rgb = { r: number; g: number; b: number; a: number };

      const parseColor = (cssColor: string): Rgb | null => {
        const m = cssColor.match(
          /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i,
        );
        if (!m) return null;
        return {
          r: Math.round(Number(m[1])),
          g: Math.round(Number(m[2])),
          b: Math.round(Number(m[3])),
          a: m[4] !== undefined ? Number(m[4]) : 1,
        };
      };

      const toHex = (c: { r: number; g: number; b: number }): string => {
        const part = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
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

      const compositeOver = (fg: Rgb, bg: { r: number; g: number; b: number }): { r: number; g: number; b: number } => {
        const a = Math.max(0, Math.min(1, fg.a));
        return {
          r: Math.round(fg.r * a + bg.r * (1 - a)),
          g: Math.round(fg.g * a + bg.g * (1 - a)),
          b: Math.round(fg.b * a + bg.b * (1 - a)),
        };
      };

      type Bucket = { r: number; g: number; b: number; weight: number };

      const addColorToBuckets = (buckets: Bucket[], c: { r: number; g: number; b: number }, weight: number) => {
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
          parseFloat(style.opacity || "1") === 0
        ) {
          return false;
        }
        const rect = el.getBoundingClientRect();
        return rect.width > 0.5 && rect.height > 0.5;
      };

      const cleanFontName = (family: string): string => {
        const first = family.split(",")[0]?.replace(/["']/g, "").trim() ?? "system-ui";
        return first || "system-ui";
      };

      // Page background
      const bodyBgParsed = parseColor(window.getComputedStyle(document.body).backgroundColor);
      const htmlBgParsed = parseColor(window.getComputedStyle(document.documentElement).backgroundColor);
      let bgRgb = { r: 255, g: 255, b: 255 };
      if (bodyBgParsed && bodyBgParsed.a > 0.05) {
        bgRgb = compositeOver(bodyBgParsed, { r: 255, g: 255, b: 255 });
      } else if (htmlBgParsed && htmlBgParsed.a > 0.05) {
        bgRgb = compositeOver(htmlBgParsed, { r: 255, g: 255, b: 255 });
      }
      const mode: ColorMode = luminance(bgRgb) < 0.28 ? "dark" : "light";

      const visibleEls = Array.from(document.querySelectorAll("body *")).filter(isVisible);

      const surfaceBuckets: Bucket[] = [];
      const textBuckets: Bucket[] = [];
      const borderBuckets: Bucket[] = [];
      const accentBuckets: Bucket[] = [];
      const radiusCounts = new Map<string, number>();
      const containerWidths: number[] = [];

      let borderCount = 0;
      let shadowCount = 0;

      for (const el of visibleEls) {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const tag = el.tagName.toLowerCase();
        const isInteractive = tag === "button" || tag === "a" || el.getAttribute("role") === "button";

        // Background / surface / accent
        const bg = parseColor(style.backgroundColor);
        if (bg && bg.a > 0.15) {
          const flat = compositeOver(bg, bgRgb);
          const distFromBg = colorDist(flat, bgRgb);
          const sat = saturation(flat);
          if (isInteractive && distFromBg > 20) {
            addColorToBuckets(accentBuckets, flat, sat >= 25 ? 8 : 2);
          } else if (!isInteractive && rect.width >= 100 && rect.height >= 40 && distFromBg > 8) {
            const areaWeight = Math.min(12, Math.max(1, Math.round((rect.width * rect.height) / 25000)));
            addColorToBuckets(surfaceBuckets, flat, areaWeight);
          }
          if (sat >= 35 && distFromBg > 25 && rect.width < window.innerWidth * 0.6) {
            addColorToBuckets(accentBuckets, flat, isInteractive ? 10 : 3);
          }
        }

        // Direct text color
        let hasText = false;
        let textLen = 0;
        for (const node of Array.from(el.childNodes)) {
          if (node.nodeType === Node.TEXT_NODE) {
            const len = (node.textContent ?? "").trim().length;
            if (len > 0) {
              hasText = true;
              textLen += len;
            }
          }
        }
        if (hasText) {
          const fg = parseColor(style.color);
          if (fg && fg.a > 0.2) {
            const flatFg = compositeOver(fg, bgRgb);
            const sat = saturation(flatFg);
            if (isInteractive && sat >= 30 && colorDist(flatFg, bgRgb) > 35) {
              addColorToBuckets(accentBuckets, flatFg, 4);
            } else {
              const weight = Math.min(20, Math.max(1, Math.ceil(textLen / 12)));
              addColorToBuckets(textBuckets, flatFg, weight);
            }
          }
        }

        // Borders & Shadows (only inspect sides with width > 0 and non-none style)
        const borderSides: Array<[number, string, string]> = [
          [parseFloat(style.borderTopWidth) || 0, style.borderTopStyle, style.borderTopColor],
          [parseFloat(style.borderRightWidth) || 0, style.borderRightStyle, style.borderRightColor],
          [parseFloat(style.borderBottomWidth) || 0, style.borderBottomStyle, style.borderBottomColor],
          [parseFloat(style.borderLeftWidth) || 0, style.borderLeftStyle, style.borderLeftColor],
        ];
        const activeBorderSide = borderSides.find(([w, s]) => w > 0 && s !== "none");
        const bw = activeBorderSide ? activeBorderSide[0] : 0;
        if (activeBorderSide) {
          borderCount += 1;
          const bc = parseColor(activeBorderSide[2]);
          if (bc && bc.a > 0.08) {
            const flatBc = compositeOver(bc, bgRgb);
            if (colorDist(flatBc, bgRgb) > 6) {
              addColorToBuckets(borderBuckets, flatBc, 2);
            }
          }
        }

        if (style.boxShadow && style.boxShadow !== "none" && rect.width >= 60 && rect.height >= 28) {
          shadowCount += 1;
        }

        // Border radius (sample buttons, cards, and 4-sided bordered panels — exclude 1-sided hairline dividers)
        const hasFullBoxBorder =
          (parseFloat(style.borderTopWidth) || 0) > 0 &&
          (parseFloat(style.borderRightWidth) || 0) > 0 &&
          (parseFloat(style.borderBottomWidth) || 0) > 0 &&
          (parseFloat(style.borderLeftWidth) || 0) > 0;
        const hasDistinctFill =
          bg !== null &&
          bg.a > 0.15 &&
          colorDist(compositeOver(bg, bgRgb), bgRgb) > 8 &&
          rect.width < window.innerWidth - 32;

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

        // Container max-width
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
        const satScoreA = a.weight * (saturation(a) >= 25 ? 2.2 : 1);
        const satScoreB = b.weight * (saturation(b) >= 25 ? 2.2 : 1);
        return satScoreB - satScoreA;
      });

      const bgLum = luminance(bgRgb);
      const contrastWithBg = (c: { r: number; g: number; b: number }) => {
        const l = luminance(c);
        return (Math.max(l, bgLum) + 0.05) / (Math.min(l, bgLum) + 0.05);
      };

      // Primary ink: highest-contrast neutral/primary text bucket (prefer heading/high-contrast ink over muted body copy)
      const viableInkBuckets = textBuckets.filter((b) => contrastWithBg(b) >= 4.5 && saturation(b) < 45);
      const inkCandidate =
        (viableInkBuckets.length > 0
          ? [...viableInkBuckets].sort((a, b) => contrastWithBg(b) - contrastWithBg(a))[0]
          : textBuckets.find((b) => contrastWithBg(b) >= 4.5)) ??
        textBuckets[0] ??
        (mode === "dark" ? { r: 241, g: 245, b: 249, weight: 1 } : { r: 15, g: 23, b: 42, weight: 1 });

      // Muted text: distinct from ink with lower contrast than primary ink
      const mutedCandidate =
        textBuckets.find(
          (b) =>
            colorDist(b, inkCandidate) > 25 &&
            contrastWithBg(b) >= 2.2 &&
            contrastWithBg(b) < contrastWithBg(inkCandidate) - 0.5,
        ) ??
        textBuckets.find((b) => colorDist(b, inkCandidate) > 20) ??
        (mode === "dark" ? { r: 148, g: 163, b: 184, weight: 1 } : { r: 100, g: 116, b: 139, weight: 1 });

      const surfaceCandidate =
        surfaceBuckets[0] ??
        (mode === "dark"
          ? { r: Math.min(255, bgRgb.r + 12), g: Math.min(255, bgRgb.g + 14), b: Math.min(255, bgRgb.b + 18), weight: 1 }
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
          fontFamily: cleanFontName(s.fontFamily),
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
        fontFamily: cleanFontName(window.getComputedStyle(document.body).fontFamily),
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
          displayFont: h1Role?.fontFamily ?? h2Role?.fontFamily ?? bodyRole.fontFamily,
          bodyFont: bodyRole.fontFamily,
          monoFont: monoRole?.fontFamily ?? null,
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
      };
    });

    return {
      url: targetUrl,
      viewport,
      mode: extracted.mode,
      palette: extracted.palette,
      typography: extracted.typography,
      geometry: extracted.geometry,
      cssVariables: generateExtractedCssVariables(extracted),
      tailwindTheme: generateExtractedTailwindTheme(extracted),
      styleContract: buildStyleContract(extracted),
    };
  } finally {
    await browser.close();
  }
}
