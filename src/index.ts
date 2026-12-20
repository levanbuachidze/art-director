#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { checkUi } from "./checker.js";
import { extractStyle } from "./extractor.js";
import { runInit, type InitTarget } from "./init.js";
import { getCraftKit, getLayout, pickStyle } from "./picker.js";
import type { ColorMode, ExtractViewportPreset, TokenFormat, ViewportPreset } from "./types.js";

function parseCliArgs(argv: string[]): {
  mode: "mcp" | "check" | "extract" | "craft-kit" | "init" | "help";
  url?: string;
  query?: string;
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
    return idx !== -1 && idx + 1 < argv.length ? argv[idx + 1] : undefined;
  };

  if (argv[0] === "init" || argv.includes("--init")) {
    const targetRaw = getFlagValue("--target");
    const target: InitTarget =
      targetRaw === "claude" || targetRaw === "codex" || targetRaw === "antigravity" || targetRaw === "all"
        ? targetRaw
        : "all";

    return {
      mode: "init",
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
      url: argv[extractIdx + 1],
      extractViewport,
      format,
      projectDir: getFlagValue("--dir"),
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
      mode: "check",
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
    styleId: args.styleId,
  });

  if (args.json) {
    const payload = args.compact
      ? {
          url: result.url,
          passed: result.passed,
          score: result.score,
          hygieneLabel: result.hygieneLabel,
          summary: result.summary,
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
    url: args.url,
    viewport: args.extractViewport,
    format: args.format,
    projectDir: args.projectDir,
  });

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
          detectedStack: result.detectedStack,
          tokenSnippet: result.tokenSnippet,
          styleContract: result.styleContract,
        }
      : result;
    process.stdout.write(`${serializeJson(payload, args.compact)}\n`);
  } else if (args.compact) {
    process.stdout.write(
      [
        `${result.mode} | bg=${result.palette.bg} surface=${result.palette.surface} ink=${result.palette.ink} muted=${result.palette.muted} border=${result.palette.border} accent=${result.palette.accent} | radius=${result.geometry.dominantRadius} | format=${result.detectedStack.format}`,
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
    styleId: args.styleId,
  });

  if (args.json) {
    const payload = args.compact
      ? {
          query: result.query,
          polarity: result.polarity,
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
    process.stdout.write(`${[header, ...picks, installLine, primLine].join("\n")}\n`);
  } else {
    const lines: string[] = [
      `art-director Craft Kit`,
      `Query:    ${result.query}`,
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

async function startMcpServer(): Promise<void> {
  const server = new McpServer({
    name: "art-director",
    version: "1.2.0",
  });

  server.registerTool(
    "pick_style",
    {
      title: "Pick Design System",
      description:
        "Select a deterministic design system (including tactile-minimal light and obsidian-minimal dark with crisp architectural ivory #F4F5F7 primary CTAs, restrained domain accent pools, and machined-graphite #232836 dark segmented tabs), rounded concentric radii, button/surface CSS, domain doNotInclude bans, and stack-aware token output.",
      inputSchema: {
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
    async ({ product, domain, tone, mode, projectDir, format }) => {
      const result = pickStyle({ product, domain, tone, mode, projectDir, format });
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
        "Inspect computed styles of any live URL or local HTML file in headless Chromium and return visual-area weighted palette roles, typography scale, geometry, stack-aware tokenSnippet, and a 5-rule style contract.",
      inputSchema: {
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
    async ({ url, viewport, projectDir, format }) => {
      const result = await extractStyle({ url, viewport, projectDir, format });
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
        "Return a visual-first compositional archetype (visual-cinema-hero, bento-craft-showcase, editorial-media-split, hardware-cinema, editorial-poster, product-stage-unified, saas, docs, portfolio, ecommerce, dashboard) with visualMediaPlan, contextGates, domain doNotInclude bans, interactiveCenterpiece, wireframe, and copy-ready Tailwind skeleton.",
      inputSchema: {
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
    async ({ pageType, product, density }) => {
      const result = getLayout({ pageType, product, density });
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
        "Route strictly by product/domain query to return ONLY the top 3-4 highest-signal UI/motion libraries, verified npm/CLI installCommands, 5 drop-in React/TSX primitives (SlidingSegmentedControl, TactileSwitch, AppStageFrame, LivingAtmosphereCanvas, VisualBentoCard), mediaBlueprint (hero visual tiers + authentic brand ecosystem SVG icon guidance), polarity-aware CSS recipes, and restraint budget.",
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe("Product or interface description (e.g. 'AI agent copilot', 'SaaS analytics dashboard', 'consumer startup landing page')"),
        polarity: z.enum(["light", "dark"]).optional().describe("Preferred surface polarity (default inferred from styleId or light)"),
        styleId: z.string().optional().describe("Optional styleId from pick_style for polarity and domain alignment"),
      },
    },
    async ({ query, polarity, styleId }) => {
      const result = getCraftKit({ query, polarity, styleId });
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    },
  );

  server.registerTool(
    "check_ui",
    {
      title: "Audit Rendered UI Hygiene, Visual Media Richness & Functional UX",
      description:
        "Audit a URL or local HTML file in headless Chromium for real visual media presence (catching zero-media coded log-box sites), garish neon CTA fills on dark canvases, functional UX probes (placebo/no-op buttons, dead href='#', Escape modal dismissal, keyboard :focus-visible rings), cramped small-text negative tracking (<= 18px), cookie-cutter lower-page card grid rhythm, concentric radii, unreadable miniature SVG diagrams, shipping metadata/favicon, mobile nav/framing, live :hover physics, smart styleId compliance, and a 5-point visual critique checklist.",
      inputSchema: {
        url: z.string().min(1).describe("HTTP(S) URL, file:// URL, or local HTML file path"),
        viewport: z
          .enum(["desktop", "tablet", "mobile"])
          .optional()
          .describe("Viewport preset: desktop (1440x900), tablet (768x1024), or mobile (390x844)"),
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
    async ({ url, viewport, width, height, screenshotPath, cleanScreenshotPath, annotate, fullPage, styleId, expectedTokens }) => {
      const result = await checkUi({
        url,
        viewport: width && height ? { width, height } : undefined,
        viewportPreset: viewport,
        screenshotPath,
        cleanScreenshotPath,
        annotate,
        fullPage,
        styleId,
        expectedTokens,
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
        "art-director — Design systems, token extraction, layout blueprints, and Playwright UI auditing",
        "",
        "Usage:",
        "  art-director                                  Start MCP server over stdio",
        "  art-director init [options]                   Install SKILL.md and agent workflow pointers",
        "  art-director --check <url|file> [options]     Run Playwright UI & UX audit from CLI",
        "  art-director --extract <url|file> [options]   Extract design tokens from a URL or file",
        '  art-director --craft-kit "<query>" [options]  Get top 3-4 routed UI libraries + micro-primitive recipes',
        "",
        "Options for init:",
        "  --target <name>    claude | codex | antigravity | all (default: all)",
        "  --dir <path>       Target project directory (default: cwd)",
        "  --dry-run          Preview planned file operations without writing",
        "  --json             Output machine-readable JSON",
        "",
        "Options for --check:",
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

  if (args.mode === "init") {
    runCliInit(args);
    return;
  }

  if (args.mode === "extract") {
    await runCliExtract(args);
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
