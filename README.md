# art-director

[![npm](https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214&label=npm)](https://www.npmjs.com/package/@levanbuachidze/art-director)
[![CI](https://img.shields.io/github/actions/workflow/status/levanbuachidze/art-director/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/levanbuachidze/art-director/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-111214?style=flat-square)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20-111214?style=flat-square)](./package.json)

`art-director` is an MCP server and CLI that directs brand voice, visual medium, narrative structure, typography, component primitives, and live Playwright UX verification for AI coding agents. Clean buttons and passing CSS contrast cannot save a page built on floating 3D glass cubes, the 6-section AI SaaS template, repetitive period-ending headlines, or pitch-black monochrome defaults. `art-director` closes the full creative and engineering loop by locking authentic creative direction before code is written and auditing the rendered DOM in headless Chromium before anything ships.

![art-director editorial light and warm charcoal dark showcase](./assets/showcase.png)

## How it works

```text
1. get_creative_brief
        |  authentic visual medium (zero generic 3D renders), voice archetype, anti-template narrativeArc
        v
2. pick_style + get_layout + get_craft_kit
        |  6 studio typography pairings, balanced light/charcoal palettes, 5 drop-in TSX primitives
        v
3. Build with domain specificity (or extract from an existing URL with extract_style)
        |
        v
4. check_ui (headless Chromium at 1440x900 and 390x844)
        |  copy cadence, 6-section template check, word-crushing tracking, media, contrast, live UX probes
        v
5. Fix flagged failures + run 7-point Creative Director Rejection Pass -> Ship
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

All six tools are registered over stdio JSON-RPC (zero stdout logging).

| Tool | Key parameters | Concrete output |
| :--- | :--- | :--- |
| `get_creative_brief` | `query`, `domain?`, `tone?`, `polarity?` | Holistic pre-build brief: domain-routed authentic `visualDirection` (banning generic floating 3D cubes, monoliths, and glowing pucks), opinionated `copyDirection` voice archetype and anti-AI copy laws, one of 5 anti-template `narrativeArc` skeletons (`interactive-proof-first`, `editorial-manifesto`, `split-sticky-narrative`, `swiss-catalog-index`, `cinema-editorial-craft`), typography pairing hint, and 7 rejection questions. |
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | Deterministic preset from 12 studio systems spanning 6 Google Fonts pairings (`Geist + Geist Mono`, `Instrument Serif + Inter + IBM Plex Mono`, `Bricolage Grotesque + Inter + JetBrains Mono`, `Newsreader + Plus Jakarta Sans + IBM Plex Mono`, `Space Grotesk + DM Sans + JetBrains Mono`, and `Plus Jakarta Sans + DM Sans` reserved for warm light `tactile-minimal`), balanced light/stone/warm-charcoal/obsidian palettes, `-0.025em` max display tracking plus `--word-spacing-display`, and stack-detected `tokenSnippet`. |
| `get_layout` | `pageType`, `product?`, `density?` | Visual-first compositional archetype (`visual-cinema-hero`, `bento-craft-showcase`, `editorial-media-split`, `hardware-cinema`, `editorial-poster`, `product-stage-unified`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`), `visualMediaPlan`, ASCII wireframe, copy-ready `tailwindSkeleton`, and `contextGates`. |
| `get_craft_kit` | `query`, `polarity?`, `styleId?` | Top 3 to 4 domain-routed UI libraries, verified `installCommands`, 5 polarity-aware React/TSX components (`LivingAtmosphereCanvas`, `VisualBentoCard`, `SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`), `mediaBlueprint`, 7 CSS recipes, and restraint budget. |
| `extract_style` | `url`, `viewport?`, `projectDir?`, `format?` | Headless Chromium visual-area weighted palette extraction (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded font stack via `document.fonts`, dominant radius, stack-aware `tokenSnippet`, and a 5-rule style contract. |
| `check_ui` | `url`, `viewport?`, `width?`, `height?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?`, `styleId?`, `expectedTokens?` | Calibrated `Technical Hygiene` score (`0` to `100`, explicitly separate from art-direction approval), deduplicated findings with concrete CSS fixes, in-session `diff`, pristine clean and optional redline screenshots, and a 7-point Creative Director Rejection Pass. |

## Browser audit (`check_ui`)

```text
$ npx -y @levanbuachidze/art-director --check http://localhost:5173 --compact
Technical Hygiene: 76/100 (HYGIENE FAIL) (1E/5W) http://localhost:5173
- [E:overflow] #pricing-table: Element overflows viewport horizontally by 64px -> Set max-width: 100%; width: auto;
- [W:copy-slop] h1: Repetitive AI headline cadence: 4/4 h1/h2 headings end in a period with uniform sloganeering -> Vary headline structure and punctuation across sections.
- [W:copy-slop] p.pricing-note: Boilerplate AI SaaS phrase detected ("No surprise bills") -> Replace with concrete product mechanics, trade-offs, or verifiable numbers.
- [W:layout-balance] section.logos: Predictable 6-section AI SaaS skeleton detected (logo strip + 4-card bento + 3-col "Most popular" pricing + FAQ accordion) -> Call get_creative_brief and adopt a bespoke narrativeArc.
- [W:typography] h1: Crushed display word-spacing: h1 (56px) uses overly tight tracking (-0.045em < -0.032em) without compensating word-spacing -> Relax letter-spacing to -0.02em..-0.025em and add word-spacing: 0.02em.
- [W:ux-integrity] #export-btn: Placebo/no-op button: clicking #export-btn produced zero DOM, state, scroll, or dialog change -> Wire #export-btn to a real action or remove it.
```

`check_ui` evaluates holistic creative, visual, typographic, and functional UX rules across desktop (`1440x900`), tablet (`768x1024`), and mobile (`390x844`):

| Audit group | What is verified in Chromium |
| :--- | :--- |
| Copy cadence and template skeleton | Repetitive period-ending AI headline cadence (`>= 75%` of `h1`/`h2` headings in uniform 3 to 9 word sloganeering), boilerplate SaaS phrases (`No surprise bills`, `Built to keep`, `Everything you need to`, `Start building today`, `Scale effortlessly`, `Zero friction`), synthetic persona casts (`copy-slop`), and simultaneous 6-section SaaS template stacking (logo strip plus 4-card bento plus 3-column `Most popular` pricing plus FAQ accordion in `layout-balance`). |
| Visual authenticity and dark restraint | Genuine visual media or interactive domain artifact presence (`media-richness` recognizing images, video, active canvas, rich SVG graphics `>= 180x120`, and interactive config/calculator artifacts without forcing fake 3D cubes), garish neon CTA fills on dark canvases (`ai-slop`), duplicate section imagery (`media-reuse`), and photo overlay clutter (`overlay-clutter`). |
| Typography, contrast, and mobile | True alpha-composited WCAG AA contrast (`contrast`), crushed display word-spacing (`< -0.032em` on `>= 36px` headings without compensating `word-spacing`), cramped small-text negative tracking (`<= 18px`), desktop H1 scale, heading orphans, unreadable `< 9px` inline SVG `<text>` diagrams (`typography`), horizontal overflow (`overflow`), concentric radii (`alignment`), and mobile first-screen framing plus navigation access (`mobile-craft`). |
| Live functional UX and shipping | Clean screenshot capture before probing, `MutationObserver` plus live click probes catching placebo/no-op buttons, bare `href="#"` dead links, `Escape` dismissal on opened dialogs, keyboard `Tab` `:focus-visible` ring verification (`ux-integrity`), real `:hover` physics (`motion-craft`), smart `styleId` compliance (`style-drift`), and starter metadata (`vite.svg`, generic `<title>`, missing OpenGraph in `brand-craft`). |

## Calibration and verification

- **Live production calibration**: Running `--check https://linear.app --compact` scores `82/100` (`HYGIENE PASS`) with `0` errors and `4` deduplicated warnings, confirming zero false positives from the headline cadence, boilerplate phrase, 6-section skeleton, display word-crushing, and visual-media audits.
- **Deterministic offline test suite**: `npm run verify` serves local Node `http` fixtures (never live external sites in CI) and asserts `>= 95/100` (`0` errors) across distinct editorial light, warm charcoal dark, and unified reference builds, full defect detection on `fixture-bad.html` and a 6-section AI SaaS cliché fixture, `get_creative_brief` routing across 4 domains, 6 studio typography pairings in `pick_style`, session `diff` tracking, `extract_style`, and 6-tool MCP stdio registration.
- **Lean distribution**: Ships `22` files (`~125 kB` packed tarball) with three runtime dependencies (`@modelcontextprotocol/sdk`, `playwright`, `zod`) and Linux CI verification on every push.

## CLI

```bash
# Lock creative direction (visual medium, voice, anti-template narrative arc) before coding
npx -y @levanbuachidze/art-director@latest --brief "cloud runtime for production Discord bots" --json

# Audit desktop and mobile with clean and annotated screenshots
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --style warm-charcoal --clean-out ./preview.png --compact
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --viewport mobile --json --compact

# Get routed libraries, install commands, mediaBlueprint, and 5 TSX primitives
npx -y @levanbuachidze/art-director@latest --craft-kit "cloud bot hosting" --polarity dark --json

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
│   ├── index.ts                  # MCP stdio server (6 tools) and CLI entrypoint
│   ├── picker.ts                 # Deterministic creative brief, style, layout, and craft-kit router
│   ├── checker.ts                # Headless Chromium DOM, copy, template, media, and UX auditor
│   ├── extractor.ts              # Visual-area weighted computed-style token extractor
│   ├── stack.ts                  # Framework and Tailwind v3/v4 stack detector
│   ├── init.ts                   # Agent SKILL.md installer (--init)
│   └── types.ts                  # Strict shared TypeScript interfaces
└── data/
    ├── creative-directions.json  # Authentic visual mediums, voice archetypes, 5 narrative arcs
    ├── styles.json               # 12 studio presets across 6 curated Google Fonts pairings
    ├── layouts.json              # Visual-first compositional archetypes and skeletons
    └── craft-kit.json            # Curated UI/motion library index and restraint budget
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
