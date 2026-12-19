import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { checkUi, clearAuditSession } from "../dist/checker.js";
import { extractStyle } from "../dist/extractor.js";
import { getLayout, loadLayouts, pickStyle } from "../dist/picker.js";

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const testsDir = resolve(rootDir, "tests");
const previewPath = resolve(rootDir, "assets/audit-preview.png");
const beforeAfterPath = resolve(rootDir, "assets/before-after.png");
const serverEntry = resolve(rootDir, "dist/index.js");

function log(msg: string): void {
  process.stderr.write(`[verify] ${msg}\n`);
}

const DIFF_PAGE_BROKEN = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Diff Fixture — Broken</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, sans-serif; background: #ffffff; color: #0f172a; }
    .container { max-width: 1120px; margin: 0 auto; padding: 32px 0; }
    .misaligned { max-width: 1120px; margin: 0 auto; padding: 24px 0; transform: translateX(10px); }
    .hero-ctas { display: flex; gap: 12px; margin-top: 20px; }
    .cta { display: inline-block; padding: 12px 18px; background: #0f52ba; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; }
    .cards { display: flex; align-items: flex-start; gap: 20px; margin-top: 28px; }
    .card { flex: 1; background: #f8fafc; border: 1px solid #cbd5e1; padding: 20px; border-radius: 6px; }
    .card.tall { min-height: 210px; }
    .card.short { min-height: 110px; }
  </style>
</head>
<body>
  <main>
    <section class="container" id="sec-hero">
      <h1>Telemetry Ledger</h1>
      <div class="hero-ctas">
        <a href="#a" class="cta" id="cta-1">Start Free</a>
        <a href="#b" class="cta" id="cta-2">Book Demo</a>
        <a href="#c" class="cta" id="cta-3">Watch Tour</a>
        <a href="#d" class="cta" id="cta-4">Contact Sales</a>
      </div>
    </section>
    <section class="container" id="sec-cards">
      <div class="cards" id="uneven-grid">
        <article class="card tall"><h2>Ingestion</h2><p>High volume pipeline.</p></article>
        <article class="card short"><h2>Billing</h2><p>Stripe sync.</p></article>
      </div>
    </section>
    <section class="misaligned" id="sec-offset">
      <h2>Reliability</h2>
      <p>Deterministic metering ledger with zero dropped events.</p>
    </section>
  </main>
</body>
</html>`;

const DIFF_PAGE_FIXED = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Diff Fixture — Fixed</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, sans-serif; background: #ffffff; color: #0f172a; }
    .container { max-width: 1120px; margin: 0 auto; padding: 32px 0; }
    .hero-ctas { display: flex; gap: 12px; margin-top: 20px; }
    .cta { display: inline-block; padding: 12px 18px; background: #0f52ba; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; }
    .cta-secondary { display: inline-block; padding: 12px 18px; background: transparent; color: #0f172a; border: 1px solid #cbd5e1; text-decoration: none; border-radius: 6px; font-weight: 500; }
    .cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-top: 28px; }
    .card { background: #f8fafc; border: 1px solid #cbd5e1; padding: 20px; border-radius: 6px; min-height: 150px; }
  </style>
</head>
<body>
  <main>
    <section class="container" id="sec-hero">
      <h1>Telemetry Ledger</h1>
      <div class="hero-ctas">
        <a href="#a" class="cta" id="cta-1">Start Free</a>
        <a href="#b" class="cta-secondary" id="cta-2">Read Docs</a>
      </div>
    </section>
    <section class="container" id="sec-cards">
      <div class="cards" id="uneven-grid">
        <article class="card"><h2>Ingestion</h2><p>High volume pipeline.</p></article>
        <article class="card"><h2>Billing</h2><p>Stripe sync.</p></article>
      </div>
    </section>
    <section class="container" id="sec-offset">
      <h2>Reliability</h2>
      <p>Deterministic metering ledger with zero dropped events.</p>
    </section>
  </main>
</body>
</html>`;

async function startFixtureServer(): Promise<{
  server: Server;
  baseUrl: string;
  setDiffFixed: (fixed: boolean) => void;
}> {
  let diffFixed = false;

  const server = createServer((req, res) => {
    const reqPath = (req.url ?? "/").split("?")[0];
    if (reqPath === "/diff-test") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(diffFixed ? DIFF_PAGE_FIXED : DIFF_PAGE_BROKEN);
      return;
    }

    const cleanName = reqPath.replace(/^\/+/, "");
    if (cleanName && /^[a-z0-9._-]+\.html$/i.test(cleanName)) {
      const target = resolve(testsDir, cleanName);
      if (existsSync(target)) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(readFileSync(target, "utf8"));
        return;
      }
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  });

  await new Promise<void>((resolveListen) => {
    server.listen(0, "127.0.0.1", () => resolveListen());
  });

  const addr = server.address() as AddressInfo;
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    setDiffFixed: (fixed: boolean) => {
      diffFixed = fixed;
    },
  };
}

