#!/usr/bin/env node
import { runHook } from "./hook.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { InitTarget } from "./init.js";
import type { AssetInput } from "./assets.js";
import type { DirectionOptions, ColorMode, ExtractViewportPreset, TokenFormat, ViewportPreset } from "./types.js";

// Keep the stdin hook path independent of Playwright, Zod and MCP startup.
if (process.argv[2] === "--hook-lint") process.exit(runHook());

const { runInit } = await import("./init.js");
const { checkUi } = await import("./checker.js");
const { extractStyle } = await import("./extractor.js");
const { getCraftKit, getCreativeBrief, getLayout, pickStyle } = await import("./picker.js");
const { assetSchema, sourceCommercialAssets } = await import("./assets.js");
const { blockNames, getSectionBlock } = await import("./registry.js");
const { z } = await import("zod");

const directionSchema = {
  motionMode: z.enum(["click-only", "tactile"]).optional().describe("Click-only keeps idle views still and allows explicit activation, tabs, modal and inspection states."),
  accentMode: z.enum(["brand", "ink", "prismatic"]).optional().describe("Prismatic opts in to one primary CTA or 1px border only."),
};

function parseCliArgs(argv: string[]): DirectionOptions & {
  assetInput?: AssetInput;
  hooks?: boolean;
  depth?: "tokens" | "anatomy";
  brandPrimaryHex?: string;
  designPath?: string;
  referenceUrl?: string;
  captureTiles?: boolean;
  includeImages?: boolean;
  mode: "assets" | "mcp" | "check" | "extract" | "craft-kit" | "brief" | "init" | "help";
  url?: string;
  query?: string;
  domain?: string;
  tone?: string;
  polarity?: ColorMode;
  out?: string;
  cleanOut?: string;
  annotate?: boolean;
  styleId?: string;
  width?: number;
  height?: number;
  viewportPreset?: ViewportPreset;
  extractViewport?: ExtractViewportPreset;
  format?: TokenFormat;
  projectDir?: string;
  target?: InitTarget;
  dryRun?: boolean;
  fullPage?: boolean;
  json?: boolean;
  compact?: boolean;
} {
  if (argv.includes("--help") || argv.includes("-h")) {
    return { mode: "help" };
  }

  const getFlagValue = (flag: string): string | undefined => {
    const idx = argv.indexOf(flag);
    return idx !== -1 && idx + 1 < argv.length && !argv[idx + 1].startsWith("--") ? argv[idx + 1] : undefined;
  };

  const direction = {
    motionMode: directionSchema.motionMode.parse(getFlagValue("--motion-mode")),
    accentMode: directionSchema.accentMode.parse(getFlagValue("--accent-mode")),
  };

  if (argv.includes("--assets")) {
    const first = getFlagValue("--assets");
    const explicitKind = getFlagValue("--kind");
    const kind = explicitKind ?? first;
    const query = getFlagValue("--query") ?? (explicitKind ? first : argv[argv.indexOf("--assets") + 2]);
    const palette = getFlagValue("--palette-hex") ?? getFlagValue("--palette");
    return {
      mode: "assets", compact: argv.includes("--compact"),
      assetInput: assetSchema.parse({
        kind, query: query?.startsWith("--") ? undefined : query,
        polarity: getFlagValue("--polarity"), iconFamily: getFlagValue("--icon-family"),
        downloadDir: getFlagValue("--download-dir"), aspectRatio: getFlagValue("--aspect-ratio"),
        count: argv.includes("--count") ? Number(getFlagValue("--count")) : undefined,
        paletteHex: palette?.split(",").map(s => s.trim()),
        allowNetwork: !argv.includes("--offline") && !argv.includes("--no-network"),
      }),
    };
  }

  if (argv[0] === "init" || argv.includes("--init")) {
    const targetRaw = getFlagValue("--target");
    const target: InitTarget =
      targetRaw === "claude" || targetRaw === "codex" || targetRaw === "antigravity" || targetRaw === "all"
        ? targetRaw
        : "all";

    return {
      mode: "init",
      hooks: argv.includes("--hooks"),
      target,
      projectDir: getFlagValue("--dir"),
      dryRun: argv.includes("--dry-run"),
      json: argv.includes("--json"),
      compact: argv.includes("--compact"),
    };
  }

  const formatRaw = getFlagValue("--format");
  const format: TokenFormat | undefined =
    formatRaw === "css" || formatRaw === "tailwind-v4" || formatRaw === "tailwind-v3" || formatRaw === "auto"
      ? formatRaw
      : undefined;

  const extractIdx = argv.indexOf("--extract");
  if (extractIdx !== -1) {
    const vpRaw = getFlagValue("--viewport");
    const extractViewport: ExtractViewportPreset | undefined =
      vpRaw === "mobile" ? "mobile" : vpRaw === "desktop" ? "desktop" : undefined;

    return {
      mode: "extract",
      depth: z.enum(["tokens", "anatomy"]).optional().parse(getFlagValue("--depth")),
      brandPrimaryHex: getFlagValue("--brand-primary"),
      designPath: argv.includes("--design-md") ? getFlagValue("--design-md") ?? resolve(getFlagValue("--dir") ?? ".", "DESIGN.md") : undefined,
      url: argv[extractIdx + 1],
      extractViewport,
      format,
      projectDir: getFlagValue("--dir"),
      json: argv.includes("--json"),
      compact: argv.includes("--compact"),
    };
  }

  const briefIdx = argv.indexOf("--brief");
  if (briefIdx !== -1) {
    const polRaw = getFlagValue("--polarity");
    const polarity: ColorMode | undefined =
      polRaw === "dark" ? "dark" : polRaw === "light" ? "light" : undefined;

    return {
      ...direction,
      mode: "brief",
      query: argv[briefIdx + 1],
      domain: getFlagValue("--domain"),
      tone: getFlagValue("--tone"),
      polarity,
      json: argv.includes("--json"),
      compact: argv.includes("--compact"),
    };
  }

  const craftIdx = argv.indexOf("--craft-kit");
  if (craftIdx !== -1) {
    const polRaw = getFlagValue("--polarity");
    const polarity: ColorMode | undefined =
      polRaw === "dark" ? "dark" : polRaw === "light" ? "light" : undefined;

    return {
      ...direction,
      mode: "craft-kit",
      query: argv[craftIdx + 1],
      polarity,
      styleId: getFlagValue("--style"),
      json: argv.includes("--json"),
      compact: argv.includes("--compact"),
    };
  }

  const checkIdx = argv.indexOf("--check");
  if (checkIdx !== -1) {
    const widthRaw = getFlagValue("--width");
    const heightRaw = getFlagValue("--height");
    const vpRaw = getFlagValue("--viewport");
    const viewportPreset: ViewportPreset | undefined =
      vpRaw === "desktop" || vpRaw === "tablet" || vpRaw === "mobile" ? vpRaw : undefined;

    return {
      ...direction,
      mode: "check",
      referenceUrl: getFlagValue("--reference-url") ?? getFlagValue("--reference"),
      captureTiles: argv.includes("--capture-tiles"),
      includeImages: argv.includes("--include-images"),
      url: argv[checkIdx + 1],
      out: getFlagValue("--out"),
      cleanOut: getFlagValue("--clean-out"),
      annotate: argv.includes("--no-annotate") || argv.includes("--clean") ? false : true,
      styleId: getFlagValue("--style"),
      width: widthRaw ? Number(widthRaw) : undefined,
      height: heightRaw ? Number(heightRaw) : undefined,
      viewportPreset,
      fullPage: argv.includes("--full-page"),
      json: argv.includes("--json"),
      compact: argv.includes("--compact"),
    };
  }

  return { mode: "mcp" };
}

