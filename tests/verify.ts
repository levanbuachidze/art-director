import assert from "node:assert/strict";
import { execFile, spawn, spawnSync } from "node:child_process";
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
import ts from "typescript";
import { chromium } from "playwright";
import { checkUi, clearAuditSession } from "../dist/checker.js";
import { sourceCommercialAssets, type AssetInput } from "../dist/assets.js";
import { blockNames, getSectionBlock } from "../dist/registry.js";
import { fromOklch, swapBrand, toOklch } from "../dist/color.js";
import { extractStyle } from "../dist/extractor.js";
import {
  getCraftKit,
  getCreativeBrief,
  getLayout,
  getStyleById,
  loadLayouts,
  loadStyles,
  pickStyle,
} from "../dist/picker.js";

const execFileAsync = promisify(execFile);

const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const testsDir = resolve(rootDir, "tests");
const previewPath = resolve(rootDir, "assets/audit-preview.png");
const beforeAfterPath = resolve(rootDir, "assets/before-after.png");
const serverEntry = resolve(rootDir, "dist/index.js");

function log(msg: string): void {
  process.stderr.write(`[verify] ${msg}\n`);
}

const LOCAL_SERVICE_TRUST_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Local Service Authentic Google Proof</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' fill='%231E3A2F'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Architectural Courtyard Restoration" />
  <meta property="og:description" content="Local courtyard restoration studio with verified reviews." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #F7F5F0; color: #161917; font-family: "Plus Jakarta Sans", system-ui, sans-serif; font-size: 15px; }
    main { max-width: 1120px; margin: 0 auto; padding: 48px 32px; }
    h1 { font-family: "Instrument Serif", serif; font-size: 64px; line-height: 1.0; text-wrap: balance; }
    p { margin-top: 14px; max-width: 52ch; color: #595C56; }
    .trust { display: inline-flex; align-items: center; gap: 8px; margin-top: 14px; font-size: 13px; color: #595C56; }
    .cta { display: inline-flex; margin-top: 20px; padding: 12px 22px; border-radius: 9999px; background: #1E3A2F; color: #F7F5F0; text-decoration: none; box-shadow: 0 4px 14px rgba(30,58,47,0.22), inset 0 1px 0 rgba(255,255,255,0.22); transition: transform 150ms ease; border: none; cursor: pointer; }
    .cta:hover { transform: translateY(-1px); }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <main>
    <h1>Architectural Courtyard Restoration</h1>
    <p>Local landscaping studio with verified 4-color Google mark and gold stars plus Instrument Serif font-class tolerance.</p>
    <div class="trust">
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/>
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.8-5H1.2v3.1C3.2 21.3 7.3 24 12 24z"/>
        <path fill="#FBBC05" d="M5.2 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V6.7H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l4-3.1z"/>
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5C18 1.1 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.7l4 3.1c.9-2.9 3.6-5 6.8-5z"/>
      </svg>
      <span style="color:#FBBC05;">&#9733;&#9733;&#9733;&#9733;&#9733;</span>
      <span>5.0 on Google Reviews</span>
    </div>
    <div><button type="button" class="cta" id="consult-btn" onclick="this.textContent='Requested'">Book consultation</button></div>
    <canvas width="360" height="180" style="display:block;margin-top:24px;background:#121916;border-radius:12px;"></canvas>
  </main>
</body>
</html>`;

const HARSH_HEADER_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Harsh Sticky Header Check</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #0B0D10; color: #F1F5F9; font-family: Arial, sans-serif; font-size: 16px; }
    header { position: sticky; top: 0; height: 64px; background: #FFFFFF; color: #111111; display: flex; align-items: center; padding: 0 32px; }
    section { min-height: 480px; background: #0B0D10; padding: 48px 32px; }
    h1 { font-size: 56px; font-family: Arial, sans-serif; }
    a.cta { display: inline-block; margin-top: 20px; padding: 12px 20px; background: #E5A93C; color: #0B0D10; text-decoration: none; }
  </style>
</head>
<body>
  <header><span>HarshBar</span></header>
  <section>
    <h1>Solid White Sticky Bar Over Dark Hero</h1>
    <a class="cta" href="#start">Continue</a>
  </section>
</body>
</html>`;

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
  <title>Telemetry Ledger — Production Reference</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' fill='%230f52ba'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Telemetry Ledger" />
  <meta property="og:description" content="Deterministic metering ledger with zero dropped events." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, sans-serif; font-size: 16px; background: #ffffff; color: #0f172a; }
    .container { max-width: 1120px; margin: 0 auto; padding: 32px 0; }
    h1 { font-size: 56px; line-height: 1.05; }
    .hero-ctas { display: flex; gap: 12px; margin-top: 20px; }
    .cta { display: inline-block; padding: 12px 18px; background: #0f52ba; color: #ffffff; text-decoration: none; border-radius: 9999px; border: none; font-weight: 600; box-shadow: 0 4px 12px rgba(15,82,186,0.24), inset 0 1px 0 rgba(255,255,255,0.22); cursor: pointer; transition: transform 150ms ease, background-color 150ms ease; }
    .cta:hover { transform: translateY(-1px); background: #0a3e8f; }
    .cta-secondary { display: inline-block; padding: 12px 18px; background: transparent; color: #0f172a; border: 1px solid #cbd5e1; text-decoration: none; border-radius: 9999px; font-weight: 500; }
    .cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-top: 28px; }
    .card { background: #f8fafc; border: 1px solid #cbd5e1; padding: 20px; border-radius: 16px; min-height: 150px; }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <main>
    <section class="container" id="sec-hero">
      <h1>Telemetry Ledger</h1>
      <div class="hero-ctas">
        <button type="button" class="cta" id="cta-1" onclick="this.setAttribute('data-started','true');this.textContent='Started'">Start Free</button>
        <a href="#sec-cards" class="cta-secondary" id="cta-2">Read Docs</a>
      </div>
      <canvas width="400" height="180" style="display:block;margin-top:20px;background:#0f172a;border-radius:8px;"></canvas>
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

const UNIFIED_HTML_STAGE_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verve — Unified AI Product Workspace</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' rx='4' fill='%23111214'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Verve — Unified AI Product Workspace" />
  <meta property="og:description" content="Cluster customer transcripts and sync prioritized specs straight to engineering." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    a:focus-visible, button:focus-visible { outline: 2px solid #111214; outline-offset: 2px; }
    body { background: #FAF9F6; color: #111214; font-family: "DM Sans", system-ui, sans-serif; font-size: 15px; line-height: 1.5; }
    header { position: sticky; top: 0; z-index: 20; height: 60px; padding: 0 24px; display: flex; align-items: center; justify-content: space-between; background: rgba(250,249,246,0.85); backdrop-filter: blur(14px); border-bottom: 1px solid #E5E2DA; }
    .brand { font-family: "Plus Jakarta Sans", system-ui, sans-serif; font-weight: 700; color: #111214; text-decoration: none; min-height: 40px; display: inline-flex; align-items: center; }
    nav { display: flex; gap: 20px; align-items: center; }
    nav a { color: #5A5E66; text-decoration: none; font-size: 14px; padding: 6px 4px; }
    button { font-family: inherit; }
    .mob-btn { display: none; width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #E5E2DA; background: #FFFFFF; color: #111214; cursor: pointer; }
    main { max-width: 1160px; margin: 0 auto; padding: 36px 24px 56px; }
    .hero-head { max-width: 680px; margin: 0 auto; text-align: center; }
    h1 { font-family: "Plus Jakarta Sans", system-ui, sans-serif; font-size: 54px; line-height: 1.03; letter-spacing: -0.025em; word-spacing: 0.02em; text-wrap: balance; }
    .lead { margin: 14px auto 0; max-width: 52ch; color: #5A5E66; }
    .cta { margin-top: 20px; display: inline-flex; align-items: center; min-height: 44px; padding: 0 22px; border-radius: 9999px; border: none; background: linear-gradient(180deg, #24262B 0%, #111214 100%); color: #FAF9F6; font-weight: 600; font-size: 14px; cursor: pointer; box-shadow: 0 6px 16px rgba(17,18,20,0.16), inset 0 1px 0 rgba(255,255,255,0.20); transition: transform 160ms ease, filter 160ms ease; }
    .cta:hover { transform: translateY(-1px); filter: brightness(1.08); }
    .stage-frame { margin-top: 28px; padding: 8px; border-radius: 22px; background: #FFFFFF; border: 1px solid #E5E2DA; box-shadow: 0 18px 44px rgba(17,18,20,0.07); }
    .stage-inner { border-radius: 14px; background: #FAF9F6; overflow: hidden; }
    .stage-top { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid #E5E2DA; font-size: 12px; color: #5A5E66; }
    .tabs { display: inline-flex; gap: 4px; padding: 3px; border-radius: 9999px; background: #F1EFEA; }
    .tab-btn { min-height: 36px; padding: 0 12px; border-radius: 9999px; border: none; background: transparent; color: #5A5E66; font-size: 12px; cursor: pointer; }
    .tab-btn[aria-selected="true"] { background: #FFFFFF; color: #111214; font-weight: 600; box-shadow: 0 1px 3px rgba(17,18,20,0.08); }
    .stage-grid { display: grid; grid-template-columns: 1fr 1fr; }
    .pane { padding: 20px; font-size: 13px; }
    .pane + .pane { border-left: 1px solid #E5E2DA; }
    @media (max-width: 480px) {
      nav { display: none; }
      .mob-btn { display: inline-flex; align-items: center; justify-content: center; }
      main { padding: 20px 16px 40px; }
      h1 { font-size: 32px; }
      .tab-btn { min-height: 40px; }
      .stage-grid { grid-template-columns: 1fr; }
      .pane + .pane { border-left: none; border-top: 1px solid #E5E2DA; }
    }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/">Verve</a>
    <nav><a href="#stage">Workspace</a><a href="#queue">Queue</a><a href="#specs">Specs</a></nav>
    <button type="button" class="mob-btn" id="mob-toggle" aria-label="Open menu" aria-expanded="false" onclick="this.setAttribute('aria-expanded', this.getAttribute('aria-expanded') === 'true' ? 'false' : 'true')">Menu</button>
  </header>
  <main>
    <div class="hero-head">
      <h1>Turn customer calls into shippable product specs.</h1>
      <p class="lead">Cluster recurring customer friction and sync scoped issues directly to engineering without manual triage.</p>
      <button type="button" class="cta" id="sandbox-btn" onclick="document.getElementById('pane-out').textContent='Synced 14 webhook retry reports to ENG-402'">Inspect live queue</button>
    </div>
    <div id="stage" class="stage-frame" data-hero-stage>
      <div class="stage-inner">
        <div class="stage-top">
          <span>triage-queue / active</span>
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn" role="tab" aria-selected="true">Clusters</button>
            <button type="button" class="tab-btn" role="tab" aria-selected="false" onclick="this.setAttribute('aria-selected','true');document.getElementById('pane-out').textContent='Showing 14 verified transcript excerpts'">Evidence</button>
          </div>
        </div>
        <div class="stage-grid">
          <div class="pane"><strong>Webhook retry backoff</strong><p style="margin-top:6px;color:#5A5E66;">Reported across 14 onboarding sessions on EU edge nodes.</p></div>
          <div class="pane"><strong id="pane-out">Proposed spec ready for review</strong><p style="margin-top:6px;color:#5A5E66;">Add exponential retry jitter and dead-letter payload inspection.</p><canvas width="320" height="128" style="display:block;width:100%;height:128px;margin-top:12px;border-radius:10px;background:#F1EFEA;" aria-label="Cluster signal density"></canvas></div>
        </div>
      </div>
    </div>
  </main>
</body>
</html>`;

const UNIFIED_DARK_STAGE_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kestrel: AI Research Synthesis Workspace</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' rx='4' fill='%23E07A5F'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Kestrel: AI Research Synthesis Workspace" />
  <meta property="og:description" content="Index field notes, extract cited patterns, and keep synthesis streams calm on obsidian dark." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    a:focus-visible, button:focus-visible { outline: 2px solid #E07A5F; outline-offset: 2px; }
    body { background: #090A0D; color: #F4F5F7; font-family: "Inter", system-ui, sans-serif; font-size: 15px; line-height: 1.5; }
    header { position: sticky; top: 0; z-index: 20; height: 60px; padding: 0 24px; display: flex; align-items: center; justify-content: space-between; background: rgba(9,10,13,0.82); backdrop-filter: blur(14px); border-bottom: 1px solid #232732; }
    .brand { font-family: "Bricolage Grotesque", system-ui, sans-serif; font-weight: 700; color: #F4F5F7; text-decoration: none; min-height: 40px; display: inline-flex; align-items: center; }
    nav { display: flex; gap: 20px; align-items: center; }
    nav a { color: #8E95A2; text-decoration: none; font-size: 14px; padding: 6px 4px; }
    button { font-family: inherit; }
    .mob-btn { display: none; width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #232732; background: #111318; color: #F4F5F7; cursor: pointer; }
    main { max-width: 1160px; margin: 0 auto; padding: 36px 24px 56px; }
    .hero-head { max-width: 680px; margin: 0 auto; text-align: center; }
    h1 { font-family: "Bricolage Grotesque", system-ui, sans-serif; font-size: 54px; line-height: 1.03; letter-spacing: -0.025em; word-spacing: 0.02em; text-wrap: balance; }
    .lead { margin: 14px auto 0; max-width: 52ch; color: #8E95A2; }
    .cta { margin-top: 20px; display: inline-flex; align-items: center; min-height: 44px; padding: 0 22px; border-radius: 9999px; border: none; background: linear-gradient(180deg, #FFFFFF 0%, #F4F5F7 100%); color: #090A0D; font-weight: 700; font-size: 14px; cursor: pointer; box-shadow: 0 6px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.85); transition: transform 160ms ease, background-color 160ms ease; }
    .cta:hover { transform: translateY(-1px); background: #FFFFFF; }
    .stage-frame { margin-top: 28px; padding: 8px; border-radius: 22px; background: #111318; border: 1px solid #232732; box-shadow: 0 24px 60px rgba(0,0,0,0.52); }
    .stage-inner { border-radius: 14px; background: #090A0D; overflow: hidden; }
    .stage-top { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid #232732; font-size: 12px; color: #8E95A2; }
    .tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 16px; background: #14171F; }
    .tab-btn { min-height: 36px; padding: 0 12px; border-radius: 12px; border: none; background: transparent; color: #8E95A2; font-size: 12px; cursor: pointer; }
    .tab-btn[aria-selected="true"] { background: #232836; color: #F4F5F7; font-weight: 600; box-shadow: 0 2px 6px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.12); }
    .stage-grid { display: grid; grid-template-columns: 1fr 1fr; }
    .pane { padding: 20px; font-size: 13px; }
    .pane + .pane { border-left: 1px solid #232732; }
    @media (max-width: 480px) {
      nav { display: none; }
      .mob-btn { display: inline-flex; align-items: center; justify-content: center; }
      main { padding: 20px 16px 40px; }
      h1 { font-size: 32px; }
      .tab-btn { min-height: 40px; }
      .stage-grid { grid-template-columns: 1fr; }
      .pane + .pane { border-left: none; border-top: 1px solid #232732; }
    }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/">Kestrel</a>
    <nav><a href="#stage">Corpus</a><a href="#stage">Citations</a><a href="#stage">Export</a></nav>
    <button type="button" class="mob-btn" id="dark-mob-toggle" aria-label="Open menu" aria-expanded="false" onclick="this.setAttribute('aria-expanded', this.getAttribute('aria-expanded') === 'true' ? 'false' : 'true')">Menu</button>
  </header>
  <main>
    <div class="hero-head">
      <h1>Synthesize research corpuses with line-level citations.</h1>
      <p class="lead">Cross-reference papers, lab notebooks, and interview audio inside one obsidian workspace with verifiable quotes.</p>
      <button type="button" class="cta" id="dark-cta" onclick="document.getElementById('dark-pane-out').textContent='Verified 28 cited claims across 4 benchmark runs'">Run synthesis pass</button>
    </div>
    <div id="stage" class="stage-frame" data-hero-stage>
      <div class="stage-inner">
        <div class="stage-top">
          <span>corpus / acoustics-v4</span>
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn" role="tab" aria-selected="true">Claims</button>
            <button type="button" class="tab-btn" role="tab" aria-selected="false" onclick="this.setAttribute('aria-selected','true');document.getElementById('dark-pane-out').textContent='Showing 28 pinned source excerpts'">Sources</button>
          </div>
        </div>
        <div class="stage-grid">
          <div class="pane"><strong>Boundary diffraction shift</strong><p style="margin-top:6px;color:#8E95A2;">Observed across 11 anechoic sweeps at 4.2 kHz crossover.</p></div>
          <div class="pane"><strong id="dark-pane-out">Synthesis draft ready for review</strong><p style="margin-top:6px;color:#8E95A2;">Every paragraph links back to timestamped measurement logs.</p><canvas width="320" height="128" style="display:block;width:100%;height:128px;margin-top:12px;border-radius:10px;background:#111318;" aria-label="Anechoic spectrum preview"></canvas></div>
        </div>
      </div>
    </div>
  </main>
</body>
</html>`;

const ZERO_MEDIA_NEON_DARK_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Rook: Cloud Container Runtime</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' rx='4' fill='%2322B8CF'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Rook: Cloud Container Runtime" />
  <meta property="og:description" content="Text-only dark log box with garish neon cyan CTA button." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    a:focus-visible, button:focus-visible { outline: 2px solid #22B8CF; outline-offset: 2px; }
    body { background: #090A0D; color: #F4F5F7; font-family: "DM Sans", system-ui, sans-serif; font-size: 15px; line-height: 1.5; }
    header { position: sticky; top: 0; height: 60px; padding: 0 24px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #232732; background: rgba(9,10,13,0.85); backdrop-filter: blur(12px); }
    .brand { color: #F4F5F7; text-decoration: none; font-weight: 700; }
    nav { display: flex; gap: 18px; }
    nav a { color: #8E95A2; text-decoration: none; font-size: 14px; }
    main { max-width: 1120px; margin: 0 auto; padding: 40px 24px; }
    h1 { font-size: 52px; line-height: 1.04; text-wrap: balance; }
    .lead { margin-top: 12px; max-width: 52ch; color: #8E95A2; }
    .neon-cta { margin-top: 20px; display: inline-flex; align-items: center; min-height: 44px; padding: 0 22px; border-radius: 9999px; border: none; background: #22B8CF; color: #090A0D; font-weight: 700; font-size: 14px; cursor: pointer; box-shadow: 0 6px 24px rgba(34,184,207,0.45), inset 0 1px 0 rgba(255,255,255,0.35); transition: transform 160ms ease, filter 160ms ease; }
    .neon-cta:hover { transform: translateY(-1px); filter: brightness(1.06); }
    .log-box { margin-top: 28px; padding: 20px; border-radius: 20px; background: #111318; border: 1px solid #232732; font-family: ui-monospace, Consolas, monospace; font-size: 13px; color: #8E95A2; }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/">Rook</a>
    <nav><a href="#logs">Runtime</a><a href="#logs">Pricing</a></nav>
  </header>
  <main>
    <h1>Run isolated containers with zero cold starts.</h1>
    <p class="lead">Coded dark log box with zero images, zero videos, zero canvases, and a glowing neon cyan CTA button.</p>
    <button type="button" class="neon-cta" id="neon-cta-btn" onclick="document.getElementById('log-out').textContent='[ok] worker deployed in 42ms'">Deploy now</button>
    <div id="logs" class="log-box" data-hero-stage>
      <div id="log-out">[info] edge-iad-01 ready (0 images, 0 canvases, pure text box)</div>
      <div style="margin-top:8px;">[info] Discord | Telegram | Webhook plain text pills</div>
    </div>
  </main>
</body>
</html>`;

const AI_SAAS_CLICHE_V2_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Rook: Always-On Cloud Runtime</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' rx='4' fill='%23111214'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Rook: Always-On Cloud Runtime" />
  <meta property="og:description" content="Template 6-section SaaS skeleton regression fixture." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    a:focus-visible, button:focus-visible { outline: 2px solid #F4F5F7; outline-offset: 2px; }
    body { background: #090A0D; color: #F4F5F7; font-family: "Inter", system-ui, sans-serif; font-size: 15px; line-height: 1.5; }
    header { height: 60px; padding: 0 32px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #232732; }
    nav { display: flex; gap: 20px; }
    nav a { color: #8E95A2; text-decoration: none; font-size: 14px; }
    section { max-width: 1120px; margin: 0 auto; padding: 40px 24px; }
    h1 { font-size: 56px; line-height: 1.02; letter-spacing: -0.045em; text-wrap: balance; }
    h2 { font-size: 32px; line-height: 1.1; text-wrap: balance; margin-bottom: 16px; }
    .lead { margin-top: 12px; max-width: 52ch; color: #8E95A2; }
    .cta { margin-top: 18px; display: inline-flex; align-items: center; min-height: 44px; padding: 0 22px; border-radius: 9999px; border: none; background: #F4F5F7; color: #090A0D; font-weight: 600; cursor: pointer; box-shadow: 0 6px 16px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.85); transition: transform 160ms ease, background-color 160ms ease; }
    .cta:hover { transform: translateY(-1px); background: #FFFFFF; }
    .logos { display: flex; gap: 28px; align-items: center; border-top: 1px solid #232732; border-bottom: 1px solid #232732; padding: 20px 24px; color: #8E95A2; font-size: 13px; }
    .bento-2x2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
    .bento-card { background: #111318; border: 1px solid #232732; border-radius: 18px; padding: 20px; min-height: 120px; }
    .pricing-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
    .plan { background: #111318; border: 1px solid #232732; border-radius: 18px; padding: 22px; min-height: 170px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 9999px; background: #232836; color: #F4F5F7; font-size: 11px; margin-bottom: 8px; }
    .faq-band { background: #111318; }
    details { border-bottom: 1px solid #232732; padding: 14px 0; }
    summary { cursor: pointer; font-weight: 500; }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <header><strong>Rook</strong><nav><a href="#bento">Features</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></nav></header>
  <main>
    <section id="hero">
      <h1>Always-on cloud for production bots.</h1>
      <p class="lead">Everything you need to run stateful bots with zero friction.</p>
      <button type="button" class="cta" id="start-btn" onclick="this.textContent='Provisioned'">Deploy bot</button>
      <canvas width="480" height="160" style="display:block;margin-top:20px;background:#111318;border-radius:16px;"></canvas>
    </section>
    <section class="logos" id="logo-strip">
      <span>Trusted by engineering teams</span>
      <span>Linear</span><span>Vercel</span><span>Supabase</span><span>Raycast</span>
    </section>
    <section id="bento">
      <h2>Built to keep every worker online.</h2>
      <div class="bento-2x2">
        <article class="bento-card"><h3>Zero cold starts</h3><p>Fast edge boot.</p></article>
        <article class="bento-card"><h3>Instant deploys</h3><p>Push to deploy.</p></article>
        <article class="bento-card"><h3>Live logs</h3><p>Stream stdout.</p></article>
        <article class="bento-card"><h3>Native alerts</h3><p>Webhook notifications.</p></article>
      </div>
    </section>
    <section id="pricing">
      <h2>Flat monthly pricing. No surprise bills.</h2>
      <div class="pricing-3">
        <div class="plan"><h3>Hobby</h3><p>$9/mo for side projects.</p></div>
        <div class="plan"><span class="badge">Most popular</span><h3>Pro</h3><p>$29/mo for production teams.</p></div>
        <div class="plan"><h3>Enterprise</h3><p>$199/mo dedicated clusters.</p></div>
      </div>
    </section>
    <section id="faq" class="faq-band">
      <h2>Answers before you deploy today.</h2>
      <details><summary>How fast are cold starts?</summary><p>Under 150ms.</p></details>
      <details><summary>Can I bring my Dockerfile?</summary><p>Yes.</p></details>
      <details><summary>What happens on OOM?</summary><p>Automatic restart.</p></details>
    </section>
  </main>
</body>
</html>`;

const WARM_CHARCOAL_DIFF_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Spool: Declarative Worker Supervisor</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' rx='4' fill='%23E56B38'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Spool: Declarative Worker Supervisor" />
  <meta property="og:description" content="Replace 40 lines of systemd and Docker restart glue with 4 lines of TOML." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    a:focus-visible, button:focus-visible { outline: 2px solid #E56B38; outline-offset: 2px; }
    body { background: #111110; color: #F3F1EC; font-family: "Inter", system-ui, sans-serif; font-size: 15px; line-height: 1.55; }
    header { position: sticky; top: 0; z-index: 20; height: 60px; padding: 0 28px; display: flex; align-items: center; justify-content: space-between; background: rgba(17,17,16,0.86); backdrop-filter: blur(14px); border-bottom: 1px solid #2C2A26; }
    .brand { font-family: "Bricolage Grotesque", system-ui, sans-serif; font-weight: 700; color: #F3F1EC; text-decoration: none; min-height: 40px; display: inline-flex; align-items: center; }
    nav { display: flex; gap: 20px; align-items: center; }
    nav a { color: #A19E95; text-decoration: none; font-size: 14px; padding: 6px 4px; }
    button { font-family: inherit; }
    .mob-btn { display: none; width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #2C2A26; background: #1A1917; color: #F3F1EC; cursor: pointer; }
    main { max-width: 1180px; margin: 0 auto; padding: 40px 28px 56px; }
    .split { display: grid; grid-template-columns: 5fr 7fr; gap: 36px; align-items: center; }
    h1 { font-family: "Bricolage Grotesque", system-ui, sans-serif; font-size: 52px; font-weight: 700; line-height: 1.03; letter-spacing: -0.025em; word-spacing: 0.02em; text-wrap: balance; }
    .lead { margin-top: 14px; max-width: 44ch; color: #A19E95; }
    .cta { margin-top: 22px; display: inline-flex; align-items: center; min-height: 44px; padding: 0 22px; border-radius: 9999px; border: none; background: linear-gradient(180deg, #FAF8F4 0%, #F3F1EC 100%); color: #111110; font-weight: 600; font-size: 14px; cursor: pointer; box-shadow: 0 6px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.85); transition: transform 160ms ease, background-color 160ms ease; }
    .cta:hover { transform: translateY(-1px); background: #FFFFFF; }
    .diff-frame { border-radius: 20px; padding: 8px; background: #1A1917; border: 1px solid #2C2A26; box-shadow: 0 20px 52px rgba(0,0,0,0.45); }
    .diff-inner { border-radius: 12px; background: #111110; overflow: hidden; }
    .diff-bar { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border-bottom: 1px solid #2C2A26; font-family: "JetBrains Mono", Consolas, monospace; font-size: 12px; color: #A19E95; }
    .seg { display: inline-flex; gap: 4px; padding: 3px; border-radius: 14px; background: #161513; }
    .seg button { min-height: 32px; padding: 0 12px; border-radius: 10px; border: none; background: transparent; color: #A19E95; font-size: 12px; cursor: pointer; }
    .seg button[aria-selected="true"] { background: #2B2925; color: #F3F1EC; font-weight: 600; }
    pre { padding: 18px; font-family: "JetBrains Mono", Consolas, monospace; font-size: 12.5px; line-height: 1.65; color: #F3F1EC; overflow-x: auto; }
    @media (max-width: 768px) {
      header { padding: 0 16px; }
      nav { display: none; }
      .mob-btn { display: inline-flex; align-items: center; justify-content: center; }
      main { padding: 20px 16px 40px; }
      .split { grid-template-columns: 1fr; gap: 20px; }
      .diff-frame { order: -1; }
      h1 { font-size: 34px; }
      .seg button { min-height: 40px; }
    }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/">Spool</a>
    <nav><a href="#diff">Config Diff</a><a href="#diff">Benchmarks</a><a href="#diff">Pricing</a></nav>
    <button type="button" class="mob-btn" id="wc-mob" aria-label="Open menu" aria-expanded="false" onclick="this.setAttribute('aria-expanded', this.getAttribute('aria-expanded') === 'true' ? 'false' : 'true')">Menu</button>
  </header>
  <main>
    <section class="split">
      <div>
        <h1>Keep stateful bots online without babysitting systemd</h1>
        <p class="lead">Replace 42 lines of Dockerfile, cron, and webhook restart glue with one four-line worker manifest that survives node drains.</p>
        <button type="button" class="cta" id="wc-cta" onclick="this.textContent='Copied spool.toml';document.getElementById('diff-code').setAttribute('data-copied','true')">Copy 4-line manifest</button>
      </div>
      <div id="diff" class="diff-frame" data-hero-stage data-visual-artifact>
        <div class="diff-inner">
          <div class="diff-bar">
            <span>spool.toml vs legacy systemd</span>
            <div class="seg" role="tablist">
              <button type="button" role="tab" aria-selected="true" onclick="this.setAttribute('aria-selected','true');document.getElementById('tab-old').setAttribute('aria-selected','false');document.getElementById('diff-code').textContent='[worker.discord_gateway]\\ncmd = \"node dist/bot.js\"\\nmemory = \"256mb\"\\nrestart = \"on-oom-within-2s\"'">spool.toml (4 lines)</button>
              <button type="button" id="tab-old" role="tab" aria-selected="false" onclick="this.setAttribute('aria-selected','true');document.getElementById('diff-code').textContent='# Legacy stack (42 lines)\\nFROM node:22-alpine\\nRUN apk add supervisor\\n# + systemd unit, healthcheck, restart script'">Old Way (42 lines)</button>
            </div>
          </div>
          <pre id="diff-code">[worker.discord_gateway]
cmd = "node dist/bot.js"
memory = "256mb"
restart = "on-oom-within-2s"</pre>
        </div>
      </div>
    </section>
  </main>
</body>
</html>`;

const COMMERCIAL_PRODUCT_PAGE = readFileSync(join(testsDir, "fixture-commercial.html"), "utf8");

const STICKY_BOTTOM_COLLISION_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sticky Bottom Overlay Collision Fixture</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='16' height='16' fill='%232563EB'/%3E%3C/svg%3E" />
  <meta property="og:title" content="Sticky Bottom Overlay Collision" />
  <meta property="og:description" content="Tests bottom fixed prompt bar overlapping FAQ summary at scroll bottom." />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #FFFFFF; color: #0F172A; font-family: "Inter", system-ui, sans-serif; font-size: 15px; }
    main { max-width: 960px; margin: 0 auto; padding: 48px 24px 0; }
    h1 { font-size: 50px; line-height: 1.04; }
    .spacer { height: 920px; }
    details { padding: 18px; border: 1px solid #E6E8EF; margin-bottom: 8px; }
    .sticky-prompt { position: fixed; left: 50%; transform: translateX(-50%); bottom: 12px; width: 520px; height: 64px; background: #0F172A; color: #FFFFFF; border-radius: 9999px; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; z-index: 50; }
    .cta { display: inline-flex; padding: 12px 22px; border-radius: 9999px; background: #2563EB; color: #FFFFFF; border: none; cursor: pointer; transition: transform 150ms ease; }
    .cta:hover { transform: translateY(-1px); }
    @media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }
  </style>
</head>
<body>
  <main>
    <h1>Commercial sticky bar collision test</h1>
    <button type="button" class="cta" onclick="this.textContent='Started'">Start free</button>
    <div class="spacer"></div>
    <section id="faq">
      <details><summary id="faq-covered">Does the sticky prompt bar block this FAQ trigger?</summary><p>Yes, it sits directly on top at bottom scroll.</p></details>
    </section>
  </main>
  <div id="sticky-prompt-bar" class="sticky-prompt"><span>Ask anything...</span><button type="button" style="background:#2563EB;color:#fff;border:none;border-radius:9999px;padding:8px 14px;">Send</button></div>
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
    if (reqPath === "/entrance") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<!doctype html><title>Metadata test</title>
        <style>
          @keyframes reveal { from { opacity: 0 } to { opacity: 1 } }
          body { color: #888; background: white; font: 12px sans-serif }
          main { animation: reveal 1s 30s both }
        </style>
        <main>
          <div><p id="caption">Partner marks</p><svg></svg><svg></svg><svg></svg></div>
          <div><p id="copy">Your subscription expires tomorrow.</p></div>
          <div><p id="faint" style="color:#bbb">Partners</p><svg></svg><svg></svg><svg></svg></div>
        </main>`);
      return;
    }
    if (reqPath === "/deep") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(COMMERCIAL_PRODUCT_PAGE.replace("<h1>", `<h1 style='font-feature-settings:"ss01" 1'>`)
        .replace("</main>", `</main>
          <footer style="background:#111;color:white;display:grid;grid-template-columns:1fr 1fr">
            <nav><a href="/shop">Shop</a><a href="/info">Info</a></nav>
            <nav><a href="/privacy">Privacy</a><select aria-label="Language"><option>English</option></select></nav>
          </footer>`));
      return;
    }
    if (reqPath === "/diff-test") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(diffFixed ? DIFF_PAGE_FIXED : DIFF_PAGE_BROKEN);
      return;
    }
    if (reqPath === "/font-tolerance") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(LOCAL_SERVICE_TRUST_PAGE);
      return;
    }
    if (reqPath === "/harsh-header") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(HARSH_HEADER_PAGE);
      return;
    }
    if (reqPath === "/unified-html-stage") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(UNIFIED_HTML_STAGE_PAGE);
      return;
    }
    if (reqPath === "/unified-dark-stage") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(UNIFIED_DARK_STAGE_PAGE);
      return;
    }
    if (reqPath === "/zero-media-neon-dark") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(ZERO_MEDIA_NEON_DARK_PAGE);
      return;
    }
    if (reqPath === "/saas-with-media") {
      // Keep all four template triggers, then add a real photo hero and output gallery.
      const gallery = COMMERCIAL_PRODUCT_PAGE.match(/<section class="dark-gallery"[^]*?<\/section>/)![0];
      const page = AI_SAAS_CLICHE_V2_PAGE
        .replace(/<canvas [^>]+><\/canvas>/, '<img src="hero.jpg" width="720" height="240" alt="Mountain sunrise">')
        .replace('<section id="pricing">', gallery + '<section id="pricing">')
        .replace("</style>", ".dark-gallery {background:#0E1015} .gallery-grid {display:flex} .gallery-grid img {width:240px}</style>");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(page);
      return;
    }
    if (reqPath === "/ai-saas-cliche-v2") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(AI_SAAS_CLICHE_V2_PAGE);
      return;
    }
    if (reqPath === "/warm-charcoal-diff") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(WARM_CHARCOAL_DIFF_PAGE);
      return;
    }
    if (reqPath === "/hero.jpg") {
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      res.end(readFileSync(join(testsDir, "hero.jpg")));
      return;
    }
    if (reqPath === "/two-bands" || reqPath === "/consumer-photo" || reqPath === "/unmarked-band") {
      let html = COMMERCIAL_PRODUCT_PAGE;
      if (reqPath === "/two-bands") {
        html = html.replace("</main>", '<section class="dark-gallery" data-contrast-band="dark">Another band</section></main>');
      } else if (reqPath === "/consumer-photo") {
        html = html.replaceAll("#2563EB", "#0F1117").replace(/<section class="dark-gallery"[^]*?<\/section>/, "")
          .replace(" data-photo-hero", "").replaceAll("aria-haspopup", "data-has").replaceAll("aria-expanded", "data-state");
      } else {
        html = html.replace(' data-contrast-band="dark"', "").replace(" data-photo-hero", "");
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }
    if (reqPath === "/commercial-product") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(COMMERCIAL_PRODUCT_PAGE);
      return;
    }
    if (reqPath === "/bar-behind") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(STICKY_BOTTOM_COLLISION_PAGE.replace("details {", "details { position:relative; z-index:60;"));
      return;
    }
    if (reqPath === "/sticky-bottom-collision") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(STICKY_BOTTOM_COLLISION_PAGE);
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
  log("Testing pickStyle materiality, domain doNotInclude gates, stack detection, and v0.7 archetypes...");
  const organic = getStyleById("organic-studio");
  assert.ok(organic, "organic-studio preset must exist");
  assert.equal(organic.palette.bg, "#F7F5F0");
  assert.equal(organic.contrastBand.bg, "#121916");
  assert.equal(organic.tactileButton.shape, "pill");

  // Hardware materiality check: industrial-grid / hardware-manual must NOT be washed-out #EAECEF gray
  const hwManual = getStyleById("industrial-grid");
  assert.ok(hwManual, "industrial-grid alias must resolve to hardware-manual");
  assert.notEqual(hwManual.palette.bg, "#EAECEF", "hardware-manual must no longer default to washed-out #EAECEF");
  assert.equal(hwManual.palette.accent, "#E84A27");

  const hwPick = pickStyle({
    product: "Kova Audio CNC aluminum mastering monitors",
    domain: "hardware",
    tone: "industrial",
    mode: "dark",
  });
  assert.equal(hwPick.style.id, "anodized-hardware");
  assert.ok(
    hwPick.doNotInclude.some((b) => b.toLowerCase().includes("google reviews")),
    `Hardware pickStyle must explicitly ban Google Reviews in doNotInclude: ${JSON.stringify(hwPick.doNotInclude)}`,
  );
  assert.ok(
    hwPick.doNotInclude.some((b) => b.toLowerCase().includes("duplicate hero image")),
    "Hardware pickStyle must ban duplicate hero images",
  );

  // Local service brand should NOT have Google Reviews banned
  const localPick = pickStyle({
    product: "Sora Courtyard Landscaping",
    domain: "landscaping",
    tone: "organic",
  });
  assert.equal(
    localPick.doNotInclude.some((b) => b.toLowerCase().includes("google reviews")),
    false,
    "Local landscaping service should not ban Google Reviews",
  );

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
  assert.ok(darkPick.cssVariables.includes("--contrast-bg:"));

  const lightTechPick = pickStyle({
    product: "TraceDB",
    domain: "developer-tools",
    tone: "technical",
  });
  assert.equal(lightTechPick.style.id, "architectural-mono");
  assert.equal(lightTechPick.style.mode, "light");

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

    const r3 = pickStyle({ product: "TraceDB", domain: "developer-tools", projectDir: tw3Dir });
    assert.equal(r3.detectedStack.framework, "vite");
    assert.equal(r3.detectedStack.format, "tailwind-v3");

    const rc = pickStyle({ product: "TraceDB", domain: "developer-tools", projectDir: cssDir });
    assert.equal(rc.detectedStack.framework, "plain");
    assert.equal(rc.detectedStack.format, "css");
  } finally {
    rmSync(tmpBase, { recursive: true, force: true });
  }

  const layouts = loadLayouts();
  assert.equal(layouts.length, 16);
  assert.equal(loadStyles().length, 17);
  for (const bp of layouts) {
    assert.ok(bp.tailwindSkeleton.includes("var(--bg)"));
    assert.ok(bp.interactiveCenterpiece && bp.interactiveCenterpiece.id.length > 0);
    assert.ok(Array.isArray(bp.experiencePatterns) && bp.experiencePatterns.length >= 1);
  }

  // Test the 3 v0.7 landing compositional archetypes
  const hwLayout = getLayout({
    pageType: "landing",
    product: "Kova Audio CNC aluminum mastering monitors",
  });
  assert.equal(hwLayout.layout.id, "hardware-cinema");
  assert.ok(hwLayout.contextGates.length >= 2);
  assert.ok(hwLayout.doNotInclude.some((b) => b.toLowerCase().includes("google reviews")));

  const editorialLayout = getLayout({
    pageType: "landing",
    product: "Nordic Architecture Studio",
  });
  assert.equal(editorialLayout.layout.id, "editorial-poster");

  const saasLayout = getLayout({
    pageType: "landing",
    product: "Sable AI triage workspace",
  });
  assert.equal(saasLayout.layout.id, "product-stage-unified");
  assert.ok(saasLayout.visualMediaPlan.length >= 2, "getLayout must return visualMediaPlan");
  assert.ok(
    saasLayout.doNotInclude.some((b) => b.toLowerCase().includes("text-only coded fake dashboard")),
    `SaaS layout must ban text-only coded fake dashboard boxes: ${JSON.stringify(saasLayout.doNotInclude)}`,
  );
  assert.ok(
    saasLayout.doNotInclude.some((b) => b.toLowerCase().includes("neon-cyan")),
    "SaaS layout must ban glowing neon-cyan CTA pills on dark backgrounds",
  );
  assert.ok(
    saasLayout.doNotInclude.some((b) => b.toLowerCase().includes("plain gray text pills")),
    "SaaS layout must ban bare gray text pills where brand SVGs belong",
  );

  // v1.2.0: Break coded-dashboard monoculture across cloud/infra, consumer/ecosystem, and fintech/media queries
  const cinemaLayout = getLayout({
    pageType: "landing",
    product: "Rook cloud container hosting platform",
  });
  assert.equal(cinemaLayout.layout.id, "visual-cinema-hero", `Expected visual-cinema-hero, got ${cinemaLayout.layout.id}`);
  assert.ok(cinemaLayout.visualMediaPlan.length >= 2);

  const bentoLayout = getLayout({
    pageType: "landing",
    product: "Relay Discord and Slack consumer startup app",
  });
  assert.equal(bentoLayout.layout.id, "bento-craft-showcase", `Expected bento-craft-showcase, got ${bentoLayout.layout.id}`);
  assert.ok(bentoLayout.visualMediaPlan.length >= 2);

  const mediaSplitLayout = getLayout({
    pageType: "landing",
    product: "Northline fintech payments commerce brand",
  });
  assert.equal(mediaSplitLayout.layout.id, "editorial-media-split", `Expected editorial-media-split, got ${mediaSplitLayout.layout.id}`);
  assert.ok(mediaSplitLayout.visualMediaPlan.length >= 2);

  const splitLayout = getLayout({
    pageType: "landing",
    product: "Meterline API telemetry",
  });
  assert.equal(splitLayout.layout.id, "product-stage-unified");

  // v1.2.0 de-clichéd tactile-minimal (warm monochrome, zero #2563EB) + obsidian-minimal ivory CTA verification
  const tactilePick = pickStyle({
    product: "Pulse Startup Workspace",
    domain: "startup",
    tone: "tactile",
  });
  assert.equal(tactilePick.style.id, "tactile-minimal");
  assert.notEqual(
    tactilePick.style.palette.accent.toUpperCase(),
    "#2563EB",
    "tactile-minimal must no longer default to generic Tailwind #2563EB blue",
  );
  assert.ok(tactilePick.cssVariables.includes("--cta-bg: #111214;"));
  assert.ok(tactilePick.style.surfaceCraft && tactilePick.style.surfaceCraft.ambientGlow.includes("radial-gradient"));
  assert.ok(tactilePick.style.motionSignature && tactilePick.style.motionSignature.iconSystem.includes("Lucide"));
  assert.ok(tactilePick.style.tactileButton.secondaryRecipeCss?.includes("backdrop-filter"));
  assert.ok(tactilePick.cssVariables.includes("--ambient-glow:"));

  const obsidianMin = getStyleById("obsidian-minimal");
  assert.ok(obsidianMin, "obsidian-minimal preset must exist");
  assert.equal(obsidianMin.palette.bg, "#090A0D");
  assert.equal(obsidianMin.mode, "dark");
  assert.equal(obsidianMin.activeTabTokens?.activeBg, "#232836");
  assert.ok(
    obsidianMin.tactileButton.recipeCss.includes("#F4F5F7") &&
      !obsidianMin.tactileButton.recipeCss.includes("#22B8CF"),
    "obsidian-minimal primary CTA must default to crisp architectural ivory #F4F5F7, never neon cyan",
  );

  // v1.2.0 domain-adaptive restrained accents + ivory dark CTA verification
  const aiResearchPick = pickStyle({
    product: "AI research workspace",
    domain: "ai",
    mode: "dark",
  });
  const telemetrySaasPick = pickStyle({
    product: "developer telemetry platform",
    domain: "saas",
    mode: "dark",
  });
  const fintechLightPick = pickStyle({
    product: "fintech treasury app",
    domain: "fintech",
  });
  const editorialDesignPick = pickStyle({
    product: "Editorial design studio tool",
    domain: "design",
  });
  assert.equal(aiResearchPick.style.id, "obsidian-minimal");
  assert.equal(aiResearchPick.style.palette.accent, "#E07A5F", "AI research workspace should pick ember-amber accent");
  assert.ok(aiResearchPick.style.tactileButton.recipeCss.includes("#F4F5F7"), "obsidian-minimal primary CTA must stay crisp ivory #F4F5F7");
  assert.ok(aiResearchPick.cssVariables.includes("--cta-bg: #F4F5F7;"), "obsidian-minimal must emit --cta-bg: #F4F5F7;");
  assert.equal(telemetrySaasPick.style.id, "obsidian-minimal");
  assert.equal(telemetrySaasPick.style.palette.accent, "#A3B3C6", "Developer telemetry SaaS should pick restrained silver-ice accent (zero neon cyan)");
  assert.notEqual(telemetrySaasPick.style.palette.accent.toUpperCase(), "#22B8CF");
  assert.equal(fintechLightPick.style.id, "tactile-minimal");
  assert.equal(fintechLightPick.style.palette.accent, "#166534", "Fintech treasury app should pick botanical-forest accent");
  assert.equal(editorialDesignPick.style.id, "tactile-minimal");
  assert.equal(editorialDesignPick.style.mode, "light", "Editorial design tool should prefer warm light tactile-minimal");
  assert.equal(editorialDesignPick.style.palette.accent, "#111214");
  const distinctAccents = new Set([
    aiResearchPick.style.palette.accent,
    telemetrySaasPick.style.palette.accent,
    fintechLightPick.style.palette.accent,
    editorialDesignPick.style.palette.accent,
  ]);
  assert.equal(distinctAccents.size, 4, `Expected 4 distinct adaptive accents, got: ${Array.from(distinctAccents).join(", ")}`);
  assert.ok(aiResearchPick.cssVariables.includes("--seg-active-bg: #232836;"), "Dark obsidian-minimal must emit machined-graphite active tab token");

  // v1.2.0 get_craft_kit strict domain routing, installCommands, 5 drop-in TSX primitives & mediaBlueprint
  const aiKit = getCraftKit({ query: "AI agent copilot", polarity: "dark" });
  assert.ok(aiKit.totalSelected >= 3 && aiKit.totalSelected <= 4, `Expected 3-4 picks, got ${aiKit.totalSelected}`);
  assert.equal(aiKit.polarity, "dark");
  assert.ok(aiKit.recommended.some((l) => l.name === "affectUI"), `AI kit must recommend affectUI: ${aiKit.recommended.map((l) => l.name).join(", ")}`);
  assert.ok(aiKit.recommended.some((l) => l.name === "Libraries.dev"), "AI kit must recommend Libraries.dev");
  assert.equal(aiKit.craftBudget.maxAmbientEffects, 1);
  assert.ok(aiKit.installCommands.includes("npm install motion lucide-react"), "installCommands must include verified motion + lucide-react");
  assert.ok(
    aiKit.tsxPrimitives.SlidingSegmentedControl.includes('layoutId="ad-seg-pill"') &&
      aiKit.tsxPrimitives.SlidingSegmentedControl.includes("#232836"),
    "Dark SlidingSegmentedControl must use motion layoutId and machined-graphite #232836 active fill",
  );
  assert.ok(aiKit.tsxPrimitives.TactileSwitch.includes('role="switch"') && aiKit.tsxPrimitives.TactileSwitch.includes("min-h-[44px]"));
  assert.ok(aiKit.tsxPrimitives.AppStageFrame.includes("data-hero-stage") && aiKit.tsxPrimitives.AppStageFrame.includes("max-w-[1160px]"));
  assert.ok(
    aiKit.tsxPrimitives.LivingAtmosphereCanvas.includes("requestAnimationFrame") &&
      aiKit.tsxPrimitives.LivingAtmosphereCanvas.includes("prefers-reduced-motion"),
    "LivingAtmosphereCanvas must animate with requestAnimationFrame and honor prefers-reduced-motion",
  );
  assert.ok(
    aiKit.tsxPrimitives.VisualBentoCard.includes("aspect-[16/10]") &&
      aiKit.tsxPrimitives.VisualBentoCard.includes("rounded-[22px]"),
    "VisualBentoCard must render a 22px squircle visual media card",
  );
  assert.ok(aiKit.mediaBlueprint.heroVisualTiers.length === 3);
  assert.ok(aiKit.mediaBlueprint.brandEcosystemIcons.includes("Discord") && aiKit.mediaBlueprint.brandEcosystemIcons.includes("simple-icons"));
  assert.ok(aiKit.recipes.subtleTactileSound.includes("AudioContext") && aiKit.recipes.subtleTactileSound.includes("prefers-reduced-motion"));
  assert.ok(aiKit.recipes.recessedSegmentedControl.includes("#232836"));
  assert.ok(aiKit.recipes.flutedGlassPanel.includes("backdrop-filter"));

  const analyticsKit = getCraftKit({ query: "SaaS analytics dashboard", styleId: "tactile-minimal" });
  assert.ok(analyticsKit.totalSelected >= 3 && analyticsKit.totalSelected <= 4);
  assert.ok(analyticsKit.recommended.some((l) => l.name === "Evil Charts"), "Analytics kit must recommend Evil Charts");
  assert.ok(analyticsKit.recommended.some((l) => l.name === "Arc UI"), "Analytics kit must recommend Arc UI");
  assert.ok(analyticsKit.installCommands.includes("npm install recharts"), "Evil Charts pick must include verified recharts install command");
  assert.ok(analyticsKit.tsxPrimitives.SlidingSegmentedControl.includes("bg-white"));

  const consumerKit = getCraftKit({ query: "consumer startup landing page" });
  assert.ok(consumerKit.totalSelected >= 3 && consumerKit.totalSelected <= 4);
  assert.ok(consumerKit.recommended.some((l) => l.name === "Design Minis"), "Consumer kit must recommend Design Minis");
  assert.ok(consumerKit.recommended.some((l) => l.name === "coss ui"), "Consumer kit must recommend coss ui");
  assert.ok(consumerKit.recommended.some((l) => l.name === "Kobra"), "Consumer kit must recommend Kobra");
  assert.ok(
    consumerKit.recommended.filter((l) => l.role === "atmosphere").length <= 1,
    "Craft kit must never return more than 1 atmosphere library",
  );

  // v2.0.0: Test get_creative_brief holistic routing across 4 distinct domains + 6 studio typography pairings
  const botBrief = getCreativeBrief({ query: "cloud bot hosting runtime for Discord workers" });
  const aiResearchBrief = getCreativeBrief({ query: "AI research corpus synthesis tool" });
  const fintechBrief = getCreativeBrief({ query: "fintech multi-currency treasury ledger" });
  const studioBrief = getCreativeBrief({ query: "editorial architecture studio" });
  const stickyBrief = getCreativeBrief({ query: "product triage workflow narrative walkthrough" });

  assert.equal(botBrief.matchedDomain, "dev-infra");
  assert.equal(aiResearchBrief.matchedDomain, "editorial-ai");
  assert.equal(fintechBrief.matchedDomain, "fintech-ops");
  assert.equal(studioBrief.matchedDomain, "consumer-hardware");

  const briefArcs = new Set([
    botBrief.narrativeArc.id,
    aiResearchBrief.narrativeArc.id,
    fintechBrief.narrativeArc.id,
    studioBrief.narrativeArc.id,
    stickyBrief.narrativeArc.id,
  ]);
  assert.equal(
    briefArcs.size,
    5,
    `Expected all 5 distinct anti-template narrativeArcs across queries, got: ${Array.from(briefArcs).join(", ")}`,
  );
  assert.equal(
    new Set([
      botBrief.visualDirection.id,
      aiResearchBrief.visualDirection.id,
      fintechBrief.visualDirection.id,
      studioBrief.visualDirection.id,
    ]).size,
    4,
    "Expected 4 distinct domain visualDirections",
  );
  assert.equal(
    new Set([
      botBrief.copyDirection.id,
      aiResearchBrief.copyDirection.id,
      fintechBrief.copyDirection.id,
      studioBrief.copyDirection.id,
    ]).size,
    4,
    "Expected 4 distinct copyDirection voice archetypes",
  );
  assert.ok(
    botBrief.bannedVisualCliches.some((b) => b.toLowerCase().includes("floating") && b.toLowerCase().includes("cube")) &&
      botBrief.bannedVisualCliches.some((b) => b.toLowerCase().includes("monolith")),
    "get_creative_brief must explicitly ban floating glass cubes and dark server monoliths",
  );
  assert.equal(botBrief.rejectionQuestions.length, 7, "get_creative_brief must return 7 Creative Director rejection questions");

  // Verify 6 curated studio typography pairings + trackingDisplay <= -0.025em across all styles
  const allStyles = loadStyles();
  for (const st of allStyles) {
    const tr = parseFloat(st.typography.trackingDisplay);
    assert.ok(
      !Number.isNaN(tr) && tr >= -0.026,
      `Style ${st.id} display tracking (${st.typography.trackingDisplay}) must be capped at -0.025em`,
    );
  }
  const typoPairings = new Set([
    pickStyle({ product: "TraceDB", domain: "developer-tools", tone: "technical" }).style.typography.displayFont,
    pickStyle({ product: "AI research monograph", domain: "editorial" }).style.typography.displayFont,
    pickStyle({ product: "AI research workspace", domain: "ai", mode: "dark" }).style.typography.displayFont,
    pickStyle({ product: "climate treasury archive", domain: "climate" }).style.typography.displayFont,
    pickStyle({ product: "Kova Audio CNC monitors", domain: "hardware", mode: "dark" }).style.typography.displayFont,
    pickStyle({ product: "Pulse Startup Workspace", domain: "startup", tone: "tactile" }).style.typography.displayFont,
  ]);
  assert.equal(
    typoPairings.size,
    6,
    `Expected 6 distinct studio display typography pairings across domains, got: ${Array.from(typoPairings).join(", ")}`,
  );
  const warmCharcoal = getStyleById("warm-charcoal");
  assert.ok(warmCharcoal && warmCharcoal.palette.bg === "#111110" && warmCharcoal.typography.displayFont === "Bricolage Grotesque");
  assert.ok(aiResearchPick.cssVariables.includes("--word-spacing-display: 0.02em;"));
  const defaultCloudPick = pickStyle({ product: "cloud bot hosting", domain: "developer-tools" });
  assert.equal(
    defaultCloudPick.style.mode,
    "light",
    "Unconstrained cloud/dev query must not blindly default to pitch-black dark mode",
  );

  // v3.1.0: Dual-track commercial product-led brief routing, presets, layouts, and 9 TSX primitives
  for (const query of [
    "AI creative app", "consumer tools", "SaaS platform", "marketplace", "creative agency",
    "e-commerce storefront", "mainstream cloud hosting", "web hosting for small businesses",
    "mainstream cloud infrastructure for broad buyers", "SaaS landing page without CLI or terminal",
    "Figma", "Framer", "Render", "DigitalOcean", "opengen.ai", "liftapp.ai",
  ]) {
    const brief = getCreativeBrief({ query });
    assert.equal(brief.track, "commercial-product-led", query);
    assert.equal(brief.visualDirection.id, "commercial-photography-and-micro-ui", query);
    assert.match(brief.bannedVisualCliches.join(" "), /code blocks.*TOML.*monospace.*consoles/i);
    assert.equal(brief.copyDirection.domain, brief.matchedDomain);
    assert.equal(pickStyle({ product: query }).style.id, brief.recommendedStyleIds[0], query);
    assert.equal(getLayout({ pageType: "landing", product: query }).layout.id, brief.recommendedLayoutId, query);
    assert.match(getCraftKit({ query }).mediaBlueprint.heroVisualTiers[0], /PhotoActionHero/);
  }
  for (const query of ["CLI video generator for creators", "infra monitoring SaaS platform", "terminal photo editor"]) {
    const brief = getCreativeBrief({ query });
    assert.equal(brief.track, "technical-studio-editorial", query);
    assert.equal(brief.matchedDomain, "dev-infra");
    assert.ok(!brief.recommendedStyleIds.includes("commercial-product"));
  }
  const darkMinimal = getCreativeBrief({ query: "AI photo editor with dark minimalism" });
  assert.equal(darkMinimal.track, "technical-studio-editorial");
  assert.equal(darkMinimal.recommendedPolarity, "dark");
  const videoBrief = getCreativeBrief({ query: "AI video generator for creators" });
  assert.equal(videoBrief.track, "commercial-product-led");
  assert.equal(videoBrief.matchedDomain, "commercial-product");
  assert.equal(videoBrief.narrativeArc.id, "commercial-product-led");
  assert.ok(videoBrief.recommendedStyleIds.includes("commercial-product"));
  assert.ok(videoBrief.platformRealism && videoBrief.platformRealism.navigationRule.includes("dropdown"));
  assert.ok(
    videoBrief.bannedVisualCliches.some((b) => b.toLowerCase().includes("toml") || b.toLowerCase().includes("code blocks")),
    "Commercial brief must explicitly ban developer code consoles and TOML diffs on non-CLI tools",
  );

  const photoBrief = getCreativeBrief({ query: "photo editing platform" });
  assert.equal(photoBrief.track, "commercial-product-led");
  assert.equal(photoBrief.matchedDomain, "commercial-product");
  assert.equal(photoBrief.narrativeArc.id, "visual-platform-showcase");
  assert.ok(photoBrief.recommendedStyleIds.includes("consumer-editorial"));
  assert.ok(photoBrief.platformRealism);

  assert.equal(botBrief.track, "technical-studio-editorial");
  assert.equal(botBrief.platformRealism, undefined);

  const commStyle = pickStyle({ product: "Reelcraft AI video generator", domain: "commercial", tone: "bright" });
  assert.equal(commStyle.style.id, "commercial-product");
  assert.equal(commStyle.style.palette.bg, "#FFFFFF");
  assert.equal(commStyle.style.palette.accent, "#2563EB");
  assert.ok(commStyle.cssVariables.includes("--band-dark-bg: #0E1015;"));
  assert.ok(commStyle.cssVariables.includes("--shadow-card:"));

  assert.ok(commStyle.cssVariables.includes("--accent-tag: #C6F135"));
  assert.notEqual(pickStyle({ product: "social music platform" }).style.palette.accent, "#C6F135");
  const consStyle = pickStyle({ product: "Lumen photo editing app", domain: "photo", tone: "photographic" });
  assert.equal(consStyle.style.id, "consumer-editorial");
  assert.equal(consStyle.style.palette.bg, "#FFFFFF");
  assert.equal(consStyle.style.typography.displayFont, "DM Sans");

  const commLayout = getLayout({ pageType: "landing", product: "AI video generator platform for creators" });
  assert.equal(commLayout.layout.id, "commercial-action-hero");
  const consLayout = getLayout({ pageType: "landing", product: "consumer photo editing retouch app" });
  assert.equal(consLayout.layout.id, "consumer-showcase-split");

  const nav = aiKit.tsxPrimitives.PlatformDropdownNav;
  assert.ok(nav.includes("aria-expanded") && nav.includes("Escape") && nav.includes(".focus()"));
  for (const [name, code] of Object.entries(aiKit.tsxPrimitives)) {
    const { diagnostics } = ts.transpileModule(code, {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
      fileName: name + ".tsx", reportDiagnostics: true,
    });
    assert.deepEqual(diagnostics, [], name);
  }
  assert.ok(aiKit.tsxPrimitives.PhotoActionHero.includes("data-photo-hero"));
  assert.ok(aiKit.tsxPrimitives.MicroUICard.includes("rounded-[20px]") && aiKit.tsxPrimitives.MicroUICard.includes("#F6F7FA"));
  assert.ok(aiKit.tsxPrimitives.DarkGalleryBand.includes('data-contrast-band="dark"') && aiKit.tsxPrimitives.DarkGalleryBand.includes("#0E1015"));

  log("Picker, v3.1.0 dual-track creative brief, commercial presets/layouts, and 9 TSX primitives passed.");
}

async function testExtractor(baseUrl: string): Promise<void> {
  log("Testing visual-area weighted extractStyle against paper-atelier editorial demo-after.html...");
  const result = await extractStyle({
    url: `${baseUrl}/demo-after.html`,
    viewport: "desktop",
    format: "tailwind-v3",
  });

  assert.equal(result.mode, "light", "demo-after.html must be detected as light mode");
  assert.ok(
    /^#F[4-9A-F][0-9A-F]{4}$/i.test(result.palette.bg),
    `Expected warm archival light bg near #FAF8F5, got ${result.palette.bg}`,
  );
  assert.equal(result.palette.accent, "#1B4332", `Expected botanical forest accent #1B4332 (zero #2563EB), got ${result.palette.accent}`);
  assert.equal(result.detectedStack.format, "tailwind-v3");
  assert.ok(result.tokenSnippet.includes("theme: {"));
  assert.equal(result.styleContract.length, 5);
  assert.ok(result.anatomy && typeof result.anatomy.styleId === "string");

  // v3.1.0: Commercial anatomy extraction against real commercial product fixture
  const commExtracted = await extractStyle({
    url: `${baseUrl}/commercial-product`,
    viewport: "desktop",
  });
  const consumer = await extractStyle({ url: baseUrl + "/consumer-photo", viewport: "mobile" });
  assert.deepEqual(consumer.anatomy, {
    hasPhotographicHero: true, hasDarkContrastBand: false, hasDropdownNav: false,
    ctaColorStrategy: "solid-ink", surfaceElevation: "soft-shadow",
    styleId: "consumer-editorial", layoutId: "consumer-showcase-split",
  });
  const dark = await extractStyle({ url: baseUrl + "/warm-charcoal-diff" });
  assert.equal(dark.anatomy.ctaColorStrategy, "ivory-dark");
  assert.equal(dark.anatomy.hasDarkContrastBand, false);
  assert.equal(commExtracted.mode, "light");
  assert.equal(commExtracted.palette.bg, "#FFFFFF");
  assert.equal(commExtracted.anatomy.hasPhotographicHero, true);
  assert.equal(commExtracted.anatomy.hasDarkContrastBand, true);
  assert.equal(commExtracted.anatomy.hasDropdownNav, true);
  assert.equal(commExtracted.anatomy.ctaColorStrategy, "brand-vivid");
  assert.equal(commExtracted.anatomy.surfaceElevation, "soft-shadow");
  assert.equal(commExtracted.anatomy.styleId, "commercial-product");
  assert.equal(commExtracted.anatomy.layoutId, "commercial-action-hero");

  log(
    `Extractor passed: demo-after bg=${result.palette.bg}, commercial anatomy preset=${commExtracted.anatomy.styleId} / ${commExtracted.anatomy.layoutId}`,
  );
}

async function testCalibrationAndCheckerV10(
  baseUrl: string,
  setDiffFixed: (fixed: boolean) => void,
): Promise<void> {
  clearAuditSession();

  // 1. False-positive calibration: fixture-good.html on desktop AND mobile 390x844
  log("Testing calibration fixture-good.html on desktop and mobile under v0.7 rules...");
  const goodResult = await checkUi({
    url: `${baseUrl}/fixture-good.html`,
    viewportPreset: "desktop",
    styleId: "obsidian-craft",
  });
  assert.equal(
    goodResult.summary.errors,
    0,
    `fixture-good.html desktop must have 0 errors, got: ${JSON.stringify(goodResult.issues)}`,
  );
  assert.ok(
    goodResult.score >= 95,
    `fixture-good.html desktop must score >= 95/100, got ${goodResult.score} (${JSON.stringify(goodResult.issues)})`,
  );
  assert.ok(
    goodResult.hygieneLabel.includes("Technical Hygiene:") &&
      goodResult.hygieneLabel.includes("NOT art-direction approval"),
    `Expected honest hygieneLabel, got: ${goodResult.hygieneLabel}`,
  );
  assert.equal(goodResult.visualCritiqueChecklist.length, 7);
  assert.ok(goodResult.visualCritiqueChecklist[0].includes("REJECT 1"));

  const goodMobile = await checkUi({
    url: `${baseUrl}/fixture-good.html`,
    viewportPreset: "mobile",
    styleId: "obsidian-craft",
  });
  assert.equal(
    goodMobile.summary.errors,
    0,
    `fixture-good.html mobile must have 0 errors, got: ${JSON.stringify(goodMobile.issues)}`,
  );
  assert.ok(
    goodMobile.score >= 95,
    `fixture-good.html mobile must score >= 95/100, got ${goodMobile.score} (${JSON.stringify(goodMobile.issues)})`,
  );
  assert.equal(goodMobile.metrics.mobileHasNavAccess, true);
  assert.ok(
    goodMobile.metrics.mobileFirstVisualY !== null && goodMobile.metrics.mobileFirstVisualY <= 560,
    `fixture-good mobile first visual must be above y=560, got ${goodMobile.metrics.mobileFirstVisualY}`,
  );

  // 2. Smart font-class tolerance + authentic local-service Google Reviews calibration
  const serifTolerance = await checkUi({
    url: `${baseUrl}/font-tolerance`,
    viewportPreset: "desktop",
    styleId: "organic-studio",
  });
  assert.equal(
    serifTolerance.issues.some((i) => i.category === "style-drift" && i.message.toLowerCase().includes("font")),
    false,
    `Instrument Serif should NOT be flagged as style-drift on organic-studio: ${JSON.stringify(serifTolerance.issues)}`,
  );
  assert.ok(serifTolerance.score >= 95, `font-tolerance page must score >= 95, got ${serifTolerance.score}`);

  // 3. Harsh sticky header + system Arial fallback on organic-studio
  const harshHeader = await checkUi({
    url: `${baseUrl}/harsh-header`,
    viewportPreset: "desktop",
    styleId: "organic-studio",
  });
  assert.ok(
    harshHeader.issues.some((i) => i.category === "mobile-craft" && i.message.toLowerCase().includes("sticky header")),
    `Must catch harsh solid white sticky header over dark band: ${JSON.stringify(harshHeader.issues)}`,
  );
  assert.ok(
    harshHeader.issues.some((i) => i.category === "style-drift" && i.message.toLowerCase().includes("arial")),
    `Must catch system Arial fallback under organic-studio: ${JSON.stringify(harshHeader.issues)}`,
  );

  // 4. Full v0.7 defect matrix on fixture-bad.html (desktop + mobile)
  log("Testing fixture-bad.html (v0.7 media-reuse, copy-slop, photo text-overlay, heading orphan, mobile nav/framing)...");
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
    assert.notEqual(statSync(previewPath).size, statSync(cleanPreviewPath).size);

    const categories = new Set(badResult.issues.map((i) => i.category));
    for (const cat of [
      "overflow",
      "overlap",
      "contrast",
      "tap-target",
      "ai-slop",
      "copy-slop",
      "media-reuse",
      "typography",
      "alignment",
      "accessibility",
      "ux-integrity",
      "motion-craft",
      "visual-rhythm",
      "overlay-clutter",
      "brand-craft",
      "layout-balance",
    ] as const) {
      assert.ok(
        categories.has(cat),
        `Expected v1.1 category "${cat}" in fixture-bad issues, got: ${Array.from(categories).join(", ")}`,
      );
    }

    // Verify specific v0.7 + v0.8 + v1.0 sub-checks on desktop
    assert.ok(
      badResult.issues.some((i) => i.category === "copy-slop" && i.message.toLowerCase().includes("formulaic slogan")),
      `Expected formulaic slogan catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "copy-slop"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "copy-slop" && i.message.toLowerCase().includes("brochure phrase")),
      "Expected LLM brochure phrase catch",
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "copy-slop" && i.message.toLowerCase().includes("dot/pipe-chained")),
      "Expected dot/pipe-chained mono eyebrow catch",
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "overlay-clutter" && i.message.toLowerCase().includes("text-overlay overload")),
      `Expected photo text-overlay overload catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "overlay-clutter"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "typography" && i.message.toLowerCase().includes("heading orphan")),
      `Expected desktop heading orphan catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "typography"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "motion-craft" && i.message.toLowerCase().includes("harsh sharp primary cta")),
      `Expected v0.8 sharp flat primary CTA catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "motion-craft"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "alignment" && i.message.toLowerCase().includes("broken concentric radii")),
      `Expected v0.8 broken concentric radii catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "alignment"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "ai-slop" && i.message.toLowerCase().includes("effect circus")),
      `Expected v1.0 Effect Circus Guard catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "ai-slop"))}`,
    );
    const uxIssues = badResult.issues.filter((i) => i.category === "ux-integrity");
    assert.ok(
      uxIssues.some((i) => i.message.toLowerCase().includes("dead placeholder link")),
      `Expected dead href="#" catch, got: ${JSON.stringify(uxIssues)}`,
    );
    assert.ok(
      uxIssues.some((i) => i.message.toLowerCase().includes("placebo/no-op button")),
      `Expected placebo button catch, got: ${JSON.stringify(uxIssues)}`,
    );
    assert.ok(
      uxIssues.some((i) => i.message.toLowerCase().includes("trapped modal ignores escape")),
      `Expected Escape-trapped modal catch, got: ${JSON.stringify(uxIssues)}`,
    );
    assert.ok(
      uxIssues.some((i) => i.message.toLowerCase().includes(":focus-visible ring is suppressed")),
      `Expected suppressed :focus-visible catch, got: ${JSON.stringify(uxIssues)}`,
    );
    // v1.0.1 + v1.1.0 checks: miniature SVG diagram, placeholder cliché cast, shipping metadata, cramped small-text tracking, cookie-cutter lower-page rhythm
    assert.ok(
      badResult.issues.some((i) => i.category === "typography" && i.message.toLowerCase().includes("miniature svg diagram")),
      `Expected unreadable miniature SVG diagram catch on desktop, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "typography"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "typography" && i.message.toLowerCase().includes("cramped small-text tracking")),
      `Expected v1.1.0 cramped small-text negative tracking catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "typography"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "layout-balance" && i.message.toLowerCase().includes("cookie-cutter lower-page rhythm")),
      `Expected v1.1.0 cookie-cutter lower-page 3-column card grid catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "layout-balance"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "copy-slop" && i.message.toLowerCase().includes("placeholder cliché cast")),
      `Expected LLM placeholder cliché cast catch, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "copy-slop"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "copy-slop" && i.message.toLowerCase().includes("boilerplate ai saas phrase")),
      `Expected v2.0.0 boilerplate SaaS phrase catch on fixture-bad, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "copy-slop"))}`,
    );
    assert.ok(
      badResult.issues.some((i) => i.category === "typography" && i.message.toLowerCase().includes("crushed display word-spacing")),
      `Expected v2.0.0 crushed display word-spacing catch on fixture-bad, got: ${JSON.stringify(badResult.issues.filter((i) => i.category === "typography"))}`,
    );
    const brandIssues = badResult.issues.filter((i) => i.category === "brand-craft");
    assert.ok(
      brandIssues.some((i) => i.message.toLowerCase().includes("generic scaffolder <title>")),
      `Expected Vite + React title catch, got: ${JSON.stringify(brandIssues)}`,
    );
    assert.ok(
      brandIssues.some((i) => i.message.toLowerCase().includes("default scaffolder favicon")),
      `Expected vite.svg favicon catch, got: ${JSON.stringify(brandIssues)}`,
    );
    assert.ok(
      brandIssues.some((i) => i.message.toLowerCase().includes("opengraph shipping metadata")),
      `Expected missing OG metadata catch, got: ${JSON.stringify(brandIssues)}`,
    );
    assert.ok(badResult.metrics.duplicateImageCount >= 1);

    // Mobile 390x844 checks: clipped text + missing mobile nav + buried mobile hero visual + tiny SVG diagram
    const badMobile = await checkUi({
      url: `${baseUrl}/fixture-bad.html`,
      viewportPreset: "mobile",
    });
    const mobileIssues = badMobile.issues.filter((i) => i.category === "mobile-craft");
    assert.ok(
      mobileIssues.some((i) => i.message.toLowerCase().includes("clipped")),
      `Expected mobile clipped text issue on 390x844, got: ${JSON.stringify(mobileIssues)}`,
    );
    assert.ok(
      mobileIssues.some((i) => i.message.toLowerCase().includes("missing mobile navigation")),
      `Expected missing mobile nav issue on 390x844, got: ${JSON.stringify(mobileIssues)}`,
    );
    assert.ok(
      mobileIssues.some((i) => i.message.toLowerCase().includes("buried mobile hero visual")),
      `Expected buried mobile hero visual issue on 390x844, got: ${JSON.stringify(mobileIssues)}`,
    );
    assert.ok(
      mobileIssues.some((i) => i.message.toLowerCase().includes("miniature svg diagram")),
      `Expected mobile unreadable miniature SVG diagram catch on 390x844, got: ${JSON.stringify(mobileIssues)}`,
    );

    log(
      `fixture-bad passed: desktop=${badResult.score}/100 (${categories.size} categories), mobile clipping + missing nav + buried visual caught.`,
    );
  } finally {
    rmSync(tmpCleanDir, { recursive: true, force: true });
  }

  // 5. Session diffing + media-richness check on text-only DIFF_PAGE_BROKEN vs DIFF_PAGE_FIXED
  log("Testing checkUi session diffing & media-richness over local HTTP...");
  const diffUrl = `${baseUrl}/diff-test`;
  setDiffFixed(false);
  const firstRun = await checkUi({ url: diffUrl, viewport: { width: 1440, height: 900 } });
  assert.equal(firstRun.diff, undefined);
  assert.ok(
    firstRun.issues.some((i) => i.category === "media-richness"),
    "Text-only diff fixture must trigger media-richness",
  );

  setDiffFixed(true);
  const secondRun = await checkUi({ url: diffUrl, viewport: { width: 1440, height: 900 } });
  assert.ok(secondRun.diff);
  assert.ok(secondRun.diff.scoreDelta > 0);
  assert.ok(secondRun.diff.fixedCount >= 2);
  assert.equal(secondRun.diff.newRegressions.length, 0);
  assert.equal(secondRun.passed, true);

  // 6. Verify unified pure-HTML [data-hero-stage] SaaS page (ZERO img/svg/canvas/video) passes >= 95/100 on desktop + mobile
  const unifiedDesktop = await checkUi({
    url: `${baseUrl}/unified-html-stage`,
    viewportPreset: "desktop",
    styleId: "tactile-minimal",
  });
  assert.equal(unifiedDesktop.summary.errors, 0, `unified-html-stage desktop errors: ${JSON.stringify(unifiedDesktop.issues)}`);
  assert.ok(
    unifiedDesktop.score >= 95,
    `unified-html-stage desktop must score >= 95/100 under tactile-minimal, got ${unifiedDesktop.score}: ${JSON.stringify(unifiedDesktop.issues)}`,
  );
  assert.equal(unifiedDesktop.metrics.hasVisualCenterpiece, true);

  const unifiedMobile = await checkUi({
    url: `${baseUrl}/unified-html-stage`,
    viewportPreset: "mobile",
    styleId: "tactile-minimal",
  });
  assert.equal(unifiedMobile.summary.errors, 0, `unified-html-stage mobile errors: ${JSON.stringify(unifiedMobile.issues)}`);
  assert.ok(
    unifiedMobile.score >= 95,
    `unified-html-stage mobile must score >= 95/100, got ${unifiedMobile.score}: ${JSON.stringify(unifiedMobile.issues)}`,
  );
  assert.ok(
    unifiedMobile.metrics.mobileFirstVisualY !== null && unifiedMobile.metrics.mobileFirstVisualY <= 560,
    `Real [data-hero-stage] HTML window must satisfy mobile hero framing (<= 560px), got ${unifiedMobile.metrics.mobileFirstVisualY}`,
  );

  // 6b. Verify unified dark obsidian-minimal [data-hero-stage] page (adaptive #E56B38 accent + #232836 machined graphite tab) passes >= 95/100 on desktop + mobile
  const unifiedDarkDesktop = await checkUi({
    url: `${baseUrl}/unified-dark-stage`,
    viewportPreset: "desktop",
    styleId: "obsidian-minimal",
  });
  assert.equal(unifiedDarkDesktop.summary.errors, 0, `unified-dark-stage desktop errors: ${JSON.stringify(unifiedDarkDesktop.issues)}`);
  assert.ok(
    unifiedDarkDesktop.score >= 95,
    `unified-dark-stage desktop must score >= 95/100 under obsidian-minimal, got ${unifiedDarkDesktop.score}: ${JSON.stringify(unifiedDarkDesktop.issues)}`,
  );

  const unifiedDarkMobile = await checkUi({
    url: `${baseUrl}/unified-dark-stage`,
    viewportPreset: "mobile",
    styleId: "obsidian-minimal",
  });
  assert.equal(unifiedDarkMobile.summary.errors, 0, `unified-dark-stage mobile errors: ${JSON.stringify(unifiedDarkMobile.issues)}`);
  assert.ok(
    unifiedDarkMobile.score >= 95,
    `unified-dark-stage mobile must score >= 95/100 under obsidian-minimal, got ${unifiedDarkMobile.score}: ${JSON.stringify(unifiedDarkMobile.issues)}`,
  );

  // 6c. v1.2.0 Rook regression guard: zero-media coded log-box + neon cyan #22B8CF CTA on dark MUST fail 100/100 and trigger both warnings
  const zeroMediaNeon = await checkUi({
    url: `${baseUrl}/zero-media-neon-dark`,
    viewportPreset: "desktop",
  });
  assert.ok(
    zeroMediaNeon.score <= 90,
    `Zero-media neon-cyan dark page must score <= 90 (cannot pass 95/100 gate), got ${zeroMediaNeon.score}`,
  );
  assert.ok(
    zeroMediaNeon.issues.some((i) => i.category === "media-richness" && i.message.toLowerCase().includes("zero visual media")),
    `Zero-media text-only [data-hero-stage] log box must trigger media-richness, got: ${JSON.stringify(zeroMediaNeon.issues)}`,
  );
  assert.ok(
    zeroMediaNeon.issues.some((i) => i.category === "ai-slop" && i.message.toLowerCase().includes("garish neon cta")),
    `Bright #22B8CF neon cyan CTA on dark canvas must trigger garish neon CTA warning, got: ${JSON.stringify(zeroMediaNeon.issues)}`,
  );

  // 6d. v2.0.0 Holistic AI-Slop regression guard: 6-section SaaS skeleton + repetitive period-ending headlines + boilerplate phrases + crushed display tracking
  const saasClicheV2 = await checkUi({
    url: `${baseUrl}/ai-saas-cliche-v2`,
    viewportPreset: "desktop",
  });
  assert.ok(
    saasClicheV2.score <= 90,
    `6-section AI SaaS cliché template must NOT score near 100/100, got ${saasClicheV2.score}`,
  );
  assert.ok(
    saasClicheV2.issues.some((i) => i.category === "copy-slop" && i.message.toLowerCase().includes("repetitive ai headline cadence")),
    `Expected repetitive period-ending AI headline cadence catch, got: ${JSON.stringify(saasClicheV2.issues)}`,
  );
  assert.ok(
    saasClicheV2.issues.some((i) => i.category === "copy-slop" && i.message.toLowerCase().includes("boilerplate ai saas phrase")),
    `Expected boilerplate AI SaaS phrase catch ("No surprise bills" / "Built to keep"), got: ${JSON.stringify(saasClicheV2.issues)}`,
  );
  assert.ok(
    saasClicheV2.issues.some((i) => i.category === "layout-balance" && i.message.toLowerCase().includes("predictable 6-section ai saas skeleton")),
    `Expected predictable 6-section SaaS skeleton catch, got: ${JSON.stringify(saasClicheV2.issues)}`,
  );
  assert.ok(
    saasClicheV2.issues.some((i) => i.category === "typography" && i.message.toLowerCase().includes("crushed display word-spacing")),
    `Expected crushed display word-spacing catch (-0.045em), got: ${JSON.stringify(saasClicheV2.issues)}`,
  );

  // 6e. v2.0.0 Interactive domain artifact (warm-charcoal config diff, zero fake 3D cubes) passes 100/100 desktop & mobile
  const warmDiffDesktop = await checkUi({
    url: `${baseUrl}/warm-charcoal-diff`,
    viewportPreset: "desktop",
    styleId: "warm-charcoal",
  });
  assert.equal(warmDiffDesktop.summary.errors, 0, `warm-charcoal-diff desktop errors: ${JSON.stringify(warmDiffDesktop.issues)}`);
  assert.equal(
    warmDiffDesktop.score,
    100,
    `warm-charcoal-diff desktop must score 100/100 under warm-charcoal, got ${warmDiffDesktop.score}: ${JSON.stringify(warmDiffDesktop.issues)}`,
  );
  const warmDiffMobile = await checkUi({
    url: `${baseUrl}/warm-charcoal-diff`,
    viewportPreset: "mobile",
    styleId: "warm-charcoal",
  });
  assert.equal(warmDiffMobile.summary.errors, 0, `warm-charcoal-diff mobile errors: ${JSON.stringify(warmDiffMobile.issues)}`);
  assert.equal(
    warmDiffMobile.score,
    100,
    `warm-charcoal-diff mobile must score 100/100 under warm-charcoal, got ${warmDiffMobile.score}: ${JSON.stringify(warmDiffMobile.issues)}`,
  );

  // 6f. v3.1.0 Commercial Product Web fixture (#FFFFFF + photo hero + #2563EB CTA + dropdown nav + micro-UI cards + #0E1015 dark gallery + 2-col FAQ) passes 100/100 on desktop & mobile
  const commDesktop = await checkUi({
    url: `${baseUrl}/commercial-product`,
    viewportPreset: "desktop",
    styleId: "commercial-product",
  });
  assert.equal(commDesktop.summary.errors, 0, `commercial-product desktop errors: ${JSON.stringify(commDesktop.issues)}`);
  assert.equal(
    commDesktop.score,
    100,
    `commercial-product desktop must score 100/100 with zero dark-band/SaaS false positives, got ${commDesktop.score}: ${JSON.stringify(commDesktop.issues)}`,
  );

  const commMobile = await checkUi({
    url: `${baseUrl}/commercial-product`,
    viewportPreset: "mobile",
    styleId: "commercial-product",
  });
  assert.equal(commMobile.summary.errors, 0, `commercial-product mobile errors: ${JSON.stringify(commMobile.issues)}`);
  assert.equal(
    commMobile.score,
    100,
    `commercial-product mobile must score 100/100, got ${commMobile.score}: ${JSON.stringify(commMobile.issues)}`,
  );

  assert.equal(commDesktop.summary.warnings + commMobile.summary.warnings, 0);
  const rich = await checkUi({ url: baseUrl + "/saas-with-media", viewportPreset: "desktop" });
  assert.ok(!rich.issues.some(i => i.message.includes("6-section AI SaaS skeleton")));
  assert.ok(rich.issues.some(i => i.category === "copy-slop"));
  const unmarked = await checkUi({ url: baseUrl + "/unmarked-band", styleId: "commercial-product" });
  assert.equal(unmarked.score, 100, JSON.stringify(unmarked.issues));
  const extra = await checkUi({ url: baseUrl + "/two-bands", styleId: "commercial-product" });
  assert.ok(extra.issues.some(i => i.category === "style-drift" && i.message.includes("polarity")));
  const behind = await checkUi({ url: baseUrl + "/bar-behind" });
  assert.ok(!behind.issues.some(i => i.message.includes("Sticky bottom overlay")));
  // 6g. v3.1.0 Sticky bottom overlay collision check (opengen.ai real UX bug)
  const stickyCollision = await checkUi({
    url: `${baseUrl}/sticky-bottom-collision`,
    viewportPreset: "desktop",
  });
  assert.ok(
    stickyCollision.issues.some(
      (i) => i.category === "overlap" && i.severity === "error" && i.selector.includes("#faq-covered") && i.message.includes("Sticky bottom overlay obscures"),
    ),
    `Expected sticky bottom overlay collision catch, got: ${JSON.stringify(stickyCollision.issues)}`,
  );

  // 7. Verify rebuilt warm editorial light paper-atelier demo-after.html passes 100/100 (0 errors) on desktop AND mobile
  const afterAudit = await checkUi({
    url: `${baseUrl}/demo-after.html`,
    viewport: { width: 1280, height: 800 },
    styleId: "paper-atelier",
  });
  assert.equal(afterAudit.summary.errors, 0, `demo-after desktop errors: ${JSON.stringify(afterAudit.issues)}`);
  assert.equal(
    afterAudit.score,
    100,
    `demo-after desktop must score 100/100 under paper-atelier, got ${afterAudit.score}: ${JSON.stringify(afterAudit.issues)}`,
  );
  assert.equal(afterAudit.metrics.hasVisualCenterpiece, true);
  assert.equal(afterAudit.metrics.hasHoverTransition, true);

  const afterMobile = await checkUi({
    url: `${baseUrl}/demo-after.html`,
    viewportPreset: "mobile",
    styleId: "paper-atelier",
  });
  assert.equal(afterMobile.summary.errors, 0, `demo-after mobile errors: ${JSON.stringify(afterMobile.issues)}`);
  assert.equal(
    afterMobile.score,
    100,
    `demo-after mobile must score 100/100 under paper-atelier, got ${afterMobile.score}: ${JSON.stringify(afterMobile.issues)}`,
  );
  log(
    `Checker v3.1.0 passed: diff +${secondRun.diff.scoreDelta} pts, saas-cliche=${saasClicheV2.score}/100, commercial=${commDesktop.score}/${commMobile.score}, warm-charcoal=${warmDiffDesktop.score}/${warmDiffMobile.score}, demo-after=${afterAudit.score}/${afterMobile.score}`,
  );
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
    const extractJson = JSON.parse(extractOut);
    assert.ok(getStyleById(extractJson.anatomy.styleId));
    assert.ok(loadLayouts().some(layout => layout.id === extractJson.anatomy.layoutId));
    assert.ok(/^#F[4-9A-F][0-9A-F]{4}$/i.test(extractJson.palette.bg));
    assert.equal(extractJson.palette.accent, "#1B4332");

    const { stdout: briefOut } = await execFileAsync(
      process.execPath,
      [serverEntry, "--brief", "cloud hosting for production Discord bots", "--json", "--compact"],
      { encoding: "utf8" },
    );
    const briefJson = JSON.parse(briefOut) as {
      matchedDomain: string;
      narrativeArc: { id: string };
      copyDirection: { voiceArchetype: string };
      bannedVisualCliches: string[];
      rejectionQuestions: string[];
    };
    assert.equal(briefJson.matchedDomain, "dev-infra");
    assert.equal(briefJson.narrativeArc.id, "interactive-proof-first");
    assert.equal(briefJson.copyDirection.voiceArchetype, "Blunt Systems Engineer");
    assert.ok(briefJson.bannedVisualCliches.length >= 4);
    assert.equal(briefJson.rejectionQuestions.length, 7);

    const { stdout: craftOut } = await execFileAsync(
      process.execPath,
      [serverEntry, "--craft-kit", "AI agent copilot", "--json", "--compact"],
      { encoding: "utf8" },
    );
    const craftJson = JSON.parse(craftOut) as {
      totalSelected: number;
      recommended: Array<{ name: string }>;
      installCommands: string[];
      tsxPrimitives: {
        SlidingSegmentedControl: string;
        TactileSwitch: string;
        AppStageFrame: string;
        LivingAtmosphereCanvas: string;
        VisualBentoCard: string;
      };
      mediaBlueprint: { heroVisualTiers: string[]; brandEcosystemIcons: string };
      craftBudget: { maxAmbientEffects: number };
      recipes: { subtleTactileSound: string };
    };
    assert.ok(craftJson.totalSelected >= 3 && craftJson.totalSelected <= 4);
    assert.ok(craftJson.recommended.some((r) => r.name === "affectUI"));
    assert.ok(craftJson.installCommands.includes("npm install motion lucide-react"));
    assert.ok(craftJson.tsxPrimitives.SlidingSegmentedControl.includes("layoutId"));
    assert.ok(craftJson.tsxPrimitives.AppStageFrame.includes("data-hero-stage"));
    assert.ok(craftJson.tsxPrimitives.LivingAtmosphereCanvas.includes("requestAnimationFrame"));
    assert.ok(craftJson.tsxPrimitives.VisualBentoCard.includes("aspect-[16/10]"));
    assert.ok(craftJson.mediaBlueprint.heroVisualTiers.length === 3);
    assert.equal(craftJson.craftBudget.maxAmbientEffects, 1);
    assert.ok(craftJson.recipes.subtleTactileSound.includes("AudioContext"));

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
      hygieneLabel: string;
      visualCritiqueChecklist: string[];
    };
    assert.equal(checkJson.passed, true);
    assert.ok(checkJson.score >= 95);
    assert.ok(checkJson.hygieneLabel.includes("NOT art-direction approval"));
    assert.equal(checkJson.visualCritiqueChecklist.length, 7);

    const { stdout: compactOut } = await execFileAsync(
      process.execPath,
      [
        serverEntry,
        "--check",
        `${baseUrl}/fixture-good.html`,
        "--style",
        "obsidian-craft",
        "--compact",
      ],
      { encoding: "utf8" },
    );
    assert.ok(
      compactOut.includes("Technical Hygiene:") && compactOut.includes("NOT art-direction approval"),
      `CLI --compact must print honest hygiene framing, got: ${compactOut}`,
    );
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
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    await page.goto(`${baseUrl}/demo-before.html`, { waitUntil: "load" });
    const beforeBuf = await page.screenshot({ type: "png" });

    await page.goto(`${baseUrl}/demo-after.html`, { waitUntil: "load" });
    await page.click('[data-mode="capped"]');
    const cappedVal = await page.textContent("#metric-val");
    assert.equal(cappedVal?.trim(), "$0.00 overage", "Interactive telemetry mode pill must update state");
    await page.click('[data-mode="stream"]');
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.waitForTimeout(220);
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
      background: #0B0D12;
      color: #F4F6FA;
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
    .meta { color: #93A0B4; font-size: 12px; }
    .frame { border: 1px solid #242C3A; border-radius: 8px; overflow: hidden; background: #0B0D12; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45); line-height: 0; }
    .frame.good { border-color: #364154; }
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
        <span class="meta">paper-atelier + editorial ledger</span>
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

async function testAssets() {
  const root = mkdtempSync(join(tmpdir(), "ad-assets-"));
  const env: NodeJS.ProcessEnv = { ART_DIRECTOR_CACHE_DIR: join(root, "cache") };
  const calls: string[] = [];
  let time = 0, revalidated = 0, tracks = 0, attempts = 0;
  const server = createServer((req, res) => {
    const url = new URL(req.url!, "http://localhost");
    const path = url.pathname;
    calls.push(path);
    const q = url.searchParams.get("q");
    if (path === "/api.iconify.design/lucide/camera.svg" && attempts++ === 0) {
      res.writeHead(503).end();
      return;
    }
    if (req.headers["if-none-match"] === '"mock-v1"') {
      revalidated++;
      res.writeHead(304).end();
      return;
    }
    res.setHeader("ETag", '"mock-v1"');
    const json = (body: unknown) => res.end(JSON.stringify(body));
    if (path === "/api.iconify.design/search") {
      assert.equal(url.searchParams.get("prefix"), "lucide");
      return json({ icons: ["tabler:camera", "lucide:camera", "lucide:camera-off", "lucide:camera-off", "lucide:switch-camera"] });
    }
    if (path === "/api.svgl.app/") {
      const title = url.searchParams.get("search");
      return json([{ title, route: title === "Invalid" ? "https://mock.test/invalid.svg" :
        { light: "https://mock.test/light.svg", dark: "https://mock.test/dark.svg" },
        ...(title === "Invalid" ? {} : { wordmark: "https://mock.test/wordmark.svg" }) }]);
    }
    if (path === "/mock.test/invalid.svg") return res.end("<html>not an svg</html>");
    if (path.endsWith(".svg")) return res.end('<svg fill="none" width="24" height="24" stroke="#113355"><path d="M1 1L12 12"/></svg>');
    if (path === "/api.openverse.org/v1/images/") {
      if (url.searchParams.get("license") !== "cc0,pdm") return res.writeHead(400).end();
      return json({ results: q === "ocean" ? ["by", "cc0", "pdm"].map(license => ({
        creator: "Local", license, url: "https://mock.test/" + license + ".jpg",
        foreign_landing_url: "https://mock.test/" + license,
      })) : [] });
    }
    if (path.startsWith("/pixabay.com/api/")) {
      if (url.searchParams.get("key") !== "mock-pixabay") return res.writeHead(403).end();
      return json({ hits: [{ user: "Mock", pageURL: "https://mock.test/credit",
        ...(path.endsWith("videos/") ? { videos: { medium: { url: "https://mock.test/sample.mp4" } } } :
          { largeImageURL: "https://mock.test/photo.jpg" }) }] });
    }
    if (path.endsWith(".jpg")) return res.end(readFileSync(join(testsDir, "hero.jpg")));
    if (path.endsWith(".mp4")) return res.end(Buffer.from("000000146674797069736f6d00000200", "hex"));
    if (path.startsWith("/api.unsplash.com/")) {
      if (req.headers.authorization !== "Client-ID mock-unsplash") return res.writeHead(403).end();
      if (path.endsWith("/download")) { tracks++; return json({}); }
      return json({ results: [{ urls: { regular: "https://images.unsplash.com/sample?ixid=kept" },
        user: { name: "Studio", links: { html: "https://unsplash.com/@studio" } },
        links: { html: "https://unsplash.com/photos/example", download_location: "https://api.unsplash.com/photos/example/download" } }] });
    }
    res.writeHead(404).end();
  });
  await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const runtime = { env, now: () => time, request: (async (url: string, options: RequestInit) => {
    const remote = new URL(url);
    return fetch(base + "/" + remote.hostname + remote.pathname + remote.search, options);
  }) as typeof fetch };
  const get = (input: AssetInput) => sourceCommercialAssets({ downloadDir: join(root, "public"), ...input }, runtime);
  try {
    await assert.rejects(get({ kind: "photo", query: "bad", count: 7 }));
    const offline = await get({ kind: "photo", query: "cliffs", allowNetwork: false, paletteHex: ["#102030"] });
    assert.equal(offline.kind, "art_brief");
    assert.equal(offline.fallback, true);
    assert.deepEqual(offline.artDirectionPrompt.paletteHex, ["#102030"]);
    assert.deepEqual(Object.keys(offline.artDirectionPrompt), ["subject", "lighting", "paletteHex", "materialTexture", "composition", "negativeSpaceZone", "aspectRatio", "avoid"]);
    assert.equal(calls.length, 0);
    const icon = { kind: "ui_icon", query: "camera" } as const;
    const first = await get(icon);
    assert.equal(attempts, 2);
    assert.equal(first.assets[0].spdx, "ISC");
    assert.match(String(first.assets[0].svg), /viewBox="0 0 24 24"/);
    assert.match(String(first.assets[0].svg), /fill="none".*stroke="currentColor"/);
    time += 86_399_999;
    assert.deepEqual(await get(icon), first);
    assert.equal(calls.length, 2);
    time += 2;
    assert.deepEqual(await get(icon), first);
    assert.equal(revalidated, 1);
    assert.deepEqual(await get({ ...icon, allowNetwork: false }), first);
    assert.equal(calls.length, 3);
    const icons = await get({ ...icon, count: 3 });
    assert.deepEqual(icons.assets.map(a => a.id), ["lucide:camera", "lucide:camera-off", "lucide:switch-camera"]);
    assert.ok(!calls.some(path => path.includes("/tabler/")));
    for (const family of ["phosphor", "tabler"] as const) {
      const item = (await get({ ...icon, iconFamily: family })).assets[0];
      assert.equal(item.id, family === "tabler" ? "tabler:camera" : "ph:camera");
      assert.equal(item.spdx, "MIT");
    }
    const logo = (await get({ kind: "brand_logo", query: "Mock", polarity: "both" })).assets[0];
    assert.equal(logo.provider, "svgl");
    assert.match(JSON.stringify(logo.route), /light\.svg.*dark\.svg/);
    assert.match(JSON.stringify(logo.wordmark), /wordmark\.svg/);
    assert.match(JSON.stringify(logo), /#113355/);
    assert.doesNotMatch(JSON.stringify(logo), /currentColor/);
    const fallback = await get({ kind: "brand_logo", query: "Invalid" });
    assert.equal(fallback.assets[0].id, "simple-icons:invalid");
    const photos = await get({ kind: "photo", query: "ocean", count: 2 });
    assert.deepEqual(photos.assets.map(a => a.license), ["cc0", "pdm"]);
    assert.ok(!calls.includes("/mock.test/by.jpg"));
    assert.equal((await get({ kind: "video", query: "wave" })).kind, "art_brief");
    env.PIXABAY_API_KEY = "mock-pixabay";
    for (const kind of ["photo", "video"] as const) {
      const item = (await get({ kind, query: "wave" })).assets[0];
      assert.equal(item.provider, "pixabay");
      assert.equal(item.integrationContract, "download-to-public");
      assert.ok(existsSync(String(item.localPath)));
      assert.ok(String(item.localPath).endsWith(kind === "photo" ? ".jpg" : ".mp4"));
      assert.doesNotMatch(JSON.stringify(item), /mock-pixabay/);
    }
    delete env.PIXABAY_API_KEY;
    env.UNSPLASH_ACCESS_KEY = "mock-unsplash";
    for (let i = 0; i < 2; i++) {
      const item = (await get({ kind: "photo", query: "sun" })).assets[0];
      assert.equal(item.integrationContract, "hotlink-with-utm-credit");
      assert.equal(item.url, "https://images.unsplash.com/sample?ixid=kept");
      assert.match(JSON.stringify(item.attribution), /utm_source=art_director&utm_medium=referral/);
      assert.ok(!item.localPath && item.downloadTriggered);
    }
    assert.equal(tracks, 2);
    assert.ok(!calls.some(path => path.includes("images.unsplash.com")));
    log("Asset contracts, licensed selection, retry, ETag revalidation and cache-only mode passed.");
  } finally {
    await new Promise<void>(done => server.close(() => done()));
    rmSync(root, { recursive: true, force: true });
  }
}

async function testRealism(baseUrl: string) {
  const dir = mkdtempSync(join(tmpdir(), "art-director-v3-"));
  const cli = async (...args: string[]) => {
    const result = await execFileAsync(process.execPath, [serverEntry, ...args, "--json", "--compact"], { cwd: dir, encoding: "utf8" });
    return JSON.parse(result.stdout);
  };
  try {
    for (const color of ["#FF0000", "#2563EB", "#808080", "#050505", "#FFFFFF", "#1D4ED8"]) {
      assert.equal(fromOklch(toOklch(color)), color);
    }
    const palette = { accent: "#2563EB", bg: "#FFFFFF", ink: "#0F172A", muted: "#526071", surface: "#F6F7FA", border: "#497ACC" };
    const swapped = swapBrand(palette, "#C44150");
    assert.equal(swapped.accent, "#C44150");
    for (const key of ["ink", "muted", "bg", "surface"] as const) assert.equal(swapped[key], palette[key]);
    assert.notEqual(swapped.border, palette.border);
    assert.ok(Math.abs(toOklch(swapped.border).l - toOklch(palette.border).l) < 0.005);
    assert.throws(() => swapBrand(palette, "#ZZZZZZ"));

    const result = await cli("--extract", baseUrl + "/deep", "--depth", "anatomy", "--brand-primary", "#C44150", "--design-md");
    assert.equal(result.palette.accent, "#C44150");
    assert.match(result.tokenSnippet, /--accent: #C44150/);
    assert.equal(result.anatomy.hasPhotographicHero, true);
    assert.equal(result.anatomy.navigation.dropdownCount, 1);
    assert.equal(result.anatomy.navigation.sticky, true);
    assert.match(result.anatomy.hero.openTypeFeatures, /ss01/);
    assert.ok(result.anatomy.hero.h1TrackingPx < 0 && result.anatomy.hero.hasInput);
    assert.ok(result.anatomy.elevationSystem.shadows.length);
    assert.equal(result.anatomy.sectionSequence[2].polarity, "dark");
    assert.equal(result.anatomy.sectionSequence[2].bgHex, "#0E1015");
    assert.ok(result.anatomy.sectionSequence[2].mediaAreaRatio > 0);
    assert.match(result.anatomy.sectionSequence[1].grid, /px/);
    assert.deepEqual(result.anatomy.footer, { type: "directory", columnCount: 2, linkCount: 3,
      hasLocalePicker: true, hasLegalRow: true, invertedDark: true });
    assert.equal(readFileSync(join(dir, "DESIGN.md"), "utf8"), result.designMd);
    assert.match(result.designMd, /^---\ntokens:\n[\s\S]*accent: "#C44150"[\s\S]*\n---\n\n# Design rules/);

    const url = baseUrl + "/commercial-product";
    const report = await cli("--check", url, "--reference-url", url, "--capture-tiles", "--style", "commercial-product");
    assert.equal(report.score, 100);
    const keys = ["whitespaceOccupancy", "mediaAreaRatio", "textAreaRatio", "haslerColorfulness", "quadtreeBalance", "jpegCompressionComplexity"];
    assert.deepEqual(Object.keys(report.referenceDeltas).sort(), [...keys].sort());
    for (const key of keys) {
      assert.ok(report.metrics[key] > 0 && Number.isFinite(report.metrics[key]));
      if (key !== "haslerColorfulness") assert.ok(report.metrics[key] <= 1);
      assert.ok(Math.abs(report.referenceDeltas[key]) < 0.001, key);
    }
    assert.match(report.visionNote, /Pass 1.*Pass 2/);
    assert.doesNotMatch(JSON.stringify(report), /base64,/);
    const names = ["desktop-hero", "desktop-mid", "desktop-footer", "mobile-hero"];
    assert.deepEqual(report.tiles, names.map(name => join(dir, ".art-director/audit", name + ".png")));
    for (const path of report.tiles) {
      const png = readFileSync(path);
      assert.equal(png.toString("ascii", 1, 4), "PNG");
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], path.includes("mobile-hero") ? [390, 844] : [1440, 900]);
    }
    assert.notDeepEqual(readFileSync(report.tiles[0]), readFileSync(report.tiles[2]));
    const entrance = await checkUi({ url: baseUrl + "/entrance" });
    const contrast = (id: string) => entrance.issues.find(i => i.category === "contrast" && i.selector.includes(id));
    assert.equal(contrast("#caption")?.severity, "warning");
    assert.equal(contrast("#copy")?.severity, "error");
    assert.equal(contrast("#faint")?.severity, "error");

    const other = await checkUi({ url, referenceUrl: baseUrl + "/warm-charcoal-diff" });
    assert.ok(other.referenceDeltas!.mediaAreaRatio > 0);
    assert.equal(other.tiles, undefined);

    const request = { query: "Managed Discord bot hosting with MCP", motionMode: "click-only", accentMode: "prismatic" } as const;
    const signature = getCreativeBrief(request);
    assert.equal(signature.track, "commercial-product-led");
    assert.equal(signature.recommendedStyleIds[0], "avatar-studio");
    assert.equal(signature.heroArtifact.block, "avatar-inspector");
    assert.match(signature.heroArtifact.proof, /Discord reply/);
    const darkAvatar = "Dark minimalist avatar creator";
    assert.equal(pickStyle({ product: darkAvatar }).style.id, "obsidian-minimal");
    assert.equal(getCreativeBrief({ query: darkAvatar }).recommendedStyleIds[0], "obsidian-minimal");
    const layout = getLayout({ pageType: "landing", product: request.query, motionMode: "click-only" });
    assert.equal(layout.layout.id, signature.recommendedLayoutId);
    assert.equal(layout.heroArtifact.name, signature.heroArtifact.name);
    const cinema = getLayout({ pageType: "visual-cinema-hero", product: "Infrastructure CLI", motionMode: "click-only" });
    assert.doesNotMatch(JSON.stringify(cinema), /looping|hover:-translate/i);
    assert.deepEqual(cinema.layout.visualMediaPlan, cinema.visualMediaPlan);
    assert.match(layout.tailwindSkeleton, /AvatarInspector/);
    assert.match(signature.accentRule, /one primary CTA/);
    const themed = pickStyle({ ...request, product: request.query });
    assert.equal(themed.style.id, "avatar-studio");
    assert.match(themed.cssVariables, /--prismatic-accent/);
    assert.doesNotMatch(themed.style.tactileButton.hoverCss, /transform/);
    const print = pickStyle({ product: "Ceramics lookbook", accentMode: "ink" });
    assert.equal(print.style.id, "field-catalogue");
    assert.equal(print.style.palette.text, print.style.palette.accent);
    assert.doesNotMatch(print.cssVariables, /prismatic/);
    assert.equal(pickStyle({ product: "Store", styleId: "field-catalogue" }).style.id, "field-catalogue");
    assert.equal(getCreativeBrief({ query: "CNC hardware" }).heroArtifact.kind, "hardware-specimen");
    assert.equal(getCreativeBrief({ query: "AI photo editor" }).heroArtifact.kind, "interactive-widget");
    assert.equal(getCreativeBrief({ query: "Ceramics lookbook" }).heroArtifact.kind, "editorial-photography");
    const kit = getCraftKit(request);
    assert.equal(kit.craftBudget.maxAmbientEffects, 0);
    assert.ok(kit.recommended.every(item => item.role !== "atmosphere"));
    assert.doesNotMatch(JSON.stringify(kit.tsxPrimitives), /requestAnimationFrame|hover:-translate/);
    assert.equal(getCraftKit({ query: request.query }).craftBudget.maxAmbientEffects, 1);
    const cliBrief = await cli("--brief", request.query, "--motion-mode", "click-only", "--accent-mode", "prismatic");
    assert.deepEqual(cliBrief.heroArtifact, signature.heroArtifact);
    assert.equal(cliBrief.motionMode, "click-only");
    assert.equal(cliBrief.accentMode, "prismatic");

    const spectrum = "linear-gradient(90deg, red, orange, lime, blue, violet)";
    const map = '<div class="dotted-world-map" style="width:300px;height:150px"></div><p>Four regions. EU-1 14ms EU-2 19ms US-1 22ms AP-1 31ms</p>';
    const grid = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">' +
      Array.from({ length: 6 }, (_, i) => '<article style="height:138px"><h3>Capability ' + i + '</h3><p>Standard coverage</p></article>').join("") + '</div>';
    const sample = join(dir, "signature.html");
    async function auditSignature(body: string, prismatic = true) {
      writeFileSync(sample, '<!doctype html><html><head><title>Signature test</title>' +
        '<style>@keyframes drift{to{transform:translateY(3px)}}button{height:48px;min-width:110px;border-radius:8px;background:black;color:white}</style>' +
        '</head><body><main><section><h1>Choose a region</h1>' + body + '</section></main></body></html>');
      return checkUi({ url: sample, motionMode: "click-only", accentMode: prismatic ? "prismatic" : "brand" });
    }
    const action = '<button data-primary style="background-image:' + spectrum + '">Start</button>';
    const generic = await auditSignature(map + grid + '<div style="animation:drift 2s infinite;background:' + spectrum + '">Full panel</div>');
    for (const pattern of [/map and region latency/i, /uniform SaaS cards/i, /Prismatic accent/, /Automatic motion/]) {
      assert.ok(generic.issues.some(i => pattern.test(i.message) && i.severity === "warning"), pattern.toString());
    }
    const evidence = '<output data-product-proof>Release 312 acknowledged the gateway reconnect</output>';
    const grounded = await auditSignature(map + evidence + action + grid.replaceAll("<p>", "<button>Inspect</button><p>"));
    assert.ok(!grounded.issues.some(i => /uniform SaaS cards|map and region|Prismatic|gradient|hover physics|Automatic motion/i.test(i.message)));
    const repeated = await auditSignature(action + action);
    assert.ok(repeated.issues.some(i => /Prismatic accent/.test(i.message)));
    const unapproved = await auditSignature(action, false);
    assert.ok(unapproved.issues.some(i => /Prismatic accent/.test(i.message)));
    const edge = await auditSignature('<div style="height:1px;background:' + spectrum + '"></div>');
    assert.ok(!edge.issues.some(i => /Prismatic accent|gradient/.test(i.message)));
    const masked = await auditSignature('<div style="border:1px solid transparent;background:linear-gradient(white,white) padding-box,' + spectrum + ' border-box">Detail</div>');
    assert.ok(!masked.issues.some(i => /Prismatic accent|gradient/.test(i.message)));
    const card = await auditSignature('<article data-hero-artifact="" style="background:linear-gradient(oklch(70% .19 10),oklch(70% .19 140),oklch(70% .19 260))">A card</article>');
    assert.ok(card.issues.some(i => /Prismatic accent/.test(i.message)));
    assert.ok(card.issues.some(i => /Unnamed hero artifact/.test(i.message)));

    assert.equal(blockNames.length, 13);
    assert.equal(new Set(blockNames).size, 13);
    assert.throws(() => getSectionBlock("../package.json"));
    for (const name of blockNames) {
      const item = getSectionBlock(name);
      assert.equal(item.shadcnInstallCmd, "npx shadcn@latest add levanbuachidze/art-director/" + name);
      assert.equal(item.files.length, 1);
      const code = item.files[0].content;
      assert.ok(item.htmlCssGuidance && item.dependencies.length === 0);
      for (const token of item.tokenBindings) assert.ok(code.includes("var(" + token + ")"), name + token);
      const { diagnostics } = ts.transpileModule(code, {
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
        fileName: name + ".tsx", reportDiagnostics: true,
      });
      assert.deepEqual(diagnostics, [], name);
    }

    const brief = await cli("--assets", "art_brief", "mountains", "--offline", "--aspect-ratio", "portrait");
    assert.equal(brief.artDirectionPrompt.aspectRatio, "portrait");
    const settings = join(dir, ".claude/settings.json");
    await cli("init", "--hooks", "--dry-run");
    assert.ok(!existsSync(settings));
    mkdirSync(dirname(settings));
    writeFileSync(settings, JSON.stringify({ env: { KEEP: "yes" }, hooks: { PostToolUse: [{ matcher: "Bash", hooks: [] }] } }));
    await cli("init", "--hooks");
    await cli("init", "--hooks");
    const config = JSON.parse(readFileSync(settings, "utf8"));
    assert.equal(config.env.KEEP, "yes");
    assert.deepEqual(config.hooks.PostToolUse.map((g: { matcher: string }) => g.matcher), ["Bash", "Edit|Write"]);
    const hook = config.hooks.PostToolUse[1].hooks[0].command;
    const lint = (event: unknown, args = [serverEntry, "--hook-lint"]) =>
      spawnSync(process.execPath, args, { cwd: dir, input: JSON.stringify(event), encoding: "utf8" });
    const write = (content: string, file_path = "src/Hero.tsx") => ({ tool_name: "Write", tool_input: { content, file_path } });
    const bad = write('<a href="#">Scale effortlessly</a><p class="tracking-[-0.08em]">Lorem ipsum</p>');
    const blocked = lint(bad);
    assert.equal(blocked.status, 2);
    assert.equal(blocked.stdout, "");
    for (const issue of ["copy", "habit", "placebo", "placeholder"]) assert.ok(blocked.stderr.includes(issue));
    assert.equal(lint(bad, hook.split(" ").slice(1)).status, 2);
    assert.equal(lint({ tool_name: "Edit", tool_input: { file_path: "page.jsx", new_string: "<button onClick={() => {}}>Go</button>" } }).status, 2);
    for (const good of [
      write("Lorem ipsum", "tests/helper.ts"), write("Lorem ipsum", "README.md"),
      write('<a href="#faq">FAQ</a>'), write("<code>Lorem ipsum</code>"), write('<!-- Lorem ipsum -->'),
      write('<button onClick={submit}>Send</button>'), write("Lorem ipsum // art-director-ignore"),
      write("/* art-director-ignore */ Lorem ipsum"), { tool_input: { file_path: 7 } },
    ]) assert.equal(lint(good).status, 0);
    log("Registry, OKLCH, DESIGN.md, anatomy, metrics, deltas, PNG dimensions and standalone hooks passed.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function testMcpStdio(): Promise<void> {
  log("Testing MCP stdio server handshake and 8-tool registration...");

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
      if (responses.length >= 5) {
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
        clientInfo: { name: "verify-script", version: "1.0.0" },
      },
    })}\n`,
  );
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })}\n`);

  for (const [id, name, args] of [
    [3, "source_commercial_assets", { kind: "art_brief", query: "Studio portrait", allowNetwork: false }],
    [4, "get_section_block", { name: "avatar-inspector" }],
    [5, "get_creative_brief", { query: "A commercial mascot creator", motionMode: "click-only", accentMode: "prismatic" }],
  ]) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } }) + "\n");
  }
  try {
    await waitForResponses;
  } finally {
    child.kill();
  }

  const listResp = responses.find((r) => r.id === 2) as
    | { result?: { tools?: Array<{ name: string }> } }
    | undefined;
  assert.ok(listResp?.result?.tools, "tools/list must return registered tools");

  for (const id of [3, 4, 5]) {
    const response = responses.find(r => r.id === id)?.result as { content: Array<{ type: string; text: string }> };
    assert.ok(response && !("structuredContent" in response));
    assert.equal(response.content[0].type, "text");
    const payload = JSON.parse(response.content[0].text);
    if (id === 5) {
      assert.equal(payload.motionMode, "click-only");
      assert.equal(payload.accentMode, "prismatic");
      assert.equal(payload.heroArtifact.block, "avatar-inspector");
    } else assert.ok(id === 3 ? payload.artDirectionPrompt : payload.shadcnInstallCmd);
  }
  const toolNames = listResp.result.tools.map((t) => t.name).sort();
  assert.deepEqual(toolNames, [
    "check_ui",
    "extract_style",
    "get_craft_kit",
    "get_creative_brief",
    "get_layout",
    "get_section_block",
    "pick_style",
    "source_commercial_assets",
  ]);
  log(`MCP stdio passed: registered tools = ${toolNames.join(", ")}`);
}

async function main(): Promise<void> {
  const { server, baseUrl, setDiffFixed } = await startFixtureServer();
  try {
    await testAssets();
    await testRealism(baseUrl);
    await testPickerLayoutsAndStacks();
    await testExtractor(baseUrl);
    await testCalibrationAndCheckerV10(baseUrl, setDiffFixed);
    await testCliInitAndJson(baseUrl);
    await generateBeforeAfterComposite(baseUrl);
    await testMcpStdio();
    log("All v3.1.0 verification checks passed.");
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
