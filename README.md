<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/banner-light.svg" />
  <img alt="art-director — Minimalist tactile UI and functional UX director for AI coding agents" src="./assets/banner-light.svg" width="760" />
</picture>

<p>
  <strong>Fixes how AI-built websites look — and how they actually work.</strong><br />
  One MCP server replacing fragmented static UI skills with domain-adaptive tactile systems, drop-in motion primitives, and live Playwright UX verification.
</p>

<p>
  <a href="https://www.npmjs.com/package/@levanbuachidze/art-director"><img src="https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214&label=npm" alt="npm version" /></a>
  <a href="https://github.com/levanbuachidze/art-director/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/levanbuachidze/art-director/ci.yml?branch=main&style=flat-square&label=CI" alt="CI status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-111214?style=flat-square" alt="MIT License" /></a>
  <a href="#5-mcp-tools"><img src="https://img.shields.io/badge/MCP_tools-5-E56B38?style=flat-square" alt="5 MCP Tools" /></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-111214?style=flat-square" alt="Node.js >= 20" />
</p>

<p>
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#5-mcp-tools">5 MCP Tools</a> &middot;
  <a href="#what-it-catches">What It Catches</a> &middot;
  <a href="#cli">CLI</a> &middot;
  <a href="#calibration">Calibration</a>
</p>

</div>

<p align="center">
  <img src="./assets/before-after.png" alt="Before and after using art-director" width="100%" />
</p>

<p align="center">
  <sub>Same product copy, rebuilt with <code>tactile-minimal</code> tokens and a unified full-width interactive product stage — scoring 100/100 on desktop and mobile.</sub>
</p>

---

## Why Not Just Another Static `SKILL.md`?

| Static Prompt Skills | `art-director` (MCP + CLI) |
| :--- | :--- |
| Text-only advice with no way to see what rendered | Live headless Chromium Playwright audit on desktop (`1440x900`), tablet (`768x1024`), and mobile (`390x844`) |
| Repeats the same dark-slate clone or Tailwind `#2563EB` wireframe | Domain-adaptive accent pools (`tactile-minimal`, `obsidian-minimal`, + 9 presets) and stack-aware token emission |
| Passive library name lists that agents ignore | Routed top 3–4 library picks + verified install commands + copy-ready React/TSX motion primitives (`get_craft_kit`) |
| Visual guesses that ship broken interactions | Real click, hover, and keyboard probes catching placebo buttons, `Escape`-trapped modals, missing `:focus-visible`, cramped tiny SVGs, and `vite.svg` tabs |
| Silent regressions between edits | In-session audit `diff` tracking fixed defects, score delta, and regressions alongside clean unannotated previews |

---

## Quick Start

Run directly over stdio with zero local cloning:

```bash
npx -y @levanbuachidze/art-director@latest
```

One-time Chromium install for Playwright audits (and optional project `SKILL.md` setup):

```bash
npx playwright install chromium
npx -y @levanbuachidze/art-director@latest init --target all
```

<details>
<summary><strong>Claude Code</strong></summary>

```bash
claude mcp add art-director -- npx -y @levanbuachidze/art-director@latest
```

</details>

<details>
<summary><strong>Cursor</strong> (<code>.cursor/mcp.json</code>)</summary>

```json
{
  "mcpServers": {
    "art-director": {
      "command": "npx",
      "args": ["-y", "@levanbuachidze/art-director@latest"]
    }
  }
}
```

</details>

<details>
<summary><strong>Antigravity</strong> (MCP config JSON)</summary>

```json
{
  "mcpServers": {
    "art-director": {
      "command": "npx",
      "args": ["-y", "@levanbuachidze/art-director@latest"]
    }
  }
}
```

</details>

<details>
<summary><strong>Codex</strong> (<code>~/.codex/config.toml</code>)</summary>

```toml
[mcp_servers.art-director]
command = "npx"
args = ["-y", "@levanbuachidze/art-director@latest"]
```

</details>

<details>
<summary><strong>Windsurf</strong> (<code>~/.codeium/windsurf/mcp_config.json</code>)</summary>

```json
{
  "mcpServers": {
    "art-director": {
      "command": "npx",
      "args": ["-y", "@levanbuachidze/art-director@latest"]
    }
  }
}
```

</details>

---

## 5 MCP Tools