function serializeJson(value: unknown, compact?: boolean): string {
  return compact ? JSON.stringify(value) : JSON.stringify(value, null, 2);
}

function runCliInit(args: ReturnType<typeof parseCliArgs>): void {
  const result = runInit({
    target: args.target,
    projectDir: args.projectDir,
    dryRun: args.dryRun,
    hooks: args.hooks,
  });

  if (args.json) {
    process.stdout.write(`${serializeJson(result, args.compact)}\n`);
  } else {
    const modeLabel = result.dryRun ? " (dry-run)" : "";
    const lines: string[] = [
      `art-director init${modeLabel}`,
      `Target: ${result.target} | Dir: ${result.projectDir}`,
      ...result.actions.map((a) => `  [${a.action.toUpperCase()}] ${a.path} — ${a.reason}`),
      "",
      "MCP Setup:",
      result.mcpHint,
    ];
    process.stdout.write(`${lines.join("\n")}\n`);
  }
  process.exit(0);
}

async function runCliCheck(args: ReturnType<typeof parseCliArgs>): Promise<void> {
  if (!args.url || args.url.startsWith("--")) {
    process.stderr.write(
      "Usage: art-director --check <url|file> [--style <id>] [--viewport desktop|tablet|mobile] [--out <screenshot.png>] [--json] [--compact]\n",
    );
    process.exit(2);
  }

  const result = await checkUi({
    url: args.url,
    viewport:
      args.width && args.height ? { width: args.width, height: args.height } : undefined,
    viewportPreset: args.viewportPreset,
    screenshotPath: args.out,
    cleanScreenshotPath: args.cleanOut,
    annotate: args.annotate,
    fullPage: args.fullPage,
    motionMode: args.motionMode, accentMode: args.accentMode,
    styleId: args.styleId,
    referenceUrl: args.referenceUrl, captureTiles: args.captureTiles, includeImages: args.includeImages,
  });

  if (!args.json && (result.tiles || result.referenceDeltas)) {
    process.stdout.write(serializeJson({ tiles: result.tiles, referenceDeltas: result.referenceDeltas, visionNote: result.visionNote }) + "\n");
  }
  if (args.json) {
    const payload = args.compact
      ? {
          url: result.url,
          passed: result.passed,
          score: result.score,
          hygieneLabel: result.hygieneLabel,
          summary: result.summary,
          metrics: result.metrics, referenceDeltas: result.referenceDeltas, tiles: result.tiles, visionNote: result.visionNote,
          diff: result.diff,
          issues: result.issues.map((i) => ({
            severity: i.severity,
            category: i.category,
            selector: i.selector,
            message: i.message,
            ...(i.count && i.count > 1 ? { count: i.count } : {}),
            suggestedFix: i.suggestedFix,
          })),
          visualCritiqueChecklist: result.visualCritiqueChecklist,
          critiqueReminder: result.critiqueReminder,
        }
      : result;
    process.stdout.write(`${serializeJson(payload, args.compact)}\n`);
  } else if (args.compact) {
    const status = result.passed ? "HYGIENE PASS (NOT art-direction approval)" : "HYGIENE FAIL";
    const summaryLine = `Technical Hygiene: ${result.score}/100 (${status}) (${result.summary.errors}E/${result.summary.warnings}W) ${result.url}`;
    const issueLines = result.issues.map((i) => {
      const countSuffix = i.count && i.count > 1 ? ` (x${i.count})` : "";
      return `- [${i.severity[0].toUpperCase()}:${i.category}] ${i.selector}${countSuffix}: ${i.message} -> ${i.suggestedFix}`;
    });
    process.stdout.write(`${[summaryLine, ...issueLines].join("\n")}\n`);
  } else {
    const lines: string[] = [
      `art-director UI Audit`,
      `Target:            ${result.url}`,
      `Viewport:          ${result.viewport.width}x${result.viewport.height}`,
      `Technical Hygiene: ${result.score}/100 (${result.passed ? "HYGIENE PASS — NOT art-direction approval" : "HYGIENE FAIL"})`,
      `Issues:            ${result.summary.errors} errors, ${result.summary.warnings} warnings`,
    ];

    if (result.diff) {
      const sign = result.diff.scoreDelta >= 0 ? "+" : "";
      lines.push(
        `Diff:     ${sign}${result.diff.scoreDelta} pts | fixed=${result.diff.fixedCount} | regressions=${result.diff.newRegressions.length} | remaining=${result.diff.remainingCount}`,
      );
    }

    if (result.cleanScreenshotPath) {
      lines.push(`Clean:    ${result.cleanScreenshotPath}`);
    }
    if (result.screenshotPath) {
      lines.push(`${args.annotate === false ? "Preview" : "Redline"}:  ${result.screenshotPath}`);
    }

    if (result.issues.length > 0) {
      lines.push("");
      result.issues.forEach((issue, index) => {
        const countSuffix = issue.count && issue.count > 1 ? ` (x${issue.count})` : "";
        lines.push(
          `  #${index + 1} [${issue.severity.toUpperCase()}] [${issue.category}] ${issue.selector}${countSuffix}: ${issue.message}`,
        );
        lines.push(`      Fix: ${issue.suggestedFix}`);
      });
    }

    lines.push("", `Critique: ${result.critiqueReminder}`);
    process.stdout.write(`${lines.join("\n")}\n`);
  }

  process.exit(result.passed ? 0 : 1);
}

