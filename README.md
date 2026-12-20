# art-director

[![npm](https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214&label=npm)](https://www.npmjs.com/package/@levanbuachidze/art-director)
[![CI](https://img.shields.io/github/actions/workflow/status/levanbuachidze/art-director/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/levanbuachidze/art-director/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-111214?style=flat-square)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20-111214?style=flat-square)](./package.json)

`art-director` is an MCP server and CLI that pairs deterministic UI design tokens and React component primitives with a live Playwright browser auditor for AI coding agents. Static prompt files fail because coding agents cannot inspect rendered pixels, mobile viewports, keyboard focus rings, or dead click handlers from source code alone. `art-director` closes that loop by feeding structured tokens into generation and auditing the rendered DOM in headless Chromium before code ships.

![art-director light and dark showcase](./assets/showcase.png)

## How it works

```text
1. pick_style + get_layout + get_craft_kit
        |  tokens, adaptive accent, wireframe, 3 TSX primitives
        v
2. Build UI (or inspect an existing URL with extract_style)
        |
        v
3. check_ui (headless Chromium at 1440x900 and 390x844)
        |  layout, WCAG contrast, click/Escape/Tab probes, session diff
        v
4. Fix flagged DOM and UX failures -> re-run check_ui -> Ship
```

## Quick start

Install Chromium once for Playwright audits, then run the MCP server over stdio:

```bash
npx playwright install chromium
npx -y @levanbuachidze/art-director@latest
```

Optional project workflow setup (`SKILL.md` pointers for supported agents):

```bash
npx -y @levanbuachidze/art-director@latest --init --target all
```

<details>
<summary>Claude Code</summary>

```bash
claude mcp add art-director -- npx -y @levanbuachidze/art-director@latest
```

</details>

<details>
<summary>Cursor (<code>.cursor/mcp.json</code>)</summary>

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
<summary>Antigravity (MCP config JSON)</summary>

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
<summary>Codex (<code>~/.codex/config.toml</code>)</summary>

```toml
[mcp_servers.art-director]
command = "npx"
args = ["-y", "@levanbuachidze/art-director@latest"]
```

</details>

<details>
<summary>Windsurf (<code>~/.codeium/windsurf/mcp_config.json</code>)</summary>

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

## MCP tools

All five tools are registered over stdio JSON-RPC (zero stdout logging).

| Tool | Key parameters | Concrete output |
| :--- | :--- | :--- |
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | Deterministic preset from 11 systems (`tactile-minimal`, `obsidian-minimal`, and 9 domain presets), adaptive brand accent selection, concentric radius tokens, dark segmented tab tokens (`#232836` on `#14171F`), button/surface CSS, stack-detected `tokenSnippet` (`tailwind-v4`, `tailwind-v3`, `css`), and `doNotInclude` bans. |
| `get_layout` | `pageType`, `product?`, `density?` | Compositional archetype (`product-stage-unified`, `hardware-cinema`, `editorial-poster`, `studio-split-asymmetric`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`), ASCII wireframe, copy-ready `tailwindSkeleton`, `interactiveCenterpiece`, and `contextGates`. |
| `get_craft_kit` | `query`, `polarity?`, `styleId?` | Top 3 to 4 domain-routed UI libraries, verified `installCommands`, 3 polarity-aware React/TSX components (`SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`), 7 CSS micro-primitive recipes, and a visual restraint budget (`maxAmbientEffects: 1`). |
| `extract_style` | `url`, `viewport?`, `projectDir?`, `format?` | Headless Chromium visual-area weighted palette extraction (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded font stack via `document.fonts`, dominant radius, stack-aware `tokenSnippet`, and a 5-rule style contract. |
| `check_ui` | `url`, `viewport?`, `width?`, `height?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?`, `styleId?`, `expectedTokens?` | Calibrated `Technical Hygiene` score (`0` to `100`, explicitly separate from art-direction approval), deduplicated findings with concrete CSS fixes, in-session `diff`, pristine clean and optional redline screenshots, and a 5-point visual critique checklist. |

## Browser audit (`check_ui`)

```text
$ npx -y @levanbuachidze/art-director --check http://localhost:5173 --compact
Technical Hygiene: 72/100 (HYGIENE FAIL) (1E/4W) http://localhost:5173
- [E:overflow] #pricing-table: Element overflows viewport horizontally by 64px -> Set max-width: 100%; width: auto;
- [W:ux-integrity] #export-btn: Placebo/no-op button: clicking #export-btn produced zero DOM, state, scroll, or dialog change -> Wire #export-btn to a real action or remove it.
- [W:ux-integrity] nav a: Keyboard :focus-visible ring is suppressed on nav a -> Add :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
- [W:typography] h3.row-title: Cramped small-text tracking: h3.row-title (15px) uses tight negative letter-spacing (-0.75px / -0.050em) -> Reset letter-spacing: normal on h3.row-title; reserve negative tracking for headlines >= 32px.
- [W:brand-craft] link[rel="icon"]: Default scaffolder favicon (/vite.svg) detected instead of custom brand icon -> Replace /vite.svg with a custom brand SVG/ICO favicon in <head>.
```

`check_ui` evaluates 16 categories across desktop (`1440x900`), tablet (`768x1024`), and mobile (`390x844`):

| Audit group | What is verified in Chromium |
| :--- | :--- |
| Layout and mobile | Horizontal overflow (`overflow`), same-layer element collisions (`overlap`), sibling card height alignment (`alignment`), concentric container radii, mobile first-screen hero framing above `y=560px` including `[data-hero-stage]` HTML windows, mobile navigation access (`mobile-craft`), and lower-page repetitive 3-column card grids (`layout-balance`). |
| Typography and contrast | True alpha-composited WCAG AA contrast (`contrast`), custom font loading via `document.fonts`, desktop H1 scale ratio, prose line measure (`<= 760px`), desktop heading orphans without `text-wrap: balance`, cramped negative tracking on `<= 18px` labels (`typography`), and unreadable `< 9px` scaled inline SVG `<text>` diagrams. |
| Live functional UX probes | Clean screenshot capture before probing, `MutationObserver` plus live click probes catching placebo/no-op buttons, bare `href="#"` and `javascript:void(0)` links, `Escape` dismissal on opened dialogs, keyboard `Tab` `:focus-visible` ring verification (`ux-integrity`), real `:hover` physics (`motion-craft`), and accessible control names (`accessibility`). |
| Visual hygiene and shipping | Style token compliance with `styleId` (`style-drift`), duplicate large section images (`media-reuse`), photo overlay clutter (`overlay-clutter`), hero glow/blur overload (`ai-slop`), synthetic copy and placeholder persona clusters (`copy-slop`), section tonal rhythm (`visual-rhythm`), and starter metadata checks (`vite.svg`, generic `<title>`, missing OpenGraph in `brand-craft`). |

## Calibration and verification

- **Live production calibration**: Running `--check https://linear.app --compact` scores `82/100` (`HYGIENE PASS`) with `0` errors and `4` deduplicated warnings, verifying per-category score caps and low false-positive rates on real production DOMs.
- **Deterministic offline test suite**: `npm run verify` serves local Node `http` fixtures (never live external sites in CI) and asserts `>= 95/100` (`0` errors) on unified light and dark reference builds, full 16-category detection on `fixture-bad.html`, session `diff` tracking, `extract_style` precision, and 5-tool MCP stdio registration.
- **Lean distribution**: Ships `21` files (`~105 kB` packed tarball) with three runtime dependencies (`@modelcontextprotocol/sdk`, `playwright`, `zod`) and Linux CI verification on every push.

## CLI

```bash
# Audit desktop and mobile with clean and annotated screenshots
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --style tactile-minimal --clean-out ./preview.png --compact
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --viewport mobile --json --compact

# Get routed libraries, install commands, and drop-in TSX primitives
npx -y @levanbuachidze/art-director@latest --craft-kit "AI research workspace" --polarity dark --json

# Extract stack-aware tokens from any URL or local HTML file
npx -y @levanbuachidze/art-director@latest --extract https://example.com --format auto --dir .

# Install SKILL.md workflow instructions into a repository
npx -y @levanbuachidze/art-director@latest --init --target all
```

`--check` exits `0` on technical hygiene pass (`0` errors and score `>= 80`) and `1` on failure.

## Project structure

```text
art-director/
├── src/
│   ├── index.ts        # MCP stdio server registration and CLI entrypoint
│   ├── picker.ts       # Deterministic style, accent pool, layout, and craft-kit router
│   ├── checker.ts      # Headless Chromium DOM, contrast, motion, and UX probe auditor
│   ├── extractor.ts    # Visual-area weighted computed-style token extractor
│   ├── stack.ts        # Framework and Tailwind v3/v4 stack detector
│   ├── init.ts         # Agent SKILL.md installer (--init)
│   └── types.ts        # Strict shared TypeScript interfaces
└── data/
    ├── styles.json     # 11 design presets with adaptive accent pools and tab tokens
    ├── layouts.json    # Anti-wireframe layout archetypes and Tailwind skeletons
    └── craft-kit.json  # Curated UI/motion library index and restraint budget
```

## Development

```bash
git clone https://github.com/levanbuachidze/art-director.git
cd art-director
npm install
npx playwright install chromium
npm run build
npm run verify
```

## License

[MIT](./LICENSE)
