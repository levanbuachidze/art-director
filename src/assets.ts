import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
export const assetSchema = z.object({
  kind: z.enum(["photo", "video", "brand_logo", "ui_icon", "art_brief"]),
  query: z.string().trim().min(1).max(500),
  aspectRatio: z.enum(["wide", "square", "portrait"]).optional(),
  iconFamily: z.enum(["lucide", "phosphor", "tabler"]).optional(),
  polarity: z.enum(["light", "dark", "both"]).optional(),
  downloadDir: z.string().min(1).optional(),
  count: z.number().int().min(1).max(6).optional(),
  paletteHex: z.union([hex, z.array(hex).min(1).max(12)]).optional(),
  allowNetwork: z.boolean().optional(),
});
export type AssetInput = z.infer<typeof assetSchema>;

interface Runtime {
  request?: typeof fetch;
  env?: NodeJS.ProcessEnv;
  now?: () => number;
}
const digest = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const ttl = 86_400_000;

async function boundedBody(response: Response, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty asset");
  let length = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new Error("Asset too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// Store metadata and bytes as one atomic entry. Keys and source URLs never enter filenames.
function client(runtime: Runtime, online: boolean) {
  const { request = fetch, now = Date.now, env = process.env } = runtime;
  const dir = env.ART_DIRECTOR_CACHE_DIR || join(homedir(), ".cache", "art-director", "assets");
  return async (url: string, limit = 2_000_000, auth?: string, track = false) => {
    const remote = new URL(url);
    if (remote.protocol !== "https:" || remote.username || remote.password ||
        (auth && remote.origin !== "https://api.unsplash.com")) throw new Error("Invalid asset URL");
    const path = join(dir, digest(url + "|" + (auth ?? "")));
    const entry = track ? undefined : await readFile(path).catch(() => undefined);
    const split = entry?.indexOf(10) ?? -1;
    let etag = "";
    let cached: Buffer | undefined;
    if (entry && split > 0) {
      const meta = JSON.parse(entry.toString("utf8", 0, split));
      cached = entry.subarray(split + 1);
      etag = meta.etag;
      if (now() - meta.time < ttl || !online) return cached;
    }
    if (!online) throw new Error("Offline cache miss");
    const headers: Record<string, string> = {};
    if (etag) headers["If-None-Match"] = etag;
    if (auth) headers.Authorization = "Client-ID " + auth;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await wait(150 * 2 ** (attempt - 1));
      const response = await request(url, {
        headers, redirect: "error", signal: AbortSignal.timeout(6000),
      }).catch(() => undefined);
      if (!response || response.status === 429 || response.status >= 500) {
        await response?.body?.cancel();
        if (track) break;
        continue;
      }
      if (!response.ok && !(response.status === 304 && cached)) {
        await response.body?.cancel();
        throw new Error("Provider rejected request");
      }
      const body = response.status === 304 ? cached! : await boundedBody(response, limit);
      if (!track) {
        const meta = { time: now(), etag: response.headers.get("etag") ?? (response.status === 304 ? etag : "") };
        const tmp = path + "." + randomUUID();
        await mkdir(dir, { recursive: true });
        await writeFile(tmp, Buffer.concat([Buffer.from(JSON.stringify(meta) + "\n"), body]), { mode: 0o600 });
        await rename(tmp, path);
      }
      return body;
    }
    throw new Error("Provider unavailable");
  };
}

function artPrompt(input: AssetInput) {
  const dark = input.polarity === "dark";
  const aspectRatio = input.aspectRatio ?? (["ui_icon", "brand_logo"].includes(input.kind) ? "square" : "wide");
  return {
    subject: input.query,
    lighting: dark ? "Directional rim light with detail in shadows" : "Diffused daylight and soft contact shadows",
    paletteHex: input.paletteHex ? [input.paletteHex].flat() : dark
      ? ["#0E1015", "#F8FAFC", "#2563EB"] : ["#FFFFFF", "#0F172A", "#2563EB"],
    materialTexture: "Natural surface detail and restrained grain",
    composition: aspectRatio === "wide" ? "Place the subject on the right third" : "Center the subject with crop-safe margins",
    negativeSpaceZone: aspectRatio === "wide" ? "left 40%" : "upper 25%",
    aspectRatio,
    avoid: ["embedded copy", "watermarks", "generic glass cubes", "invented or recolored logos"],
  };
}

function svgText(bytes: Buffer, icon = false) {
  let svg = bytes.toString("utf8").trim().replace(/^<\?xml[^>]*>\s*/i, "");
  if (!/^<svg\b[^>]*>[\s\S]*<\/svg>$/i.test(svg) ||
      /<(?:script|foreignObject|iframe|object|embed|html|!DOCTYPE)\b|\son\w+\s*=|javascript:|(?:href|src)\s*=\s*["'](?!#)/i.test(svg)) {
    throw new Error("Invalid SVG");
  }
  if (!icon) return svg;
  const root = svg.match(/^<svg\b[^>]*>/i)![0];
  const box = root.match(/\bviewBox\s*=\s*["']([^"']+)/i)?.[1] ??
    "0 0 " + ["width", "height"].map(k => root.match(new RegExp(k + "=[\"'](\\d+)"))?.[1] ?? "24").join(" ");
  const dims = box.trim().split(/[\s,]+/).map(Number);
  if (dims.length !== 4 || !dims.every(Number.isFinite) || dims[2] <= 0 || dims[3] <= 0) throw new Error("Invalid viewBox");
  const normalized = root.replace(/\sviewBox\s*=\s*["'][^"']*["']/i, "").slice(0, -1);
  svg = svg.replace(root, normalized + ' viewBox="' + dims.join(" ") + '"' +
    (/\bfill\s*=/i.test(root) ? "" : ' fill="currentColor"') + ">");
  return svg.replace(/\b(fill|stroke)\s*=\s*["'](?!none["']|transparent["'])[^"']+["']/gi, '$1="currentColor"');
}

const families = {
  lucide: { prefix: "lucide", spdx: "ISC" },
  phosphor: { prefix: "ph", spdx: "MIT" },
  tabler: { prefix: "tabler", spdx: "MIT" },
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
type Theme = "light" | "dark";
type Route = string | Partial<Record<Theme, string>>;
type Logo = { title: string; route: Route; wordmark?: Route; url?: string };
type Mark = { url: string; svg: string; localPath?: string };
type Marks = Partial<Record<Theme, Mark>>;
type Media = { url: string; source: string; creator: string; license: string; width?: number; height?: number };
type OpenImage = { url: string; foreign_landing_url: string; creator: string; license: string; width?: number; height?: number };
type PixabayHit = { pageURL: string; user: string; largeImageURL: string; imageWidth: number; imageHeight: number;
  videos?: Record<string, { url: string; width: number; height: number }> };
type UnsplashHit = { urls: { regular: string }; user: { name: string; links: { html: string } };
  links: { html: string; download_location: string } };

function mediaExtension(bytes: Buffer, video: boolean) {
  const prefix = bytes.subarray(0, 12).toString("hex");
  if (video) {
    if (bytes.toString("ascii", 4, 8) === "ftyp") return "mp4";
    if (prefix.startsWith("1a45dfa3")) return "webm";
  } else {
    if (prefix.startsWith("ffd8ff")) return "jpg";
    if (prefix.startsWith("89504e470d0a1a0a")) return "png";
    if (prefix.startsWith("52494646") && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
    if (prefix.startsWith("47494638")) return "gif";
  }
  throw new Error("Unrecognized media");
}

export async function sourceCommercialAssets(raw: AssetInput, runtime: Runtime = {}) {
  const input = assetSchema.parse(raw);
  const { kind, query, count = 1, allowNetwork = true, polarity = "both", iconFamily = "lucide" } = input;
  const artDirectionPrompt = artPrompt(input);
  const env = runtime.env ?? process.env;
  const get = client(runtime, allowNetwork);
  const assets: Array<Record<string, unknown>> = [];
  const warnings: string[] = [];
  const name = slug(query).slice(0, 64) || "asset";
  const json = async <T>(url: string, auth?: string): Promise<T> => JSON.parse((await get(url, undefined, auth)).toString("utf8"));
  async function save(bytes: Buffer, ext: string) {
    const dir = resolve(input.downloadDir || "public/assets");
    await mkdir(dir, { recursive: true });
    const file = join(dir, name + "-" + digest(bytes).slice(0, 16) + "." + ext);
    await writeFile(file, bytes, { flag: "wx" }).catch(async err => {
      if (err.code !== "EEXIST" || !(await readFile(file)).equals(bytes)) throw err;
    });
    return file;
  }
  async function mark(url: string, icon = false): Promise<Mark> {
    const svg = svgText(await get(url, 512_000), icon);
    return { url, svg, ...(input.downloadDir ? { localPath: await save(Buffer.from(svg), "svg") } : {}) };
  }
  async function variants(route?: Route): Promise<Marks> {
    const marks: Marks = {};
    for (const theme of ["light", "dark"] as const) {
      if (polarity !== "both" && polarity !== theme) continue;
      const url = typeof route === "string" ? route : route?.[theme];
      if (url) {
        const item = await mark(url).catch(() => undefined);
        if (item) marks[theme] = item;
      }
    }
    return marks;
  }
  async function attempt(provider: string, resolveAssets: () => Promise<void>) {
    if (assets.length >= count) return;
    try { await resolveAssets(); }
    catch { warnings.push(provider + " unavailable or returned an invalid response."); }
  }
  if (kind === "brand_logo") {
    await attempt("SVGL", async () => {
      const logos = await json<Logo[]>("https://api.svgl.app?search=" + encodeURIComponent(query));
      for (const logo of logos.filter(l => slug(l.title) === slug(query)).slice(0, count)) {
        const route = await variants(logo.route);
        const wordmark = await variants(logo.wordmark);
        if (Object.keys(route).length || Object.keys(wordmark).length) {
          assets.push({ provider: "svgl", title: logo.title, source: logo.url, route, wordmark,
            integrationContract: "preserve-official-mark", license: "Check brand usage guidelines" });
        }
      }
    });
  }
  if (kind === "ui_icon" || (kind === "brand_logo" && !assets.length)) {
    await attempt("Iconify", async () => {
      const icon = kind === "ui_icon";
      const { prefix, spdx } = icon ? families[iconFamily] : { prefix: "simple-icons", spdx: "CC0-1.0" };
      const id = icon ? name : name.replaceAll("-", "");
      const add = async (key: string) => {
        const item = await mark("https://api.iconify.design/" + prefix + "/" + key + ".svg", icon);
        assets.push({ provider: "iconify", family: icon ? iconFamily : prefix, id: prefix + ":" + key,
          license: spdx, spdx, ...item, integrationContract: icon ? "currentColor" : "preserve-official-mark" });
      };
      if (!icon) return add(id);
      // Prefer an exact match. Search may include aliases or results from other collections.
      await add(id).catch(() => undefined);
      if (assets.length >= count) return;
      const params = new URLSearchParams({ query, prefix, limit: "32" });
      const result = await json<{ icons: string[] }>("https://api.iconify.design/search?" + params);
      const keys = new Set(result.icons.filter(key => key.startsWith(prefix + ":")).map(key => key.slice(prefix.length + 1)));
      keys.delete(id);
      for (const key of [...keys].slice(0, count)) {
        if (/^[a-z0-9-]+$/.test(key)) await attempt("Iconify", () => add(key));
      }
    });
  }
  const video = kind === "video";
  const ratio = input.aspectRatio;
  async function download(provider: string, media: Media) {
    if (assets.length >= count || assets.some(a => a.source === media.source)) return;
    if (ratio && media.width && media.height) {
      const r = media.width / media.height;
      if (ratio !== (r > 1.1 ? "wide" : r < 0.9 ? "portrait" : "square")) return;
    }
    await attempt(provider, async () => {
      const bytes = await get(media.url, video ? 64_000_000 : 16_000_000);
      const localPath = await save(bytes, mediaExtension(bytes, video));
      assets.push({ provider, source: media.source, creator: media.creator, license: media.license,
        localPath, integrationContract: "download-to-public" });
    });
  }
  if (kind === "photo") {
    await attempt("Openverse", async () => {
      const params = new URLSearchParams({ q: query, license: "cc0,pdm", page_size: "10" });
      if (ratio) params.set("aspect_ratio", ratio === "wide" ? "wide" : ratio === "portrait" ? "tall" : "square");
      const page = await json<{ results: OpenImage[] }>("https://api.openverse.org/v1/images/?" + params);
      for (const img of page.results.slice(0, 10)) {
        if (["cc0", "pdm"].includes(img.license)) {
          await download("openverse", { ...img, source: img.foreign_landing_url || img.url });
        }
      }
    });
  }
  if ((video || kind === "photo") && env.PIXABAY_API_KEY) {
    await attempt("Pixabay", async () => {
      const params = new URLSearchParams({ key: env.PIXABAY_API_KEY!, q: query, safesearch: "true", per_page: "10" });
      if (!video) {
        params.set("image_type", "photo");
        if (ratio && ratio !== "square") params.set("orientation", ratio === "wide" ? "horizontal" : "vertical");
      }
      const url = "https://pixabay.com/api/" + (video ? "videos/" : "") + "?" + params;
      const page = await json<{ hits: PixabayHit[] }>(url);
      for (const hit of page.hits.slice(0, 10)) {
        const clip = hit.videos?.medium ?? hit.videos?.large ?? hit.videos?.small;
        if (video && !clip) continue;
        await download("pixabay", {
          url: clip?.url ?? hit.largeImageURL, width: clip?.width ?? hit.imageWidth, height: clip?.height ?? hit.imageHeight,
          creator: hit.user, source: hit.pageURL, license: "Pixabay Content License",
        });
      }
    });
  }
  if (kind === "photo" && env.UNSPLASH_ACCESS_KEY && allowNetwork) {
    await attempt("Unsplash", async () => {
      const params = new URLSearchParams({ query, per_page: String(count - assets.length) });
      if (ratio) params.set("orientation", ratio === "wide" ? "landscape" : ratio === "square" ? "squarish" : "portrait");
      const page = await json<{ results: UnsplashHit[] }>("https://api.unsplash.com/search/photos?" + params, env.UNSPLASH_ACCESS_KEY);
      const credit = (href: string) => {
        const link = new URL(href);
        link.searchParams.set("utm_source", "art_director");
        link.searchParams.set("utm_medium", "referral");
        return link.href;
      };
      for (const item of page.results.slice(0, count - assets.length)) {
        const { user, links, urls } = item;
        if (!urls.regular || !links.download_location) continue;
        const attribution = { photographer: user.name, profile: credit(user.links.html), unsplash: credit("https://unsplash.com/") };
        // Each returned selection needs a fresh tracking request, even on a search cache hit.
        await get(links.download_location, 64_000, env.UNSPLASH_ACCESS_KEY, true);
        assets.push({ provider: "unsplash", url: urls.regular, source: credit(links.html), attribution,
          license: "Unsplash License", integrationContract: "hotlink-with-utm-credit", downloadTriggered: true });
      }
    });
  }
  if (video && !env.PIXABAY_API_KEY) warnings.push("Video sourcing requires PIXABAY_API_KEY.");
  return {
    kind: assets.length ? kind : "art_brief", requestedKind: kind, assets, artDirectionPrompt,
    fallback: kind !== "art_brief" && !assets.length, warnings: [...new Set(warnings)],
  };
}