async function runCliExtract(args: ReturnType<typeof parseCliArgs>): Promise<void> {
  if (!args.url || args.url.startsWith("--")) {
    process.stderr.write(
      "Usage: art-director --extract <url|file> [--viewport desktop|mobile] [--format auto|css|tailwind-v4|tailwind-v3] [--dir <path>] [--json] [--compact]\n",
    );
    process.exit(2);
  }

  const result = await extractStyle({
    depth: args.depth, brandPrimaryHex: args.brandPrimaryHex, emitDesignMd: !!args.designPath,
    url: args.url,
    viewport: args.extractViewport,
    format: args.format,
    projectDir: args.projectDir,
  });
  if (args.designPath && result.designMd) {
    mkdirSync(dirname(resolve(args.designPath)), { recursive: true });
    writeFileSync(args.designPath, result.designMd);
  }

  if (args.json) {
    const payload = args.compact
      ? {
          url: result.url,
          mode: result.mode,
          palette: result.palette,
          typography: {
            displayFont: result.typography.displayFont,
            bodyFont: result.typography.bodyFont,
            monoFont: result.typography.monoFont,
          },
          geometry: result.geometry,
          anatomy: result.anatomy,
          designMd: result.designMd,
          detectedStack: result.detectedStack,
          tokenSnippet: result.tokenSnippet,
          styleContract: result.styleContract,
        }
      : result;
    process.stdout.write(`${serializeJson(payload, args.compact)}\n`);
  } else if (args.compact) {
    process.stdout.write(
      [
        `${result.mode} | bg=${result.palette.bg} surface=${result.palette.surface} ink=${result.palette.ink} muted=${result.palette.muted} border=${result.palette.border} accent=${result.palette.accent} | radius=${result.geometry.dominantRadius} | preset=${result.anatomy.styleId} | format=${result.detectedStack.format}`,
        result.tokenSnippet,
      ].join("\n") + "\n",
    );
  } else {
    const lines: string[] = [
      `art-director Style Extraction`,
      `Target:   ${result.url}`,
      `Viewport: ${result.viewport.width}x${result.viewport.height} (${result.mode})`,
      `Stack:    ${result.detectedStack.framework} / ${result.detectedStack.format}`,
      `Palette:  bg=${result.palette.bg} surface=${result.palette.surface} ink=${result.palette.ink} muted=${result.palette.muted} border=${result.palette.border} accent=${result.palette.accent}`,
      `Fonts:    display="${result.typography.displayFont}" body="${result.typography.bodyFont}" mono="${result.typography.monoFont ?? "none"}"`,
      `Geometry: radius=${result.geometry.dominantRadius} surface=${result.geometry.surfaceTreatment} maxWidth=${result.geometry.containerMaxWidth}`,
      `Anatomy:  photoHero=${result.anatomy.hasPhotographicHero} darkBand=${result.anatomy.hasDarkContrastBand} dropdownNav=${result.anatomy.hasDropdownNav} cta=${result.anatomy.ctaColorStrategy} elevation=${result.anatomy.surfaceElevation} -> ${result.anatomy.styleId} / ${result.anatomy.layoutId}`,
      "",
      result.tokenSnippet,
      "",
      "Style Contract:",
      ...result.styleContract.map((rule, idx) => `  ${idx + 1}. ${rule}`),
    ];
    process.stdout.write(`${lines.join("\n")}\n`);
  }

  process.exit(0);
}

