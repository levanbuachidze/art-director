# art-director

[![npm](https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214&label=npm)](https://www.npmjs.com/package/@levanbuachidze/art-director)
[![CI](https://img.shields.io/github/actions/workflow/status/levanbuachidze/art-director/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/levanbuachidze/art-director/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-111214?style=flat-square)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20-111214?style=flat-square)](./package.json)

`art-director` is an MCP server and CLI that pairs deterministic UI design tokens, visual-first layout archetypes, and React component primitives with a live Playwright browser auditor for AI coding agents. Static prompt files fail because coding agents cannot inspect rendered pixels, real visual media, mobile viewports, keyboard focus rings, or dead click handlers from source code alone. `art-director` closes that loop by feeding structured tokens and media blueprints into generation and auditing the rendered DOM in headless Chromium before code ships.

![art-director light and dark showcase](./assets/showcase.png)

## How it works

```text
1. pick_style + get_layout + get_craft_kit
        |  tokens, visualMediaPlan, mediaBlueprint, 5 TSX primitives
        v
2. Build UI with real visual media (or inspect a live URL with extract_style)
        |
        v
3. check_ui (headless Chromium at 1440x900 and 390x844)
        |  media richness, neon CTA check, contrast, click/Escape/Tab probes, diff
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
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | Deterministic preset from 11 systems (`tactile-minimal` light and `obsidian-minimal` dark with crisp architectural ivory `#F4F5F7` primary CTAs, restrained domain accent pools, `--cta-bg` / `--cta-fg` tokens, `#232836` dark active tabs), concentric radii, stack-detected `tokenSnippet` (`tailwind-v4`, `tailwind-v3`, `css`), and `doNotInclude` bans. |
| `get_layout` | `pageType`, `product?`, `density?` | Visual-first compositional archetype (`visual-cinema-hero`, `bento-craft-showcase`, `editorial-media-split`, `hardware-cinema`, `editorial-poster`, `product-stage-unified`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`), `visualMediaPlan`, ASCII wireframe, copy-ready `tailwindSkeleton`, and `contextGates`. |
| `get_craft_kit` | `query`, `polarity?`, `styleId?` | Top 3 to 4 domain-routed UI libraries, verified `installCommands`, 5 polarity-aware React/TSX components (`LivingAtmosphereCanvas`, `VisualBentoCard`, `SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`), `mediaBlueprint` (hero visual tiers plus brand ecosystem SVG icon guidance), 7 CSS recipes, and restraint budget. |
| `extract_style` | `url`, `viewport?`, `projectDir?`, `format?` | Headless Chromium visual-area weighted palette extraction (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded font stack via `document.fonts`, dominant radius, stack-aware `tokenSnippet`, and a 5-rule style contract. |
| `check_ui` | `url`, `viewport?`, `width?`, `height?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?`, `styleId?`, `expectedTokens?` | Calibrated `Technical Hygiene` score (`0` to `100`, explicitly separate from art-direction approval), deduplicated findings with concrete CSS fixes, in-session `diff`, pristine clean and optional redline screenshots, and a 5-point visual critique checklist. |

## Browser audit (`check_ui`)

```text
$ npx -y @levanbuachidze/art-director --check http://localhost:5173 --compact
Technical Hygiene: 78/100 (HYGIENE FAIL) (1E/4W) http://localhost:5173
- [E:overflow] #pricing-table: Element overflows viewport horizontally by 64px -> Set max-width: 100%; width: auto;
- [W:media-richness] main: Zero visual media detected: page relies purely on coded text boxes with no imagery, video, active canvas, or rich visual graphics -> Add bespoke artwork, looping video/GIF, or an active rendered <canvas>.
- [W:ai-slop] button.cta: Garish neon CTA fill (#22B8CF) on dark canvas looks like a generic crypto/gamer template -> Use crisp architectural ivory (#F4F5F7 bg / #090A0D ink) or deep tonal glass.
- [W:ux-integrity] #export-btn: Placebo/no-op button: clicking #export-btn produced zero DOM, state, scroll, or dialog change -> Wire #export-btn to a real action or remove it.
- [W:typography] h3.row-title: Cramped small-text tracking: h3.row-title (15px) uses tight negative letter-spacing (-0.75px / -0.050em) -> Reset letter-spacing: normal on h3.row-title; reserve negative tracking for headlines >= 32px.
```

`check_ui` evaluates 16 categories across desktop (`1440x900`), tablet (`768x1024`), and mobile (`390x844`):

| Audit group | What is verified in Chromium |
| :--- | :--- |
| Visual media and dark restraint | Strict real visual media presence (`media-richness`, `-10` deduction when a page ships coded text-only boxes with 0 loaded images, videos, active canvases, or rich SVG graphics), garish neon cyan/lime/magenta CTA fill detection on dark canvases (`ai-slop`), duplicate section imagery (`media-reuse`), and photo overlay clutter (`overlay-clutter`). |
| Layout and mobile | Horizontal overflow (`overflow`), same-layer element collisions (`overlap`), sibling card height alignment (`alignment`), concentric container radii, mobile first-screen hero framing above `y=560px`, mobile navigation access (`mobile-craft`), and lower-page repetitive 3-column card grids (`layout-balance`). |
| Typography and contrast | True alpha-composited WCAG AA contrast (`contrast`), custom font loading via `document.fonts`, desktop H1 scale ratio, prose line measure (`<= 760px`), desktop heading orphans without `text-wrap: balance`, cramped negative tracking on `<= 18px` labels (`typography`), and unreadable `< 9px` scaled inline SVG `<text>` diagrams. |
| Live functional UX and shipping | Clean screenshot capture before probing, `MutationObserver` plus live click probes catching placebo/no-op buttons, bare `href="#"` dead links, `Escape` dismissal on opened dialogs, keyboard `Tab` `:focus-visible` ring verification (`ux-integrity`), real `:hover` physics (`motion-craft`), style token compliance (`style-drift`), synthetic copy/persona checks (`copy-slop`), and starter metadata (`vite.svg`, generic `<title>`, missing OpenGraph in `brand-craft`). |

## Calibration and verification

- **Live production calibration**: Running `--check https://linear.app --compact` scores `82/100` (`HYGIENE PASS`) with `0` errors and `4` deduplicated warnings, verifying per-category score caps and zero false positives from the strict visual-media, neon-CTA, tracking, and lower-page rhythm rules.
- **Deterministic offline test suite**: `npm run verify` serves local Node `http` fixtures (never live external sites in CI) and asserts `>= 95/100` (`0` errors) on unified light and dark reference builds, full 16-category detection on `fixture-bad.html`, zero-media and neon-cyan dark page detection, session `diff` tracking, `extract_style` precision, and 5-tool MCP stdio registration.
- **Lean distribution**: Ships `21` files (`~110 kB` packed tarball) with three runtime dependencies (`@modelcontextprotocol/sdk`, `playwright`, `zod`) and Linux CI verification on every push.

## CLI

```bash
# Audit desktop and mobile with clean and annotated screenshots
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --style obsidian-minimal --clean-out ./preview.png --compact
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --viewport mobile --json --compact

# Get routed libraries, install commands, mediaBlueprint, and 5 TSX primitives
npx -y @levanbuachidze/art-director@latest --craft-kit "cloud container hosting" --polarity dark --json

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
│   ├── checker.ts      # Headless Chromium DOM, media, contrast, neon CTA, and UX auditor
│   ├── extractor.ts    # Visual-area weighted computed-style token extractor
│   ├── stack.ts        # Framework and Tailwind v3/v4 stack detector
│   ├── init.ts         # Agent SKILL.md installer (--init)
│   └── types.ts        # Strict shared TypeScript interfaces
└── data/
    ├── styles.json     # 11 design presets with ivory dark CTAs and restrained accent pools
    ├── layouts.json    # Visual-first archetypes (cinema, bento, media-split, product stage)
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
