#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { checkUi } from "./checker.js";
import { getLayout, pickStyle } from "./picker.js";

function parseCliArgs(argv: string[]): {
  mode: "mcp" | "check" | "help";
  url?: string;
  out?: string;
  width?: number;
  height?: number;
  fullPage?: boolean;
  json?: boolean;
} {
  if (argv.includes("--help") || argv.includes("-h")) {
    return { mode: "help" };
  }

  const checkIdx = argv.indexOf("--check");
  if (checkIdx === -1) {
    return { mode: "mcp" };
  }

  const url = argv[checkIdx + 1];
  const getFlagValue = (flag: string): string | undefined => {
    const idx = argv.indexOf(flag);
    return idx !== -1 && idx + 1 < argv.length ? argv[idx + 1] : undefined;
  };

  const widthRaw = getFlagValue("--width");
  const heightRaw = getFlagValue("--height");

  return {
    mode: "check",
    url,
    out: getFlagValue("--out"),
    width: widthRaw ? Number(widthRaw) : undefined,
    height: heightRaw ? Number(heightRaw) : undefined,
    fullPage: argv.includes("--full-page"),
    json: argv.includes("--json"),
  };
}

async function runCliCheck(args: ReturnType<typeof parseCliArgs>): Promise<void> {
  if (!args.url || args.url.startsWith("--")) {
    process.stderr.write("Usage: art-director --check <url|file> [--out <screenshot.png>] [--width 1440] [--height 900] [--full-page] [--json]\n");
    process.exit(2);
  }

  const result = await checkUi({
    url: args.url,
    viewport:
      args.width && args.height ? { width: args.width, height: args.height } : undefined,
    screenshotPath: args.out,
    fullPage: args.fullPage,
  });

  if (args.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    const lines: string[] = [
      `art-director UI Audit`,
      `Target:   ${result.url}`,
      `Viewport: ${result.viewport.width}x${result.viewport.height}`,
      `Score:    ${result.score}/100 (${result.passed ? "PASS" : "FAIL"})`,
      `Issues:   ${result.summary.errors} errors, ${result.summary.warnings} warnings`,
    ];

    if (result.screenshotPath) {
      lines.push(`Redline:  ${result.screenshotPath}`);
    }

    if (result.issues.length > 0) {
      lines.push("");
      result.issues.forEach((issue, index) => {
        lines.push(
          `  #${index + 1} [${issue.severity.toUpperCase()}] [${issue.category}] ${issue.selector}: ${issue.message}`,
        );
      });
    }

    process.stdout.write(`${lines.join("\n")}\n`);
  }

  process.exit(result.passed ? 0 : 1);
}

async function startMcpServer(): Promise<void> {
  const server = new McpServer({
    name: "art-director",
    version: "1.0.0",
  });

  server.registerTool(
    "pick_style",
    {
      title: "Pick Design System",
      description:
        "Select a deterministic, opinionated design system (palette, typography, spacing, motion, CSS variables, Tailwind @theme tokens, and anti-patterns) tailored to a product, domain, tone, and color mode.",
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
      },
    },
    async ({ product, domain, tone, mode }) => {
      const result = pickStyle({ product, domain, tone, mode });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    "get_layout",
    {
      title: "Get Anti-Cliche Layout Blueprint",
      description:
        "Return a concrete, anti-cliche layout blueprint with grid specs, above-the-fold rules, section-by-section wireframe, and explicit patterns to avoid.",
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
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    "check_ui",
    {
      title: "Audit Rendered UI with Playwright",
      description:
        "Open a URL or local HTML file in headless Chromium and audit for horizontal overflow, overlapping elements, WCAG color contrast failures, tiny tap targets, broken images, and AI-slop clichés. Optionally saves a redline-annotated screenshot.",
      inputSchema: {
        url: z.string().min(1).describe("HTTP(S) URL, file:// URL, or local HTML file path"),
        width: z.number().int().min(320).max(3840).optional().describe("Viewport width in px (default 1440)"),
        height: z.number().int().min(320).max(2160).optional().describe("Viewport height in px (default 900)"),
        screenshotPath: z
          .string()
          .optional()
          .describe("Optional output path to save a redline-annotated PNG screenshot"),
        fullPage: z.boolean().optional().describe("Capture full scrollable page when saving screenshot"),
      },
    },
    async ({ url, width, height, screenshotPath, fullPage }) => {
      const result = await checkUi({
        url,
        viewport: width && height ? { width, height } : undefined,
        screenshotPath,
        fullPage,
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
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
        "art-director — Design systems, layout blueprints, and Playwright UI auditing for coding agents",
        "",
        "Usage:",
        "  art-director                                Start MCP server over stdio",
        "  art-director --check <url|file> [options]   Run Playwright UI audit from CLI",
        "",
        "Options for --check:",
        "  --out <path>       Save redline-annotated PNG screenshot",
        "  --width <px>       Viewport width (default: 1440)",
        "  --height <px>      Viewport height (default: 900)",
        "  --full-page        Capture full scrollable page",
        "  --json             Output machine-readable JSON",
        "",
      ].join("\n"),
    );
    process.exit(0);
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