function runCliCraftKit(args: ReturnType<typeof parseCliArgs>): void {
  if (!args.query || args.query.startsWith("--")) {
    process.stderr.write(
      'Usage: art-director --craft-kit "<query>" [--polarity light|dark] [--style <id>] [--json] [--compact]\n',
    );
    process.exit(2);
  }

  const result = getCraftKit({
    query: args.query,
    polarity: args.polarity,
    motionMode: args.motionMode, accentMode: args.accentMode,
    styleId: args.styleId,
  });

  if (args.json) {
    const payload = args.compact
      ? {
          query: result.query,
          polarity: result.polarity,
          motionMode: result.motionMode, motionRule: result.motionRule,
          accentMode: result.accentMode, accentRule: result.accentRule,
          heroArtifact: result.heroArtifact,
          totalSelected: result.totalSelected,
          recommended: result.recommended.map((lib) => ({
            id: lib.id,
            name: lib.name,
            role: lib.role,
            url: lib.url,
            summary: lib.summary,
          })),
          installCommands: result.installCommands,
          tsxPrimitives: result.tsxPrimitives,
          mediaBlueprint: result.mediaBlueprint,
          craftBudget: result.craftBudget,
          recipes: result.recipes,
        }
      : result;
    process.stdout.write(`${serializeJson(payload, args.compact)}\n`);
  } else if (args.compact) {
    const header = `craft-kit (${result.polarity}, ${result.totalSelected} picks, maxAmbient=${result.craftBudget.maxAmbientEffects}): ${result.query}`;
    const picks = result.recommended.map(
      (lib) => `- [${lib.role}] ${lib.name} (${lib.url}): ${lib.summary}`,
    );
    const installLine = `Install: ${result.installCommands.join(" ; ")}`;
    const primLine = `TSX Primitives: ${Object.keys(result.tsxPrimitives).join(", ")} (pass --json to copy snippets)`;
    process.stdout.write(`${[header, result.heroArtifact.name, result.motionRule, result.accentRule, ...picks, installLine, primLine].join("\n")}\n`);
  } else {
    const lines: string[] = [
      `art-director Craft Kit`,
      `Query:    ${result.query}`,
      `Hero artifact: ${result.heroArtifact.name}. ${result.heroArtifact.proof}`,
      result.motionRule, result.accentRule,
      `Polarity: ${result.polarity}${result.styleId ? ` (style: ${result.styleId})` : ""}`,
      `Budget:   maxAmbientEffects=${result.craftBudget.maxAmbientEffects} | maxInteractiveShowcases=${result.craftBudget.maxInteractiveShowcases} | maxAccentColors=${result.craftBudget.maxAccentColors}`,
      "",
      `Recommended (${result.totalSelected} libraries — never stack all effects):`,
      ...result.recommended.map(
        (lib) => `  - [${lib.roleLabel}] ${lib.name} (${lib.url}) — ${lib.summary}`,
      ),
      "",
      `Install Commands:`,
      ...result.installCommands.map((cmd) => `  ${cmd}`),
      "",
      `Drop-In TSX Primitives Included (${Object.keys(result.tsxPrimitives).join(", ")}): run with --json to output full copy-ready snippets.`,
      "",
      `Sound Policy: ${result.craftBudget.soundPolicy}`,
      `Banned Combinations:`,
      ...result.craftBudget.bannedCombinations.map((rule) => `  - ${rule}`),
    ];
    process.stdout.write(`${lines.join("\n")}\n`);
  }

  process.exit(0);
}

