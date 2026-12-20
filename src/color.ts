import type { ExtractedPalette } from "./types.js";

// D65 sRGB -> linear RGB -> OKLab, with hue in radians.
export function toOklch(hex: string) {
  if (!/^#[a-f\d]{6}$/i.test(hex)) throw new Error("Expected a #RRGGBB color");
  const [r, g, b] = [1, 3, 5].map(i => {
    const x = parseInt(hex.slice(i, i + 2), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708*r + 0.5363325363*g + 0.0514459929*b);
  const m = Math.cbrt(0.2119034982*r + 0.6806995451*g + 0.1073969566*b);
  const s = Math.cbrt(0.0883024619*r + 0.2817188376*g + 0.6299787005*b);
  const a = 1.9779984951*l - 2.428592205*m + 0.4505937099*s;
  const y = 0.0259040371*l + 0.7827717662*m - 0.808675766*s;
  return { l: 0.2104542553*l + 0.793617785*m - 0.0040720468*s, c: Math.hypot(a, y), h: Math.atan2(y, a) };
}

export function fromOklch({ l, c, h }: ReturnType<typeof toOklch>): string {
  const linear = (chroma: number) => {
    const a = chroma * Math.cos(h), b = chroma * Math.sin(h);
    const L = (l + 0.3963377774*a + 0.2158037573*b) ** 3;
    const M = (l - 0.1055613458*a - 0.0638541728*b) ** 3;
    const S = (l - 0.0894841775*a - 1.291485548*b) ** 3;
    return [
      4.0767416621*L - 3.3077115913*M + 0.2309699292*S,
      -1.2684380046*L + 2.6097574011*M - 0.3413193965*S,
      -0.0041960863*L - 0.7034186147*M + 1.707614701*S,
    ];
  };
  // Reduce chroma rather than clipping individual channels and shifting hue.
  let lo = 0, hi = c;
  const inGamut = (n: number) => linear(n).every(x => x >= -1e-6 && x <= 1.000001);
  if (inGamut(c)) lo = c;
  for (let i = 0; hi - lo > 1e-6 && i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(mid)) lo = mid;
    else hi = mid;
  }
  return "#" + linear(lo).map(x => {
    const v = x <= 0.0031308 ? 12.92*x : 1.055*x ** (1 / 2.4) - 0.055;
    return Math.round(255 * Math.max(0, Math.min(1, v))).toString(16).padStart(2, "0");
  }).join("").toUpperCase();
}

export function swapBrand(palette: ExtractedPalette, brand: string): ExtractedPalette {
  const source = toOklch(palette.accent), target = toOklch(brand);
  const result = { ...palette };
  for (const role of Object.keys(palette) as (keyof ExtractedPalette)[]) {
    const color = toOklch(palette[role]);
    if (color.c < 0.05 || source.c < 0.05 || target.c < 0.05) continue;
    result[role] = fromOklch({ ...color, h: color.h + target.h - source.h });
  }
  result.accent = brand.toUpperCase();
  return result;
}
