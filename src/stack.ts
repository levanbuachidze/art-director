import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { DetectedStack, TokenFormat } from "./types.js";

export interface RawTokenInput {
  label: string;
  bg: string;
  surface: string;
  surfaceAlt?: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accentFg?: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  radiusSm?: string;
  radiusMd: string;
  radiusLg?: string;
  containerMax: string;
}

export function detectProjectStack(
  projectDir?: string,
  requestedFormat: TokenFormat = "auto",
): DetectedStack {
  let framework: DetectedStack["framework"] = "plain";
  let detectedStyling: DetectedStack["styling"] = "css";
  const detectedFrom: string[] = [];

  if (projectDir) {
    const absDir = resolve(projectDir);
    const pkgPath = resolve(absDir, "package.json");

    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        detectedFrom.push("package.json");

        if (deps.next) framework = "next";
        else if (deps.astro) framework = "astro";
        else if (deps["@remix-run/react"] || deps["react-router"]) framework = "remix";
        else if (deps.vite) framework = "vite";

        const twVersion = deps.tailwindcss ?? "";
        if (
          deps["@tailwindcss/vite"] ||
          deps["@tailwindcss/postcss"] ||
          /(^|[~^>=<\s])4(\.|$)/.test(twVersion)
        ) {
          detectedStyling = "tailwind-v4";
        } else if (twVersion) {
          detectedStyling = "tailwind-v3";
        }
      } catch {
        // Ignore malformed package.json
      }
    }

    if (detectedStyling === "css") {
      const v3Configs = [
        "tailwind.config.js",
        "tailwind.config.ts",
        "tailwind.config.mjs",
        "tailwind.config.cjs",
      ];
      for (const cfg of v3Configs) {
        if (existsSync(resolve(absDir, cfg))) {
          detectedStyling = "tailwind-v3";
          detectedFrom.push(cfg);
          break;
        }
      }
    }
  }

  const format: DetectedStack["format"] =
    requestedFormat === "auto" ? detectedStyling : requestedFormat;

  return {
    framework,
    styling: detectedStyling,
    format,
    detectedFrom,
  };
}

export function formatTailwindV3Config(tokens: RawTokenInput): string {
  return [
    `// tailwind.config.js — ${tokens.label}`,
    `export default {`,
    `  theme: {`,
    `    extend: {`,
    `      colors: {`,
    `        bg: "${tokens.bg}",`,
    `        surface: "${tokens.surface}",`,
    ...(tokens.surfaceAlt ? [`        "surface-alt": "${tokens.surfaceAlt}",`] : []),
    `        ink: "${tokens.ink}",`,
    `        muted: "${tokens.muted}",`,
    `        border: "${tokens.border}",`,
    `        accent: "${tokens.accent}",`,
    ...(tokens.accentFg ? [`        "accent-fg": "${tokens.accentFg}",`] : []),
    `      },`,
    `      fontFamily: {`,
    `        display: ["${tokens.displayFont}", "system-ui", "sans-serif"],`,
    `        sans: ["${tokens.bodyFont}", "system-ui", "sans-serif"],`,
    `        mono: ["${tokens.monoFont}", "ui-monospace", "monospace"],`,
    `      },`,
    `      borderRadius: {`,
    ...(tokens.radiusSm ? [`        sm: "${tokens.radiusSm}",`] : []),
    `        DEFAULT: "${tokens.radiusMd}",`,
    ...(tokens.radiusLg ? [`        lg: "${tokens.radiusLg}",`] : []),
    `      },`,
    `      maxWidth: {`,
    `        container: "${tokens.containerMax}",`,
    `      },`,
    `    },`,
    `  },`,
    `};`,
  ].join("\n");
}

export function buildStackTokenSnippet(
  format: DetectedStack["format"],
  cssVariables: string,
  tailwindTheme: string,
  raw: RawTokenInput,
): string {
  if (format === "tailwind-v4") {
    return `${tailwindTheme}\n\n${cssVariables}`;
  }
  if (format === "tailwind-v3") {
    return `${formatTailwindV3Config(raw)}\n\n${cssVariables}`;
  }
  return cssVariables;
}
