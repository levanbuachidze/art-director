import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { checkUi, clearAuditSession } from "../dist/checker.js";
import { extractStyle } from "../dist/extractor.js";
import { getLayout, loadLayouts, pickStyle } from "../dist/picker.js";

const execFileAsync = promisify(execFile);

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
    body { font-family: system-ui, sans-serif; font-size: 16px; background: #ffffff; color: #0f172a; }
    .container { max-width: 1120px; margin: 0 auto; padding: 32px 0; }
    .misaligned { max-width: 1120px; margin: 0 auto; padding: 24px 0; transform: translateX(10px); }
    h1 { font-size: 56px; line-height: 1.05; }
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
    body { font-family: system-ui, sans-serif; font-size: 16px; background: #ffffff; color: #0f172a; }
    .container { max-width: 1120px; margin: 0 auto; padding: 32px 0; }
    h1 { font-size: 56px; line-height: 1.05; }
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

async function testPickerLayoutsAndStacks(): Promise<void> {
  log("Testing pickStyle diversity, stack auto-detection, and anti-slop v2 layouts...");
  const darkPick = pickStyle({
    product: "TraceDB",
    domain: "developer-tools",
    tone: "technical",
    mode: "dark",
  });
  const darkPick2 = pickStyle({
    product: "TraceDB",
    domain: "developer-tools",
    tone: "technical",
    mode: "dark",
  });
  assert.deepEqual(darkPick, darkPick2, "pickStyle must be strictly deterministic");
  assert.equal(darkPick.style.id, "obsidian-terminal");

  // Tech queries without mode:dark should not blindly default to flat dark slate
  const lightTechPick = pickStyle({
    product: "TraceDB",
    domain: "developer-tools",
    tone: "technical",
  });
  assert.equal(lightTechPick.style.id, "architectural-mono");
  assert.equal(lightTechPick.style.mode, "light");

  // Stack auto-detection across tailwind-v4, tailwind-v3, and plain css
  const tmpBase = mkdtempSync(join(tmpdir(), "art-director-stack-"));
  try {
    const tw4Dir = join(tmpBase, "next-tw4");
    const tw3Dir = join(tmpBase, "vite-tw3");
    const cssDir = join(tmpBase, "plain-css");
    mkdirSync(tw4Dir, { recursive: true });
    mkdirSync(tw3Dir, { recursive: true });
    mkdirSync(cssDir, { recursive: true });

    writeFileSync(
      join(tw4Dir, "package.json"),
      JSON.stringify({ dependencies: { next: "^15.0.0", tailwindcss: "^4.1.0" } }),
    );
    writeFileSync(
      join(tw3Dir, "package.json"),
      JSON.stringify({ devDependencies: { vite: "^6.0.0", tailwindcss: "^3.4.17" } }),
    );
    writeFileSync(join(cssDir, "package.json"), JSON.stringify({ name: "plain-app" }));

    const r4 = pickStyle({ product: "TraceDB", domain: "developer-tools", projectDir: tw4Dir });
    assert.equal(r4.detectedStack.framework, "next");
    assert.equal(r4.detectedStack.format, "tailwind-v4");
    assert.ok(r4.tokenSnippet.includes("@theme"));

    const r3 = pickStyle({ product: "TraceDB", domain: "developer-tools", projectDir: tw3Dir });
    assert.equal(r3.detectedStack.framework, "vite");
    assert.equal(r3.detectedStack.format, "tailwind-v3");
    assert.ok(r3.tokenSnippet.includes("theme: {"));

    const rc = pickStyle({ product: "TraceDB", domain: "developer-tools", projectDir: cssDir });
    assert.equal(rc.detectedStack.framework, "plain");
    assert.equal(rc.detectedStack.format, "css");
    assert.ok(rc.tokenSnippet.startsWith(":root {"));
  } finally {
    rmSync(tmpBase, { recursive: true, force: true });
  }

  const layouts = loadLayouts();
  for (const bp of layouts) {
    assert.ok(bp.tailwindSkeleton.includes("var(--bg)"));
    assert.ok(!bp.tailwindSkeleton.includes(">01<"), `Layout ${bp.id} must not include 01-04 slop`);
  }

  const landing = getLayout({ pageType: "landing", product: "Meterline" });
  assert.equal(landing.layout.id, "landing-asymmetric-editorial");
  assert.ok(landing.tailwindSkeleton.includes("text-6xl"));
  log("Picker, stack detection, and anti-slop v2 layout checks passed.");
}

async function testExtractor(baseUrl: string): Promise<void> {
  log("Testing visual-area weighted extractStyle against Swiss Editorial demo-after.html...");
  const result = await extractStyle({
    url: `${baseUrl}/demo-after.html`,
    viewport: "desktop",
    format: "tailwind-v3",
  });

  assert.equal(result.mode, "light", "demo-after.html must be detected as light mode");
  assert.equal(result.palette.bg, "#F6F4EF", `Expected bg #F6F4EF, got ${result.palette.bg}`);
  assert.equal(result.palette.accent, "#C8371D", `Expected accent #C8371D, got ${result.palette.accent}`);
  assert.equal(result.geometry.dominantRadius, "4px");
  assert.equal(result.detectedStack.format, "tailwind-v3");
  assert.ok(result.tokenSnippet.includes("theme: {"));
  assert.equal(result.styleContract.length, 5);
  log(
    `Extractor passed: bg=${result.palette.bg}, surface=${result.palette.surface}, accent=${result.palette.accent}, radius=${result.geometry.dominantRadius}`,
  );
}

async function testCalibrationAndCheckerV4(
  baseUrl: string,
  setDiffFixed: (fixed: boolean) => void,
): Promise<void> {
  clearAuditSession();

  // 1. False-positive calibration: fixture-good.html (desktop 32px nav links, alt="", bold H1, obsidian-craft)
  log("Testing calibration fixture-good.html under v0.4 rules...");
  const goodResult = await checkUi({
    url: `${baseUrl}/fixture-good.html`,
    viewportPreset: "desktop",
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
  assert.ok(goodResult.visualCritiqueChecklist.length >= 4, "Must include visualCritiqueChecklist");
  assert.ok(goodResult.critiqueReminder.length > 20, "Must include critiqueReminder");

  // Verify viewport-aware tap target fires on touch (mobile) for 32px nav links, NOT on desktop
  const mobileGood = await checkUi({
    url: `${baseUrl}/fixture-good.html`,
    viewportPreset: "mobile",
  });
  assert.ok(
    mobileGood.issues.some((i) => i.category === "tap-target" && i.severity === "warning"),
    "32px nav links should warn on mobile touch viewports",
  );
  log(`Calibration fixture-good passed: desktop=${goodResult.score}/100 (0 errors), mobile tap-target awareness verified.`);

  // 2. Defect, anti-slop v2, deduplication, and clean vs. redline screenshots on fixture-bad.html
  log("Testing fixture-bad.html (v0.4 anti-slop v2, deduplication, scale, measure, a11y/focus)...");
  const tmpCleanDir = mkdtempSync(join(tmpdir(), "art-director-clean-"));
  const cleanPreviewPath = join(tmpCleanDir, "clean.png");
  try {
    const badResult = await checkUi({
      url: `${baseUrl}/fixture-bad.html`,
      viewport: { width: 1440, height: 900 },
      screenshotPath: previewPath,
      cleanScreenshotPath: cleanPreviewPath,
      annotate: true,
      fullPage: false,
    });

    assert.equal(badResult.passed, false);
    assert.ok(existsSync(previewPath) && statSync(previewPath).size > 10_000);
    assert.ok(existsSync(cleanPreviewPath) && statSync(cleanPreviewPath).size > 10_000);
    assert.notEqual(
      statSync(previewPath).size,
      statSync(cleanPreviewPath).size,
      "Redline annotated screenshot and clean screenshot must differ",
    );

    const allMessages = badResult.issues.map((i) => i.message.toLowerCase());
    assert.ok(allMessages.some((m) => m.includes("timid display scale")), "Must catch timid H1 scale");
    assert.ok(allMessages.some((m) => m.includes("eyebrow spam")), "Must catch eyebrow spam");
    assert.ok(allMessages.some((m) => m.includes("nested bordered boxes")), "Must catch nested bordered boxes");
    assert.ok(allMessages.some((m) => m.includes("01/02/03")), "Must catch 01-03 indexed rows cliche");
    assert.ok(allMessages.some((m) => m.includes("4-column stat strip")), "Must catch 4-stat strip cliche");
    assert.ok(allMessages.some((m) => m.includes("line measure")), "Must catch overly wide prose measure");
    assert.ok(allMessages.some((m) => m.includes("focus ring")), "Must catch suppressed focus ring");
    assert.ok(allMessages.some((m) => m.includes("unlabeled")), "Must catch unlabeled icon button");
    assert.ok(allMessages.some((m) => m.includes("heading level skipped")), "Must catch heading skip");

    const dupAltIssue = badResult.issues.find(
      (i) => i.category === "accessibility" && i.selector === "img.missing-alt-img",
    );
    assert.ok(dupAltIssue, "Must detect missing alt on non-decorative <img>");
    assert.equal(dupAltIssue.count, 2, `Expected deduplicated count=2 on img.missing-alt-img, got ${dupAltIssue.count}`);

    log(
      `fixture-bad passed: score=${badResult.score}/100, errors=${badResult.summary.errors}, warnings=${badResult.summary.warnings}, dedup img(x${dupAltIssue.count})`,
    );
  } finally {
    rmSync(tmpCleanDir, { recursive: true, force: true });
  }

  // 3. Session diffing over local HTTP
  log("Testing checkUi session diffing over local HTTP...");
  const diffUrl = `${baseUrl}/diff-test`;
  setDiffFixed(false);
  const firstRun = await checkUi({ url: diffUrl, viewport: { width: 1440, height: 900 } });
  assert.equal(firstRun.diff, undefined);

  setDiffFixed(true);
  const secondRun = await checkUi({ url: diffUrl, viewport: { width: 1440, height: 900 } });
  assert.ok(secondRun.diff);
  assert.ok(secondRun.diff.scoreDelta > 0);
  assert.ok(secondRun.diff.fixedCount >= 2);
  assert.equal(secondRun.diff.newRegressions.length, 0);
  assert.equal(secondRun.passed, true);

  // 4. Verify demo-after.html (Swiss Editorial light + interactive cap simulator) scores 100/100
  const afterAudit = await checkUi({
    url: `${baseUrl}/demo-after.html`,
    viewport: { width: 1280, height: 800 },
    styleId: "swiss-editorial",
  });
  assert.equal(afterAudit.summary.errors, 0, `demo-after errors: ${JSON.stringify(afterAudit.issues)}`);
  assert.ok(
    afterAudit.score >= 95,
    `demo-after must score >= 95/100 under swiss-editorial, got ${afterAudit.score}: ${JSON.stringify(afterAudit.issues)}`,
  );
  log(`Checker v4 passed: diff +${secondRun.diff.scoreDelta} pts, demo-after=${afterAudit.score}/100`);
}

async function testCliInitAndJson(baseUrl: string): Promise<void> {
  log("Testing CLI init --dry-run and --extract / --check --json --compact...");
  const tmpDir = mkdtempSync(join(tmpdir(), "art-director-init-"));
  try {
    const { stdout: initOut } = await execFileAsync(
      process.execPath,
      [serverEntry, "init", "--target", "all", "--dir", tmpDir, "--dry-run", "--json"],
      { encoding: "utf8" },
    );
    const initJson = JSON.parse(initOut) as { dryRun: boolean; actions: Array<{ path: string }> };
    assert.equal(initJson.dryRun, true);
    assert.ok(initJson.actions.length >= 2);
    assert.equal(existsSync(join(tmpDir, ".agents/skills/art-director/SKILL.md")), false);

    const { stdout: extractOut } = await execFileAsync(
      process.execPath,
      [serverEntry, "--extract", `${baseUrl}/demo-after.html`, "--json", "--compact"],
      { encoding: "utf8" },
    );
    const extractJson = JSON.parse(extractOut) as { palette: { bg: string } };
    assert.equal(extractJson.palette.bg, "#F6F4EF");

    const { stdout: checkOut } = await execFileAsync(
      process.execPath,
      [
        serverEntry,
        "--check",
        `${baseUrl}/fixture-good.html`,
        "--style",
        "obsidian-craft",
        "--json",
        "--compact",
      ],
      { encoding: "utf8" },
    );
    const checkJson = JSON.parse(checkOut) as {
      passed: boolean;
      score: number;
      visualCritiqueChecklist: string[];
    };
    assert.equal(checkJson.passed, true);
    assert.ok(checkJson.score >= 95);
    assert.ok(checkJson.visualCritiqueChecklist.length >= 4);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
  log("CLI init --dry-run and --json --compact checks passed.");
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
      background: #141413;
      color: #F6F4EF;
      font-family: "IBM Plex Mono", "Cascadia Code", Consolas, ui-monospace, monospace;
      padding: 28px 32px 32px;
      width: 1600px;
      height: 590px;
    }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; height: 100%; }
    .panel { display: flex; flex-direction: column; gap: 12px; }
    .label-row { display: flex; align-items: center; justify-content: space-between; font-size: 13px; letter-spacing: 0.04em; }
    .tag { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; text-transform: uppercase; }
    .dot { width: 8px; height: 8px; border-radius: 9999px; display: inline-block; }
    .dot.bad { background: #FB7185; }
    .dot.good { background: #4ADE80; }
    .meta { color: #A8A29E; font-size: 12px; }
    .frame { border: 1px solid #2C2B29; border-radius: 8px; overflow: hidden; background: #0B0D10; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45); line-height: 0; }
    .frame.good { border-color: #44403C; }
    img { width: 100%; height: auto; display: block; }
  </style>
</head>
<body>
  <div class="grid">
    <div class="panel">
      <div class="label-row">
        <span class="tag"><span class="dot bad"></span>Without art-director</span>
        <span class="meta">Generic AI template</span>
      </div>
      <div class="frame"><img src="${beforeDataUri}" alt="Without art-director" /></div>
    </div>
    <div class="panel">
      <div class="label-row">
        <span class="tag"><span class="dot good"></span>With art-director</span>
        <span class="meta">swiss-editorial + live interactive ledger</span>
      </div>
      <div class="frame good"><img src="${afterDataUri}" alt="With art-director" /></div>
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

  child.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "verify-script", version: "0.4.0" },
      },
    })}\n`,
  );
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })}\n`);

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
    await testPickerLayoutsAndStacks();
    await testExtractor(baseUrl);
    await testCalibrationAndCheckerV4(baseUrl, setDiffFixed);
    await testCliInitAndJson(baseUrl);
    await generateBeforeAfterComposite(baseUrl);
    await testMcpStdio();
    log("All v0.4 verification checks passed.");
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
