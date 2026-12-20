import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import type { BrowserContext, Page } from "playwright";
import type { AestheticMetrics, ViewportSize } from "./types.js";

// Rasterize clipped DOM rectangles into independent masks. Overlapping text and media
// each count once in their own channel and only once against negative space.
function occupancy() {
  const width = Math.min(640, innerWidth);
  const height = Math.max(1, Math.round(innerHeight * width / innerWidth));
  const mask = new Uint8Array(width * height);
  function paint(rect: DOMRect, bit: number) {
    const x0 = Math.max(0, Math.round(rect.left * width / innerWidth));
    const y0 = Math.max(0, Math.round(rect.top * height / innerHeight));
    const x1 = Math.min(width, Math.round(rect.right * width / innerWidth));
    const y1 = Math.min(height, Math.round(rect.bottom * height / innerHeight));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) mask[y * width + x] |= bit;
    }
  }
  const range = document.createRange();
  for (const el of document.body.querySelectorAll("*")) {
    const rect = el.getBoundingClientRect();
    if (!rect.height || !rect.width || rect.top >= innerHeight || rect.bottom <= 0) continue;
    const css = getComputedStyle(el);
    if (css.visibility !== "visible" || !el.checkVisibility({ checkOpacity: true })) continue;
    if (el.matches("img, video, canvas, svg, iframe") || css.backgroundImage.includes("url(")) paint(rect, 1);
    if (el.matches("button, input, select, textarea, [role=button]")) paint(rect, 4);
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) paint(box, 2);
    }
  }
  let empty = 0, media = 0, text = 0;
  for (const cell of mask) {
    if (!cell) empty++;
    if (cell & 1) media++;
    if (cell & 2) text++;
  }
  return { whitespaceOccupancy: empty / mask.length, mediaAreaRatio: media / mask.length, textAreaRatio: text / mask.length };
}

// Decode in a separate blank document. The inspected site's scripts never receive the screenshot.
async function pixelMetrics(png: string) {
  const image = new Image();
  image.src = "data:image/png;base64," + png;
  await image.decode();
  const canvas = document.createElement("canvas");
  const w = canvas.width = 256, h = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const n = w * h, luminance = new Float64Array(n);
  let rg = 0, yb = 0, rg2 = 0, yb2 = 0, mean = 0;
  for (let i = 0; i < n; i++) {
    const r = pixels[4*i], g = pixels[4*i+1], b = pixels[4*i+2];
    const x = r - g, y = (r + g) / 2 - b;
    rg += x; yb += y; rg2 += x*x; yb2 += y*y;
    mean += luminance[i] = 0.2126*r + 0.7152*g + 0.0722*b;
  }
  mean /= n;
  const variance = (rg2 + yb2) / n - (rg*rg + yb*yb) / (n*n);
  const haslerColorfulness = Math.sqrt(Math.max(0, variance)) + 0.3 * Math.hypot(rg, yb) / n;

  // Contrast mass at 2x2, 4x4, and 8x8. Weight local imbalance by its share of total mass.
  let imbalance = 0;
  function mass(left: number, top: number, size: number): number {
    if (size === 32) {
      let sum = 0;
      for (let y = top; y < top + size; y++)
        for (let x = left; x < left + size; x++) sum += Math.abs(luminance[y*w+x] - mean);
      return sum;
    }
    const half = size / 2;
    const a = mass(left, top, half), b = mass(left + half, top, half);
    const c = mass(left, top + half, half), d = mass(left + half, top + half, half);
    imbalance += (Math.abs(a + b - c - d) + Math.abs(a + c - b - d)) / 2;
    return a + b + c + d;
  }
  const total = mass(0, 0, w);
  const jpeg = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/jpeg", 0.8));
  return {
    haslerColorfulness,
    quadtreeBalance: total > 1e-6 ? Math.max(0, 1 - imbalance / (3 * total)) : 1,
    jpegCompressionComplexity: (jpeg?.size ?? 0) / (3 * n),
  };
}

export async function measure(page: Page): Promise<AestheticMetrics> {
  const areas = await page.evaluate(occupancy);
  const shot = await page.screenshot({ type: "png", scale: "css" });
  const blank = await page.context().newPage();
  try {
    return { ...areas, ...await blank.evaluate(pixelMetrics, shot.toString("base64")) };
  } finally {
    await blank.close();
  }
}

// Inspect settled entrance fades even when network idle precedes a delayed reveal.
// Leave repeating effects, exit transitions and scroll-driven animations alone.
export async function settleEntrances(page: Page) {
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      const effect = animation.effect;
      if (!(effect instanceof KeyframeEffect) || animation.timeline !== document.timeline ||
          animation.playState !== "running" || animation.playbackRate <= 0) continue;
      const { iterations, direction } = effect.getTiming();
      if (iterations !== 1 || direction !== "normal") continue;
      const frames = effect.getKeyframes();
      if (frames[0]?.opacity === "0" && frames.at(-1)?.opacity === "1") animation.finish();
    }
  });
}

async function visit(context: BrowserContext, url: string, viewport: ViewportSize, timeout: number) {
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  await page.goto(url, { waitUntil: "load", timeout });
  await page.waitForLoadState("networkidle", { timeout: Math.min(timeout, 3000) }).catch(() => {});
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await settleEntrances(page);
  return page;
}

export async function compareReference(context: BrowserContext, url: string, viewport: ViewportSize, timeout: number, actual: AestheticMetrics) {
  const page = await visit(context, url, viewport, timeout);
  try {
    const reference = await measure(page);
    const deltas = { ...reference };
    for (const key of Object.keys(reference) as (keyof AestheticMetrics)[]) deltas[key] = actual[key] - reference[key];
    return deltas;
  } finally {
    await page.close();
  }
}

export async function captureAuditTiles(context: BrowserContext, url: string, timeout: number) {
  const directory = resolve(".art-director/audit");
  await mkdir(directory, { recursive: true });
  const paths: string[] = [];
  for (const mobile of [false, true]) {
    const size = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const page = await visit(context, url, size, timeout);
    try {
      for (const [name, fraction] of [["hero", 0], ["mid", 0.5], ["footer", 1]] as const) {
        if (mobile && fraction) break;
        await page.evaluate(async f => {
          window.scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * f, behavior: "instant" });
          await new Promise(requestAnimationFrame);
        }, fraction);
        const path = resolve(directory, (mobile ? "mobile-" : "desktop-") + name + ".png");
        await page.screenshot({ path, animations: "disabled", fullPage: false, scale: "css" });
        paths.push(path);
      }
    } finally {
      await page.close();
    }
  }
  return paths;
}