async function testPickerAndLayouts(): Promise<void> {
  log("Testing pickStyle determinism and getLayout tailwindSkeleton...");
  const a = pickStyle({ product: "TraceDB", domain: "developer-tools", tone: "technical", mode: "dark" });
  const b = pickStyle({ product: "TraceDB", domain: "developer-tools", tone: "technical", mode: "dark" });
  assert.deepEqual(a, b, "pickStyle must be strictly deterministic");
  assert.equal(a.style.id, "obsidian-terminal");
  assert.ok(a.cssVariables.includes("--bg:"), "CSS variables must include --bg");
  assert.ok(a.cssVariables.includes("--color-accent:"), "CSS variables must include --color-accent");
  assert.ok(a.tailwindTheme.includes("@theme"), "Tailwind theme snippet must include @theme");

  const layouts = loadLayouts();
  for (const bp of layouts) {
    assert.ok(
      typeof bp.tailwindSkeleton === "string" && bp.tailwindSkeleton.includes("var(--bg)"),
      `Layout ${bp.id} must include a non-empty tailwindSkeleton using CSS variables`,
    );
  }

  const landing = getLayout({ pageType: "landing", product: "Meterline" });
  assert.equal(landing.layout.id, "landing-asymmetric-editorial");
  assert.ok(landing.tailwindSkeleton.includes("lg:grid-cols-12"), "Landing skeleton must use 12-col grid");

  const dashboard = getLayout({ pageType: "analytics dashboard", density: "compact" });
  assert.equal(dashboard.layout.id, "dashboard-operational");
  assert.ok(dashboard.tailwindSkeleton.includes("lg:grid-cols-[220px_minmax(0,1fr)]"));
  log("Picker & layout skeleton checks passed.");
}

async function testExtractor(baseUrl: string): Promise<void> {
  log("Testing visual-area weighted extractStyle against local HTTP demo-after.html...");
  const result = await extractStyle({
    url: `${baseUrl}/demo-after.html`,
    viewport: "desktop",
  });

  assert.equal(result.mode, "dark", "demo-after.html must be detected as dark mode");
  assert.equal(result.palette.bg, "#0B0D10", `Expected bg #0B0D10, got ${result.palette.bg}`);
  assert.equal(result.palette.ink, "#F1F5F9", `Expected ink #F1F5F9, got ${result.palette.ink}`);
  assert.equal(result.palette.muted, "#94A3B8", `Expected muted #94A3B8, got ${result.palette.muted}`);
  assert.equal(result.palette.border, "#262E3A", `Expected border #262E3A, got ${result.palette.border}`);
  assert.equal(result.palette.accent, "#E5A93C", `Expected accent #E5A93C, got ${result.palette.accent}`);
  assert.equal(result.geometry.dominantRadius, "6px", `Expected dominantRadius 6px, got ${result.geometry.dominantRadius}`);
  assert.equal(result.geometry.surfaceTreatment, "hairline-borders");
  assert.ok(result.typography.displayFont.length > 0, "displayFont must be extracted");
  assert.ok(Array.isArray(result.typography.loadedFonts), "loadedFonts must be an array");
  assert.ok(result.typography.monoFont !== null, "monoFont must be detected from ledger/kicker");
  assert.ok(result.typography.scale.h1 !== null, "h1 typography scale must be extracted");
  assert.ok(result.cssVariables.includes("--bg: #0B0D10"), "CSS variables must match extracted bg");
  assert.ok(result.tailwindTheme.includes("@theme"), "tailwindTheme must include @theme");
  assert.equal(result.styleContract.length, 5, "styleContract must contain 5 concise rules");
  log(
    `Extractor passed: bg=${result.palette.bg}, surface=${result.palette.surface}, accent=${result.palette.accent}, radius=${result.geometry.dominantRadius}`,
  );
}