| Tool | Purpose | Output |
| :--- | :--- | :--- |
| `pick_style` | Select a deterministic, domain-adaptive tactile design system | Palette with adaptive brand accent, calm dark active-tab tokens (`#232836`), 3D specular CTA + glass recipes, stack-aware `tokenSnippet` (`tailwind-v4`, `tailwind-v3`, `css`), and domain `doNotInclude` bans |
| `get_layout` | Pick an anti-wireframe compositional archetype (`product-stage-unified`, `hardware-cinema`, `editorial-poster`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) | Section wireframe, copy-ready `tailwindSkeleton`, honest `interactiveCenterpiece` spec, `contextGates`, and off-domain bans |
| `get_craft_kit` | Route strictly by query to the highest-signal UI/motion libraries | Top 3–4 domain-matched libraries (never all 20), verified `installCommands`, 3 drop-in React/TSX primitives (`SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`), 7 CSS recipes, and an Anti-Circus Craft Budget (`maxAmbientEffects: 1`) |
| `extract_style` | Reverse-engineer computed design tokens from any live URL or HTML file | Visual-area weighted hex palette roles, loaded typography via `document.fonts`, dominant radius, stack-aware `tokenSnippet`, and a 5-rule style contract |
| `check_ui` | Audit rendered visual craft and live functional UX in headless Chromium | Calibrated `Technical Hygiene` score (`NOT art-direction approval`), deduplicated findings with concrete CSS fixes, session `diff`, clean/redline screenshots, and a 5-point Red-Team Art-Direction Gate |

---

## What It Catches

<p align="center">
  <img src="./assets/audit-preview.png" alt="art-director redline Playwright UI audit" width="100%" />
</p>

`check_ui` audits **16 visual, typographic, and functional UX categories** in one headless Chromium pass:

- **Functional UX Integrity (`ux-integrity`)**: Live click probes catching placebo/no-op buttons, dead `href="#"` / `javascript:void(0)` links, modals that ignore `Escape`, and stripped keyboard `:focus-visible` rings.
- **Anti-Slop & Anti-Circus (`ai-slop`, `copy-slop`, `layout-balance`)**: Effect Circus Guard (`> 4` large colored glow shadows or `> 6` heavy hero blurs), repetitive 3-column lower-page card grids, 4-column KPI strips, `01-04` lists, LLM cliché copy (`"Two X. One Y."`, `"shaped by"`, `"Maya Chen"` / `"Acme Corp"`), and boxitis.
- **Typography & Micro-Craft (`typography`, `motion-craft`, `alignment`)**: Cramped negative tracking on small UI text (`<= 18px`), miniature inline SVG diagrams (`< 9px` rendered `<text>`), heading orphans, sharp/flat primary CTAs, live `:hover` physics, and broken concentric radii.
- **Responsive, Media & Shipping Hygiene (`mobile-craft`, `media-reuse`, `brand-craft`, `contrast`, `accessibility`)**: True alpha-composited WCAG contrast, duplicate section photography, buried mobile hero visuals (`y > 560px`), missing mobile nav triggers, and starter boilerplate (`vite.svg`, `Vite + React`, missing OpenGraph tags).

---

## Calibration

`art-director` separates **technical hygiene** from **art-direction approval** and calibrates per-category deductions so real production sites are scored fairly:

- **Live production benchmark (`https://linear.app`)**: Scores **`82/100 (HYGIENE PASS)`** with **`0` errors** and `4` deduplicated warnings — zero false positives from small-text tracking, tap targets, or lower-page rhythm rules.
- **Deterministic offline verification (`npm run verify`)**: Runs strictly against local Node `http` fixtures (never external networks in CI), asserting `>= 95/100` (`0` errors) on unified light/dark reference builds, `0/100` across all 16 defect categories on `fixture-bad.html`, session `diff` accuracy, `extract_style` precision, and clean 5-tool MCP stdio registration.

---

## CLI

Every audit and generator works directly from the terminal with `--json` and `--compact` output:

```bash
# Audit desktop and mobile, saving clean unannotated previews alongside redlines
npx -y @levanbuachidze/art-director@latest --check http://localhost:3000 --style tactile-minimal --out ./audit.png --clean-out ./preview.png
npx -y @levanbuachidze/art-director@latest --check https://linear.app --compact
npx -y @levanbuachidze/art-director@latest --check ./dist/index.html --viewport mobile --json --compact

# Get routed libraries, install commands, and drop-in TSX primitives
npx -y @levanbuachidze/art-director@latest --craft-kit "AI research workspace" --polarity dark --json

# Extract stack-aware tokens from any URL or local HTML file
npx -y @levanbuachidze/art-director@latest --extract https://example.com --format auto --dir .

# Install SKILL.md workflow instructions into a repository
npx -y @levanbuachidze/art-director@latest init --target all
```

`--check` exits `0` on technical hygiene pass (`0` errors and score `>= 80`) and `1` on hygiene failure.

---

## Local Development

```bash
git clone https://github.com/levanbuachidze/art-director.git
cd art-director
npm install
npx playwright install chromium
npm run build
npm run verify
```

---

## License

[MIT](./LICENSE) — Copyright (c) 2026 Levan Buachidze
