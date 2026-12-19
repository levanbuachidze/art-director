import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import type {
  AuditIssue,
  CheckUiMetrics,
  CheckUiOptions,
  CheckUiResult,
} from "./types.js";

const DEFAULT_VIEWPORT = { width: 1440, height: 900 };
const DEFAULT_TIMEOUT_MS = 25000;

function normalizeTargetUrl(rawUrl: string): string {
  if (/^(https?|file):\/\//i.test(rawUrl)) {
    return rawUrl;
  }
  return pathToFileURL(resolve(rawUrl)).href;
}

interface RawDomAudit {
  issues: AuditIssue[];
  metrics: CheckUiMetrics;
}

export async function checkUi(options: CheckUiOptions): Promise<CheckUiResult> {
  const targetUrl = normalizeTargetUrl(options.url);
  const viewport = options.viewport ?? DEFAULT_VIEWPORT;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fullPage = options.fullPage ?? false;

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

    const rawAudit = await page.evaluate((): RawDomAudit => {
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

      const isVisible = (el: Element): boolean => {
        const style = window.getComputedStyle(el);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          parseFloat(style.opacity || "1") === 0
        ) {
          return false;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0.5 && r.height > 0.5;
      };

      const parseColor = (cssColor: string): Rgba | null => {
        const match = cssColor.match(
          /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i,
        );
        if (!match) return null;
        return {
          r: Number(match[1]),
          g: Number(match[2]),
          b: Number(match[3]),
          a: match[4] !== undefined ? Number(match[4]) : 1,
        };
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
        let base: Rgba = { r: 255, g: 255, b: 255, a: 1 };
        for (const layer of layers) {
          base = composite(layer, base);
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

      const contrastRatio = (fg: Rgba, bg: Rgba): number => {
        const blendedFg = fg.a < 1 ? composite(fg, bg) : fg;
        const l1 = relativeLuminance(blendedFg);
        const l2 = relativeLuminance(bg);
        const lighter = Math.max(l1, l2);
        const darker = Math.min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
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

      // 1. Horizontal Overflow
      const viewportW = window.innerWidth;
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
              rect: {
                x: Math.max(0, Math.round(r.left + window.scrollX)),
                y: Math.round(r.top + window.scrollY),
                width: Math.min(Math.round(r.width), Math.max(40, viewportW - Math.max(0, Math.round(r.left)) - 4)),
                height: Math.round(r.height),
              },
            });
          }
        }
      }

      // 2. Element Overlap Detection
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
        for (let j = i + 1; j < overlapCandidates.length && overlapCount < 5; j += 1) {
          const b = overlapCandidates[j];
          if (a.contains(b) || b.contains(a)) continue;
          if (reportedOverlapEls.has(a) && reportedOverlapEls.has(b)) continue;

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
            details: `${buildSelector(a)} collides with ${buildSelector(b)}.`,
            rect: {
              x: Math.round(ux),
              y: Math.round(uy),
              width: Math.round(uw),
              height: Math.round(uh),
            },
          });
        }
      }

      // 3. WCAG Color Contrast
      let contrastReported = 0;
      for (const el of allElements) {
        if (contrastReported >= 6) break;
        if (!hasDirectText(el)) continue;
        const style = window.getComputedStyle(el);
        if (style.backgroundImage && style.backgroundImage !== "none") continue;

        const fg = parseColor(style.color);
        if (!fg) continue;
        const bg = getEffectiveBg(el);
        if (!bg) continue;
        const ratio = contrastRatio(fg, bg);

        const fontSize = parseFloat(style.fontSize || "16");
        const fontWeight = parseInt(style.fontWeight || "400", 10);
        const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
        const threshold = isLargeText ? 3.0 : 4.5;

        if (ratio < threshold) {
          contrastReported += 1;
          issues.push({
            id: nextId("contrast"),
            severity: "error",
            category: "contrast",
            selector: buildSelector(el),
            message: `Low text contrast (${ratio.toFixed(2)}:1, requires >= ${threshold.toFixed(1)}:1)`,
            details: `Text "${(el.textContent ?? "").trim().slice(0, 48)}" fails WCAG AA.`,
            rect: toRect(el.getBoundingClientRect()),
          });
        }
      }

      // 4. Tap Target Size
      const interactiveEls = Array.from(
        document.querySelectorAll('a, button, input:not([type="hidden"]), select, [role="button"]'),
      ).filter(isVisible);

      let tapReported = 0;
      for (const el of interactiveEls) {
        if (tapReported >= 5) break;
        const r = el.getBoundingClientRect();
        if (r.width < 24 || r.height < 24) {
          tapReported += 1;
          issues.push({
            id: nextId("tap"),
            severity: "error",
            category: "tap-target",
            selector: buildSelector(el),
            message: `Undersized tap target (${Math.round(r.width)}x${Math.round(r.height)}px, min 24x24px)`,
            details: `Interactive control fails WCAG 2.2 Target Size Minimum (24x24px).`,
            rect: toRect(r),
          });
        } else if (r.width < 36 || r.height < 36) {
          tapReported += 1;
          issues.push({
            id: nextId("tap"),
            severity: "warning",
            category: "tap-target",
            selector: buildSelector(el),
            message: `Small tap target (${Math.round(r.width)}x${Math.round(r.height)}px, recommended >= 40x40px)`,
            details: `Increase padding to improve touch and pointer ergonomics.`,
            rect: toRect(r),
          });
        }
      }

      // 5. AI-Slop Aesthetic & Copy Detector
      let slopGradientReported = 0;
      for (const el of allElements) {
        if (slopGradientReported >= 2) break;
        const bgImg = window.getComputedStyle(el).backgroundImage;
        if (!bgImg || !bgImg.includes("gradient(")) continue;

        const rgbMatches = Array.from(
          bgImg.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/gi),
        );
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
            details: `Replace cliché purple gradient with a deliberate surface palette from pick_style.`,
            rect: toRect(el.getBoundingClientRect()),
          });
        }
      }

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
            message: `Generic AI cliché headline phrase ("${match[0]}")`,
            details: `Replace vague marketing filler with concrete product capabilities.`,
            rect: toRect(h.getBoundingClientRect()),
          });
          break;
        }
      }

      // 6. Media & Accessibility
      let brokenImages = 0;
      const imgs = Array.from(document.querySelectorAll("img"));
      for (const img of imgs) {
        if (img.complete && img.naturalWidth === 0) {
          brokenImages += 1;
          issues.push({
            id: nextId("media"),
            severity: "error",
            category: "media",
            selector: buildSelector(img),
            message: `Broken image (naturalWidth === 0)`,
            details: `src="${img.getAttribute("src") ?? ""}" failed to load.`,
            rect: isVisible(img) ? toRect(img.getBoundingClientRect()) : undefined,
          });
        } else if (!img.hasAttribute("alt") || img.getAttribute("alt")?.trim() === "") {
          issues.push({
            id: nextId("a11y"),
            severity: "warning",
            category: "accessibility",
            selector: buildSelector(img),
            message: `Image missing descriptive alt attribute`,
            details: `Add concise alt text or alt="" only if purely decorative with aria-hidden="true".`,
            rect: isVisible(img) ? toRect(img.getBoundingClientRect()) : undefined,
          });
        }
      }

      const h1s = Array.from(document.querySelectorAll("h1")).filter(isVisible);
      if (h1s.length === 0) {
        issues.push({
          id: nextId("a11y"),
          severity: "warning",
          category: "accessibility",
          selector: "body",
          message: `Page is missing a visible <h1> heading`,
          details: `Provide a single semantic <h1> to anchor page hierarchy.`,
        });
      }

      return {
        issues,
        metrics: {
          horizontalOverflowPx,
          fontFamilies: Array.from(fontSet).slice(0, 12),
          brokenImages,
          totalElementsChecked: allElements.length,
        },
      };
    });

    const errors = rawAudit.issues.filter((i) => i.severity === "error").length;
    const warnings = rawAudit.issues.filter((i) => i.severity === "warning").length;
    const score = Math.max(0, Math.min(100, 100 - errors * 15 - warnings * 5));
    const passed = errors === 0 && score >= 80;

    let resolvedScreenshotPath: string | undefined;

    if (options.screenshotPath) {
      resolvedScreenshotPath = resolve(options.screenshotPath);
      mkdirSync(dirname(resolvedScreenshotPath), { recursive: true });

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
            tag.textContent = `#${idx + 1} ${issue.category.toUpperCase()}`;
            const labelTop = issue.rect.y > 26 ? -22 : 2;
            const alignRight = issue.rect.x + 140 > window.innerWidth;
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
            `<div style="font-weight:700;letter-spacing:0.06em;margin-bottom:4px;color:#94A3B8;">ART-DIRECTOR AUDIT</div>`,
            `<div style="display:flex;gap:14px;align-items:baseline;">`,
            `  <span style="font-size:18px;font-weight:700;color:${scoreColor};">${score}/100</span>`,
            `  <span style="color:#FB7185;font-weight:600;">${errors} ERRORS</span>`,
            `  <span style="color:#FBBF24;font-weight:600;">${warnings} WARNINGS</span>`,
            `</div>`,
          ].join("");

          overlay.appendChild(hud);
          document.body.appendChild(overlay);
        },
        { issues: rawAudit.issues, score, errors, warnings },
      );

      await page.screenshot({
        path: resolvedScreenshotPath,
        fullPage,
      });

      await page.evaluate(() => {
        document.getElementById("__art_director_overlay__")?.remove();
      });
    }

    return {
      url: targetUrl,
      viewport,
      passed,
      score,
      summary: {
        errors,
        warnings,
        total: rawAudit.issues.length,
      },
      issues: rawAudit.issues,
      screenshotPath: resolvedScreenshotPath,
      metrics: rawAudit.metrics,
    };
  } finally {
    await browser.close();
  }
}