function runCliBrief(args: ReturnType<typeof parseCliArgs>): void {
  if (!args.query || args.query.startsWith("--")) {
    process.stderr.write(
      'Usage: art-director --brief "<query>" [--domain <domain>] [--tone <tone>] [--polarity light|dark] [--json] [--compact]\n',
    );
    process.exit(2);
  }

  const result = getCreativeBrief({
    motionMode: args.motionMode, accentMode: args.accentMode,
    query: args.query,
    domain: args.domain,
    tone: args.tone,
    polarity: args.polarity,
  });

  if (args.json) {
    process.stdout.write(`${serializeJson(result, args.compact)}\n`);
  } else if (args.compact) {
    const lines: string[] = [
      `creative-brief (track=${result.track} | ${result.matchedDomain} | ${result.recommendedPolarity} | arc=${result.narrativeArc.id} | voice=${result.copyDirection.voiceArchetype}): ${result.query}`,
      `Hero artifact: ${result.heroArtifact.name}. ${result.heroArtifact.proof}`,
      result.motionRule, result.accentRule,
      `Visual medium: ${result.visualDirection.mediumName}`,
      `Typography: ${result.recommendedTypographyPairing}`,
      `Styles: ${result.recommendedStyleIds.join(", ")} | Layout: ${result.recommendedLayoutId}`,
      `Omitted cliches: ${result.narrativeArc.explicitlyOmittedCliches.join(" ; ")}`,
    ];
    process.stdout.write(`${lines.join("\n")}\n`);
  } else {
    const lines: string[] = [
      `art-director Creative Brief`,
      `Query:       ${result.query}`,
      `Track:       ${result.track}`,
      `Domain:      ${result.matchedDomain} (${result.recommendedPolarity})`,
      `Narrative:   ${result.narrativeArc.name} [${result.narrativeArc.id}]`,
      `Voice:       ${result.copyDirection.voiceArchetype}`,
      `Hero artifact: ${result.heroArtifact.name}. ${result.heroArtifact.proof}`,
      result.motionRule, result.accentRule,
      `Visual:      ${result.visualDirection.mediumName}`,
      `Typography:  ${result.recommendedTypographyPairing}`,
      `Styles:      ${result.recommendedStyleIds.join(", ")}`,
      "",
      `Section Sequence:`,
      ...result.narrativeArc.sectionSequence.map((s, idx) => `  ${idx + 1}. ${s}`),
      "",
      `Banned Generic 3D Renders:`,
      ...result.bannedVisualCliches.map((b) => `  - ${b}`),
      "",
      `Anti-AI Copy Laws:`,
      `  - ${result.copyDirection.headlineCadenceRule}`,
      `  - ${result.copyDirection.specificityRule}`,
    ];
    process.stdout.write(`${lines.join("\n")}\n`);
  }

  process.exit(0);
}