async function testCalibrationAndChecker(
  baseUrl: string,
  setDiffFixed: (fixed: boolean) => void,
): Promise<void> {
  clearAuditSession();

  // 1. False-positive calibration: fixture-good.html with obsidian-craft style compliance
  log("Testing calibration fixture-good.html (sticky nav, rgba badge, sr-only, SVG buttons, obsidian-craft)...");
  const goodResult = await checkUi({
    url: `${baseUrl}/fixture-good.html`,
    viewport: { width: 1440, height: 900 },
    styleId: "obsidian-craft",
  });
  assert.equal(
    goodResult.summary.errors,
    0,
    `fixture-good.html must have 0 errors, got: ${JSON.stringify(goodResult.issues)}`,
  );
  assert.ok(
    goodResult.score >= 95,
    `fixture-good.html must score >= 95/100, got ${goodResult.score} (${JSON.stringify(goodResult.issues)})`,
  );
  assert.equal(goodResult.passed, true);
  log(`Calibration fixture-good passed: score=${goodResult.score}/100, errors=0.`);

  // 2. Defect & style-drift detection on fixture-bad.html
  log("Testing fixture-bad.html (defects + style-drift) and generating assets/audit-preview.png...");
  const badResult = await checkUi({
    url: `${baseUrl}/fixture-bad.html`,
    viewport: { width: 1440, height: 900 },
    screenshotPath: previewPath,
    fullPage: false,
  });

  assert.equal(badResult.passed, false, "Broken fixture must fail audit");
  assert.ok(badResult.score < 50, `Expected low score on broken fixture, got ${badResult.score}`);
  const badCategories = new Set(badResult.issues.map((i) => i.category));
  for (const required of [
    "overflow",
    "overlap",
    "contrast",
    "tap-target",
    "alignment",
    "ai-slop",
  ] as const) {
    assert.ok(
      badCategories.has(required),
      `Expected category "${required}" in fixture-bad issues, got: ${Array.from(badCategories).join(", ")}`,
    );
  }
  for (const issue of badResult.issues) {
    assert.ok(
      typeof issue.suggestedFix === "string" && issue.suggestedFix.length > 8,
      `Every issue must include a concrete suggestedFix (missing on ${issue.id})`,
    );
  }
  assert.ok(existsSync(previewPath) && statSync(previewPath).size > 10_000);

  const driftResult = await checkUi({
    url: `${baseUrl}/fixture-bad.html`,
    viewport: { width: 1440, height: 900 },
    styleId: "obsidian-craft",
  });
  const driftIssues = driftResult.issues.filter((i) => i.category === "style-drift");
  assert.ok(
    driftIssues.length >= 2,
    `Expected >= 2 style-drift issues on fixture-bad with obsidian-craft, got ${driftIssues.length}`,
  );
  log(
    `fixture-bad passed: score=${badResult.score}/100, errors=${badResult.summary.errors}, warnings=${badResult.summary.warnings}, style-drift=${driftIssues.length}`,
  );

  // 3. Session diffing & layout/hierarchy verification on mutable /diff-test
  log("Testing checkUi v2 alignment, hierarchy, and session diffing over local HTTP...");
  const diffUrl = `${baseUrl}/diff-test`;
  setDiffFixed(false);
  const firstRun = await checkUi({ url: diffUrl, viewport: { width: 1440, height: 900 } });
  assert.equal(firstRun.diff, undefined, "First run on a URL must not have a diff");

  const v2Categories = new Set(firstRun.issues.map((i) => i.category));
  assert.ok(v2Categories.has("alignment"), `Expected alignment issue, got: ${Array.from(v2Categories).join(", ")}`);
  assert.ok(v2Categories.has("hierarchy"), `Expected hierarchy issue, got: ${Array.from(v2Categories).join(", ")}`);

  setDiffFixed(true);
  const secondRun = await checkUi({ url: diffUrl, viewport: { width: 1440, height: 900 } });
  assert.ok(secondRun.diff, "Second run on same URL must include diff");
  assert.equal(secondRun.diff.previousScore, firstRun.score);
  assert.ok(secondRun.diff.scoreDelta > 0, `Expected positive scoreDelta, got ${secondRun.diff.scoreDelta}`);
  assert.ok(secondRun.diff.fixedCount >= 2, `Expected >= 2 fixed issues, got ${secondRun.diff.fixedCount}`);
  assert.equal(secondRun.diff.newRegressions.length, 0, "Fix must introduce zero regressions");
  assert.equal(secondRun.passed, true, "Fixed page must pass audit");

  // 4. Verify demo-after.html scores >= 95/100 with 0 errors under obsidian-craft compliance
  log("Auditing demo-after.html with obsidian-craft compliance...");
  const afterAudit = await checkUi({
    url: `${baseUrl}/demo-after.html`,
    viewport: { width: 1280, height: 800 },
    styleId: "obsidian-craft",
  });
  assert.equal(
    afterAudit.summary.errors,
    0,
    `demo-after.html must have 0 errors, got: ${JSON.stringify(afterAudit.issues)}`,
  );
  assert.ok(
    afterAudit.score >= 95,
    `demo-after.html must score >= 95/100, got ${afterAudit.score} (${JSON.stringify(afterAudit.issues)})`,
  );
  log(
    `Checker v2 passed: diff +${secondRun.diff.scoreDelta} pts (fixed=${secondRun.diff.fixedCount}), demo-after score=${afterAudit.score}/100`,
  );
}

