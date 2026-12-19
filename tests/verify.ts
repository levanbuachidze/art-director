import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkUi } from "../dist/checker.js";
import { getLayout, pickStyle } from "../dist/picker.js";

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const fixturePath = resolve(rootDir, "tests/fixture-bad.html");
const previewPath = resolve(rootDir, "assets/audit-preview.png");
const serverEntry = resolve(rootDir, "dist/index.js");

function log(msg: string): void {
  process.stderr.write(`[verify] ${msg}\n`);
}

async function testPicker(): Promise<void> {
  log("Testing pickStyle determinism and domain matching...");
  const a = pickStyle({ product: "TraceDB", domain: "developer-tools", tone: "technical", mode: "dark" });
  const b = pickStyle({ product: "TraceDB", domain: "developer-tools", tone: "technical", mode: "dark" });
  assert.deepEqual(a, b, "pickStyle must be strictly deterministic");
  assert.equal(a.style.id, "obsidian-terminal");
  assert.ok(a.cssVariables.includes("--color-accent:"), "CSS variables must include --color-accent");
  assert.ok(a.tailwindTheme.includes("@theme"), "Tailwind theme snippet must include @theme");

  const editorial = pickStyle({ product: "Chronicle", domain: "editorial", tone: "refined", mode: "light" });
  assert.equal(editorial.style.id, "swiss-editorial");

  log("Testing getLayout matching...");
  const landing = getLayout({ pageType: "landing", product: "TraceDB" });
  assert.equal(landing.layout.id, "landing-asymmetric-editorial");
  assert.ok(landing.wireframe.includes("Asymmetric Split Hero"));

  const dashboard = getLayout({ pageType: "analytics dashboard", density: "compact" });
  assert.equal(dashboard.layout.id, "dashboard-operational");
  assert.ok(dashboard.wireframe.includes("section-gap: 56px"));
  log("Picker checks passed.");
}

async function testChecker(): Promise<void> {
  log("Testing checkUi against tests/fixture-bad.html...");
  const result = await checkUi({
    url: fixturePath,
    viewport: { width: 1440, height: 900 },
    screenshotPath: previewPath,
    fullPage: false,
  });

  assert.equal(result.passed, false, "Broken fixture must fail audit");
  assert.ok(result.score < 60, `Expected low score on broken fixture, got ${result.score}`);

  const categories = new Set(result.issues.map((i) => i.category));
  for (const required of ["overflow", "overlap", "contrast", "tap-target", "ai-slop"] as const) {
    assert.ok(
      categories.has(required),
      `Expected category "${required}" in issues, got: ${Array.from(categories).join(", ")}`,
    );
  }

  assert.ok(existsSync(previewPath), "Redline screenshot must be written to assets/audit-preview.png");
  assert.ok(statSync(previewPath).size > 10_000, "Redline screenshot must be a valid non-empty PNG");
  log(
    `Checker passed: score=${result.score}/100, errors=${result.summary.errors}, warnings=${result.summary.warnings}, preview=${previewPath}`,
  );
}

async function testMcpStdio(): Promise<void> {
  log("Testing MCP stdio server handshake and tool registration...");

  const child = spawn(process.execPath, [serverEntry], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  let stdoutBuf = "";
  let stderrBuf = "";
  const responses: Array<Record<string, unknown>> = [];

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");

  child.stderr.on("data", (chunk: string) => {
    stderrBuf += chunk;
  });

  const waitForResponses = new Promise<void>((resolvePromise, rejectPromise) => {
    const timer = setTimeout(() => {
      rejectPromise(new Error(`Timed out waiting for MCP responses. stderr=${stderrBuf}`));
    }, 10_000);

    child.stdout.on("data", (chunk: string) => {
      stdoutBuf += chunk;
      const lines = stdoutBuf.split("\n");
      stdoutBuf = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          responses.push(JSON.parse(trimmed) as Record<string, unknown>);
        } catch (err) {
          clearTimeout(timer);
          rejectPromise(new Error(`Non-JSON output on MCP stdout: ${trimmed} (${String(err)})`));
          return;
        }
      }
      if (responses.length >= 2) {
        clearTimeout(timer);
        resolvePromise();
      }
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      rejectPromise(err);
    });
  });

  const initReq = {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "verify-script", version: "1.0.0" },
    },
  };
  const initializedNote = {
    jsonrpc: "2.0",
    method: "notifications/initialized",
  };
  const listToolsReq = {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
    params: {},
  };

  child.stdin.write(`${JSON.stringify(initReq)}\n`);
  child.stdin.write(`${JSON.stringify(initializedNote)}\n`);
  child.stdin.write(`${JSON.stringify(listToolsReq)}\n`);

  try {
    await waitForResponses;
  } finally {
    child.kill();
  }

  const listResp = responses.find((r) => r.id === 2) as
    | { result?: { tools?: Array<{ name: string }> } }
    | undefined;
  assert.ok(listResp?.result?.tools, "tools/list must return registered tools");

  const toolNames = listResp.result.tools.map((t) => t.name).sort();
  assert.deepEqual(toolNames, ["check_ui", "get_layout", "pick_style"]);
  log(`MCP stdio passed: registered tools = ${toolNames.join(", ")}`);
}

async function main(): Promise<void> {
  await testPicker();
  await testChecker();
  await testMcpStdio();
  log("All verification checks passed.");
}

main().catch((err: unknown) => {
  process.stderr.write(`[verify] FAILED: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});