async function startMcpServer(): Promise<void> {
  const { McpServer } = await import("@modelcontextprotocol/sdk/server/mcp.js");
  const { StdioServerTransport } = await import("@modelcontextprotocol/sdk/server/stdio.js");
  const server = new McpServer({
    name: "art-director",
    version: "3.1.0",
  });

  server.registerTool("source_commercial_assets", {
    title: "Source commercial assets",
    description: "Resolve photos, videos, official logo variants and UI icons or return an offline art brief. Media downloads default to public/assets. Set allowNetwork false for cache only.",
    inputSchema: assetSchema.shape,
  }, async input => ({
    content: [{ type: "text", text: JSON.stringify(await sourceCommercialAssets(input)) }],
  }));

  server.registerTool("get_section_block", {
    title: "Get a commercial section",
    description: "Return a shadcn GitHub source command, TSX source files, token bindings and HTML/CSS guidance.",
    inputSchema: { name: z.enum(blockNames) },
  }, async ({ name }) => ({
    content: [{ type: "text", text: JSON.stringify(getSectionBlock(name)) }],
  }));

  server.registerTool(
    "get_creative_brief",
    {
      title: "Get Dual-Track Creative, Visual, Copy & Platform Direction",
      description:
        "Call FIRST. Implement the named heroArtifact, its action, proof and fallback before building the page. Routes each product into Track 1 (commercial-product-led: crisp #FFFFFF commercial product web, real photography/micro-UI miniatures, multi-item dropdown nav, mid-page #0E1015 dark gallery band, banning code consoles/TOML diffs on non-CLI tools) OR Track 2 (technical-studio-editorial: dev-infra artifacts, editorial materiality, hardware photography, fintech ledgers), returning authentic visualDirection, voice archetype, anti-template narrativeArc, platformRealism checklist, and 7 rejection questions.",
      inputSchema: {
        ...directionSchema,
        query: z
          .string()
          .min(1)
          .describe("Product name and short description (e.g. 'cloud runtime for Discord and Telegram bots', 'AI research corpus synthesis tool', 'fintech multi-currency treasury ledger')"),
        domain: z
          .string()
          .optional()
          .describe("Optional industry or category (e.g. hosting, ai-research, fintech, editorial, hardware, studio)"),
        tone: z
          .string()
          .optional()
          .describe("Optional brand voice or aesthetic tone (e.g. blunt, editorial, warm, analytical, minimal)"),
        polarity: z
          .enum(["light", "dark"])
          .optional()
          .describe("Optional preferred light or dark polarity (defaults to balanced domain routing)"),
      },
    },
    async input => {
      const result = getCreativeBrief(input);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  server.registerTool(
    "pick_style",
    {
      title: "Pick Design System",
      description:
        "Select a deterministic design system from 17 presets across commercial product-led web (commercial-product #FFFFFF + electric blue/cobalt/emerald + mid-page #0E1015 dark gallery band, consumer-editorial photography-first light web) and technical/studio systems across 6 Google Fonts pairings, -0.025em max display tracking + word-spacing, and stack-aware token output.",
      inputSchema: {
        ...directionSchema,
        styleId: z.string().optional().describe("Optional explicit preset, including avatar-studio or field-catalogue."),
        product: z.string().min(1).describe("Product name or short description"),
        domain: z
          .string()
          .optional()
          .describe("Industry or category (e.g. developer-tools, fintech, healthcare, editorial, ecommerce, hardware)"),
        tone: z
          .string()
          .optional()
          .describe("Desired aesthetic tone (e.g. minimal, technical, editorial, warm, brutalist, luxury, clinical)"),
        mode: z.enum(["light", "dark"]).optional().describe("Preferred color mode"),
        projectDir: z
          .string()
          .optional()
          .describe("Optional project directory to auto-detect framework and Tailwind version"),
        format: z
          .enum(["auto", "css", "tailwind-v4", "tailwind-v3"])
          .optional()
          .describe("Output token format (default: auto)"),
      },
    },
    async input => {
      const result = pickStyle(input);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  server.registerTool(
    "extract_style",
    {
      title: "Extract Design Tokens from Live URL",
      description:
        "Inspect computed styles and commercial anatomy of any live URL or local HTML file in headless Chromium and return visual-area weighted palette roles, typography scale, geometry, anatomy (hasPhotographicHero, hasDarkContrastBand, hasDropdownNav, ctaColorStrategy, surfaceElevation, styleId, layoutId), stack-aware tokenSnippet, and a 5-rule style contract.",
      inputSchema: {
        depth: z.enum(["tokens", "anatomy"]).optional().describe("Choose anatomy for navigation, hero, section sequence, elevation and footer."),
        brandPrimaryHex: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
        emitDesignMd: z.boolean().optional(),
        url: z.string().min(1).describe("HTTP(S) URL, file:// URL, or local HTML file path"),
        viewport: z
          .enum(["desktop", "mobile"])
          .optional()
          .describe("Viewport preset: desktop (1440x900) or mobile (390x844)"),
        projectDir: z
          .string()
          .optional()
          .describe("Optional project directory to auto-detect framework and Tailwind version"),
        format: z
          .enum(["auto", "css", "tailwind-v4", "tailwind-v3"])
          .optional()
          .describe("Output token format (default: auto)"),
      },
    },
    async input => {
      const result = await extractStyle(input);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  server.registerTool(
    "get_layout",
    {
      title: "Get Compositional Archetype Blueprint",
      description:
        "Return a visual-first compositional archetype (avatar-inspector, editorial-contact-sheet, commercial-action-hero, consumer-showcase-split, studio-split-asymmetric, visual-cinema-hero, bento-craft-showcase, editorial-media-split, hardware-cinema, editorial-poster, product-stage-unified, saas, docs, portfolio, ecommerce, dashboard) with visualMediaPlan, contextGates, domain doNotInclude bans, interactiveCenterpiece, wireframe, and copy-ready Tailwind skeleton.",
      inputSchema: {
        ...directionSchema,
        pageType: z
          .string()
          .min(1)
          .describe("Page type: landing, saas, docs, portfolio, ecommerce, or dashboard"),
        product: z.string().optional().describe("Optional product context for deterministic matching"),
        density: z
          .enum(["airy", "balanced", "compact"])
          .optional()
          .describe("Vertical spacing density"),
      },
    },
    async input => {
      const result = getLayout(input);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  server.registerTool(
    "get_craft_kit",
    {
      title: "Get Domain-Routed UI Craft Kit & Drop-In TSX Primitives",
      description:
        "Route strictly by product/domain query to return ONLY the top 3-4 highest-signal UI/motion libraries, verified npm/CLI installCommands, 9 drop-in React/TSX primitives (PlatformDropdownNav, PhotoActionHero, MicroUICard, DarkGalleryBand, SlidingSegmentedControl, TactileSwitch, AppStageFrame, LivingAtmosphereCanvas, VisualBentoCard), mediaBlueprint, polarity-aware CSS recipes, and restraint budget.",
      inputSchema: {
        ...directionSchema,
        query: z
          .string()
          .min(1)
          .describe("Product or interface description (e.g. 'AI agent copilot', 'SaaS analytics dashboard', 'consumer startup landing page')"),
        polarity: z.enum(["light", "dark"]).optional().describe("Preferred surface polarity (default inferred from styleId or light)"),
        styleId: z.string().optional().describe("Optional styleId from pick_style for polarity and domain alignment"),
      },
    },
    async input => {
      const result = getCraftKit(input);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  server.registerTool(
    "check_ui",
    {
      title: "Audit Rendered UI Hygiene, Copy/Template Slop, Visual Authenticity & Functional UX",
      description:
        "Audit a URL or local HTML file in headless Chromium for holistic AI-slop and UX defects: repetitive period-ending AI headline cadence, boilerplate SaaS phrases ('No surprise bills', 'Built to keep', 'Scale effortlessly'), the predictable 6-section SaaS skeleton (logo strip + 2x2 bento + 3-col 'Most popular' pricing + FAQ), crushed display word-spacing (< -0.032em), real visual media / interactive domain artifact presence, garish neon dark-mode CTAs, live functional UX probes (placebo buttons, dead href='#', Escape modal dismissal, :focus-visible), mobile nav/framing, contrast, and a 7-point Creative Director Rejection Pass.",
      inputSchema: {
        ...directionSchema,
        url: z.string().min(1).describe("HTTP(S) URL, file:// URL, or local HTML file path"),
        viewport: z
          .enum(["desktop", "tablet", "mobile"])
          .optional()
          .describe("Viewport preset: desktop (1440x900), tablet (768x1024), or mobile (390x844)"),
        referenceUrl: z.string().min(1).optional(),
        captureTiles: z.boolean().optional().describe("Save four viewport PNGs under .art-director/audit"),
        includeImages: z.boolean().optional().describe("Include local image paths only. Defaults to false."),
        width: z.number().int().min(320).max(3840).optional().describe("Custom viewport width in px"),
        height: z.number().int().min(320).max(2160).optional().describe("Custom viewport height in px"),
        screenshotPath: z
          .string()
          .optional()
          .describe("Optional output path to save a screenshot (annotated redline by default; set annotate: false for clean)"),
        cleanScreenshotPath: z
          .string()
          .optional()
          .describe("Optional output path to save a clean, unannotated preview screenshot (never includes audit HUD)"),
        annotate: z
          .boolean()
          .optional()
          .describe("Whether to draw redline boxes and audit HUD on screenshotPath (default: true; set false for clean preview)"),
        fullPage: z.boolean().optional().describe("Capture full scrollable page when saving screenshot"),
        styleId: z
          .string()
          .optional()
          .describe("Optional style ID (e.g. swiss-editorial, architectural-mono, obsidian-craft) to enforce palette, font, and radius compliance"),
        expectedTokens: z
          .object({
            allowedColors: z.array(z.string()).optional(),
            allowedFonts: z.array(z.string()).optional(),
            maxRadiusPx: z.number().min(0).max(64).optional(),
          })
          .optional()
          .describe("Optional custom token compliance rules (allowedColors hex list, allowedFonts, maxRadiusPx)"),
      },
    },
    async ({ viewport, width, height, ...options }) => {
      const result = await checkUi({
        ...options,
        viewport: width && height ? { width, height } : undefined,
        viewportPreset: viewport,
      });
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));

  if (args.mode === "help") {
    process.stderr.write(
      [
        "art-director — Holistic creative, brand, copy, visual & Playwright UX director",
        "",
        "Usage:",
        "  art-director                                  Start MCP server over stdio",
        "  art-director init [options]                   Install SKILL.md and agent workflow pointers",
        '  art-director --brief "<query>" [options]      Get creative brief (visual medium, copy voice, narrative arc)',
        "  art-director --check <url|file> [options]     Run Playwright UI & UX audit from CLI",
        "  art-director --extract <url|file> [options]   Extract design tokens from a URL or file",
        '  art-director --craft-kit "<query>" [options]  Get top 3-4 routed UI libraries + TSX primitives',
        "",
        "  art-director --assets <kind> <query> [--count 1..6] [--aspect-ratio wide|square|portrait]",
        "    [--icon-family lucide|phosphor|tabler] [--polarity light|dark|both] [--palette-hex <hex,...>] [--download-dir <path>] [--offline]",
        "  art-director --hook-lint                     Read a Claude Edit or Write event on stdin",
        "For --brief, --craft-kit and --check: --motion-mode click-only|tactile --accent-mode brand|ink|prismatic",
        "Options for --brief:",
        "  --domain <name>    Optional industry or category hint",
        "  --tone <tone>      Optional voice/aesthetic tone",
        "  --polarity <mode>  light | dark",
        "  --json             Output machine-readable JSON",
        "  --compact          Minimal-token output",
        "",
        "Options for init:",
        "  --hooks            Install standalone Claude PostToolUse scanner",
        "  --target <name>    claude | codex | antigravity | all (default: all)",
        "  --dir <path>       Target project directory (default: cwd)",
        "  --dry-run          Preview planned file operations without writing",
        "  --json             Output machine-readable JSON",
        "",
        "Options for --check:",
        "  --reference-url <url>  Compare viewport metrics",
        "  --capture-tiles or --include-images  Write four local PNGs",
        "  --out <path>       Save screenshot (redline overlay by default; pass --clean for unannotated)",
        "  --clean-out <path> Save a clean unannotated preview screenshot (zero HUD)",
        "  --clean            Disable redline boxes and audit HUD on --out",
        "  --style <id>       Enforce style compliance (e.g. swiss-editorial, obsidian-craft)",
        "  --viewport <mode>  desktop (1440x900) | tablet (768x1024) | mobile (390x844)",
        "  --width <px>       Custom viewport width",
        "  --height <px>      Custom viewport height",
        "  --full-page        Capture full scrollable page",
        "  --json             Output machine-readable JSON",
        "  --compact          Minimal-token output",
        "",
        "Options for --extract:",
        "  --depth tokens|anatomy  --brand-primary #RRGGBB  --design-md [path]",
        "  --viewport <mode>  desktop (1440x900) | mobile (390x844)",
        "  --format <fmt>     auto | css | tailwind-v4 | tailwind-v3",
        "  --dir <path>       Project directory for stack auto-detection",
        "  --json             Output machine-readable JSON",
        "  --compact          Minimal-token output",
        "",
        "Options for --craft-kit:",
        "  --polarity <mode>  light | dark",
        "  --style <id>       Optional styleId for polarity and domain alignment",
        "  --json             Output machine-readable JSON",
        "  --compact          Minimal-token output",
        "",
      ].join("\n"),
    );
    process.exit(0);
  }

  if (args.mode === "assets") {
    process.stdout.write(serializeJson(await sourceCommercialAssets(args.assetInput!), args.compact) + "\n");
    return;
  }

  if (args.mode === "init") {
    runCliInit(args);
    return;
  }

  if (args.mode === "extract") {
    await runCliExtract(args);
    return;
  }

  if (args.mode === "brief") {
    runCliBrief(args);
    return;
  }

  if (args.mode === "craft-kit") {
    runCliCraftKit(args);
    return;
  }

  if (args.mode === "check") {
    await runCliCheck(args);
    return;
  }

  await startMcpServer();
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.stack ?? err.message : String(err);
  process.stderr.write(`art-director error: ${message}\n`);
  process.exit(1);
});