async function generateBeforeAfterComposite(baseUrl: string): Promise<void> {
  log("Generating assets/before-after.png side-by-side visual proof...");
  mkdirSync(dirname(beforeAfterPath), { recursive: true });

  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    await page.goto(`${baseUrl}/demo-before.html`, { waitUntil: "load" });
    const beforeBuf = await page.screenshot({ type: "png" });

    await page.goto(`${baseUrl}/demo-after.html`, { waitUntil: "load" });
    const afterBuf = await page.screenshot({ type: "png" });

    const beforeDataUri = `data:image/png;base64,${beforeBuf.toString("base64")}`;
    const afterDataUri = `data:image/png;base64,${afterBuf.toString("base64")}`;

    const compositePage = await browser.newPage({
      viewport: { width: 1600, height: 590 },
      deviceScaleFactor: 2,
    });

    await compositePage.setContent(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #080A0D;
      color: #F1F5F9;
      font-family: "IBM Plex Mono", "Cascadia Code", Consolas, ui-monospace, monospace;
      padding: 28px 32px 32px;
      width: 1600px;
      height: 590px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      height: 100%;
    }
    .panel {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .label-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
      letter-spacing: 0.04em;
    }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      display: inline-block;
    }
    .dot.bad { background: #FB7185; }
    .dot.good { background: #4ADE80; }
    .meta {
      color: #94A3B8;
      font-size: 12px;
    }
    .frame {
      border: 1px solid #262E3A;
      border-radius: 8px;
      overflow: hidden;
      background: #0B0D10;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
      line-height: 0;
    }
    .frame.good {
      border-color: #3B4657;
    }
    img {
      width: 100%;
      height: auto;
      display: block;
    }
  </style>
</head>
<body>
  <div class="grid">
    <div class="panel">
      <div class="label-row">
        <span class="tag"><span class="dot bad"></span>Without art-director</span>
        <span class="meta">Generic AI template</span>
      </div>
      <div class="frame">
        <img src="${beforeDataUri}" alt="Without art-director" />
      </div>
    </div>
    <div class="panel">
      <div class="label-row">
        <span class="tag"><span class="dot good"></span>With art-director</span>
        <span class="meta">obsidian-terminal + asymmetric blueprint</span>
      </div>
      <div class="frame good">
        <img src="${afterDataUri}" alt="With art-director" />
      </div>
    </div>
  </div>
</body>
</html>`);

    await compositePage.screenshot({ path: beforeAfterPath, type: "png" });
  } finally {
    await browser.close();
  }

  assert.ok(existsSync(beforeAfterPath) && statSync(beforeAfterPath).size > 20_000);
  log(`Saved side-by-side proof to ${beforeAfterPath}`);
}

async function testMcpStdio(): Promise<void> {
  log("Testing MCP stdio server handshake and 4-tool registration...");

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
      clientInfo: { name: "verify-script", version: "0.2.0" },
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
  assert.deepEqual(toolNames, ["check_ui", "extract_style", "get_layout", "pick_style"]);
  log(`MCP stdio passed: registered tools = ${toolNames.join(", ")}`);
}

async function main(): Promise<void> {
  const { server, baseUrl, setDiffFixed } = await startFixtureServer();
  try {
    await testPickerAndLayouts();
    await testExtractor(baseUrl);
    await testCalibrationAndChecker(baseUrl, setDiffFixed);
    await generateBeforeAfterComposite(baseUrl);
    await testMcpStdio();
    log("All v0.2 verification checks passed.");
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
}

main().catch((err: unknown) => {
  process.stderr.write(
    `[verify] FAILED: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`,
  );
  process.exit(1);
});
