# art-director

[![npm version](https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214)](https://www.npmjs.com/package/@levanbuachidze/art-director)
[![CI](https://img.shields.io/github/actions/workflow/status/levanbuachidze/art-director/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/levanbuachidze/art-director/actions)
[![License: MIT](https://img.shields.io/badge/license-MIT-0F131A?style=flat-square)](./LICENSE)

**Fixes how AI-built websites look AND how they actually work — domain-adaptive palettes, drop-in tactile TSX primitives, zero effect circus, zero placebo buttons.**

`art-director` is an open-source MCP server + CLI for coding agents (Claude Code, Cursor, Antigravity, Codex, Windsurf). It eliminates Linear-clone monoculture, sterile Tailwind wireframes, neon AI slop, and dead mock UI with domain-adaptive tactile palettes (`tactile-minimal`, `obsidian-minimal`, + 9 domain presets), unified full-width product stage archetypes, copy-ready React/TSX tactile primitives (`get_craft_kit`), live URL token extraction (`extract_style`), and full-page Playwright visual + functional UX integrity auditing (`check_ui`).

![Before and after using art-director](./assets/before-after.png)

![art-director redline UI audit](./assets/audit-preview.png)

## 5 MCP Tools

| Tool | Inputs | What It Gives Your Agent |
| :--- | :--- | :--- |
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | 11 curated tactile presets with a **domain-adaptive brand accent engine** (distinct accents across AI, telemetry, fintech, commerce, and editorial tools instead of cloning `#5E6AD2` or Tailwind `#2563EB`), calm machined-graphite dark segmented tabs (`#232836`), rounded concentric radii, 3D specular primary + frosted secondary button recipes, `surfaceCraft` OKLCH/glass tokens, stack-aware `tokenSnippet` (`tailwind-v4`, `tailwind-v3`, `css`), and domain-tailored `doNotInclude` bans |
| `get_layout` | `pageType`, `product?`, `density?` | Anti-wireframe compositional archetypes (`product-stage-unified`, `hardware-cinema`, `editorial-poster`, `studio-split-asymmetric`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) with strict `contextGates`, `doNotInclude` bans, honest `interactiveCenterpiece` specs, wireframe, and copy-ready `tailwindSkeleton` |
| `get_craft_kit` | `query`, `polarity?`, `styleId?` | Routes strictly by domain to return ONLY the **top 3–4** highest-signal UI/motion libraries, verified npm/CLI **`installCommands`**, **3 drop-in React/TSX primitives** (`SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame` with `motion/react` spring physics and calm dark-mode active pill contrast), 7 CSS micro-primitive recipes, and a strict **Anti-Circus Craft Budget** (`maxAmbientEffects: 1`) |
| `extract_style` | `url`, `viewport?`, `projectDir?`, `format?` | Visual-area weighted computed-style extraction from any live URL or local HTML file in headless Chromium: hex palette roles, loaded typography via `document.fonts`, geometry, stack-aware `tokenSnippet`, and a 5-rule style contract |
| `check_ui` | `url`, `viewport?`, `styleId?`, `expectedTokens?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?` | Honest `Technical Hygiene: X/100 (HYGIENE PASS — NOT art-direction approval)` audit across `desktop` (`1440x900`), `tablet` (`768x1024`), and `mobile` (`390x844`): real click probes catching **placebo/no-op buttons**, dead `href="#"` links, **`Escape`-trapped modals**, suppressed keyboard **`:focus-visible`** rings, **cramped small-text negative tracking (`<= 18px`)**, **cookie-cutter lower-page 3-column card grid fatigue (`layout-balance`)**, **Effect Circus Guard**, sharp/flat primary CTAs, broken concentric radii, unreadable miniature inline SVG diagrams (`< 9px`), shipping metadata/favicon (`vite.svg` / generic `<title>` / missing OG), LLM placeholder persona clichés, duplicate section photography (`media-reuse`), `[data-hero-stage]` mobile framing, live `:hover` physics, session `diff`, pristine clean previews, and a 5-point Red-Team Art-Direction Gate |

## Quick Setup

Install Chromium once for Playwright:

```bash
npx playwright install chromium
```

Optional project skill setup (`SKILL.md` for Claude Code, Codex, Antigravity):

```bash
npx -y @levanbuachidze/art-director init --target all
```

### Claude Code

```bash
claude mcp add art-director -- npx -y @levanbuachidze/art-director
```

### Codex (`~/.codex/config.toml`)

```toml
[mcp_servers.art-director]
command = "npx"
args = ["-y", "@levanbuachidze/art-director"]
```

### Cursor / Antigravity / Windsurf (MCP JSON)

Add to `.cursor/mcp.json`, Antigravity MCP config, or `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "art-director": {
      "command": "npx",
      "args": ["-y", "@levanbuachidze/art-director"]
    }
  }
}
```

### Local Build from Source

```bash
git clone https://github.com/levanbuachidze/art-director.git
cd art-director
npm install
npx playwright install chromium
npm run build
```

Point your MCP client at `node /path/to/art-director/dist/index.js`.

## CLI Usage

```bash
# Domain-routed UI craft kit (top 3-4 libraries + installCommands + drop-in TSX primitives)
npx -y @levanbuachidze/art-director --craft-kit "AI agent copilot" --polarity dark --compact
npx -y @levanbuachidze/art-director --craft-kit "SaaS analytics dashboard" --style tactile-minimal --json

# Full-page visual + functional UX hygiene audit (desktop & mobile)
npx -y @levanbuachidze/art-director --check http://localhost:3000 --style tactile-minimal --out ./audit.png --clean-out ./preview.png
npx -y @levanbuachidze/art-director --check https://linear.app --compact
npx -y @levanbuachidze/art-director --check ./dist/index.html --viewport mobile --json --compact

# Extract stack-aware tokens from any URL or local HTML file
npx -y @levanbuachidze/art-director --extract https://example.com --format auto --dir .
```

`--check` exits `0` on technical hygiene pass (`0` errors and score >= `80`), `1` on hygiene failure.

## Development

```bash
npm run build
npm run verify
```

## License

MIT
