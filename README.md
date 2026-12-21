# art-director

[![npm](https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214&label=npm)](https://www.npmjs.com/package/@levanbuachidze/art-director)
[![CI](https://img.shields.io/github/actions/workflow/status/levanbuachidze/art-director/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/levanbuachidze/art-director/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-111214?style=flat-square)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20-111214?style=flat-square)](./package.json)

**v3.1.0** helps coding agents source assets, adapt a reference into DESIGN.md, install commercial sections and compare rendered pages in Chromium. Use the MCP server or CLI with Node 20 or newer.

![A white Reelcraft video studio with a photo action bar alongside Spool's warm charcoal configuration diff](./assets/showcase.png)

## Choose a track

Start with `get_creative_brief`. The same product prompt can lead to different designs when you specify the buyer or interface.

| Example prompt | Direction | Preset and layout |
| --- | --- | --- |
| AI video generator for creators | Photo hero, working prompt, three miniature previews, one dark gallery | `commercial-product` + `commercial-action-hero` |
| Consumer photo editor | Full-bleed photograph, frosted controls, vertical tabs and reviews | `consumer-editorial` + `consumer-showcase-split` |
| Managed Discord bot hosting | Inspect a named bot and replay a command with its reply | `avatar-studio` + `avatar-inspector` |
| Ceramics lookbook | Select a detail photograph to inspect glaze and texture | `field-catalogue` + `editorial-contact-sheet` |
| CLI for Discord workers | Interactive worker manifest and deployment diff | `warm-charcoal` + `visual-cinema-hero` |

Commercial routing covers creative apps, consumer tools, SaaS platforms, agencies, marketplaces, e-commerce and broad cloud hosting. Reserve code blocks and terminals for actual code products. Technical, finance and editorial briefs retain their domain-specific artifacts.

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

Eight tools return text over MCP stdio. The package includes 17 presets, 16 layouts, 9 TSX primitives and 13 complete sections.

| Tool | What you get |
| --- | --- |
| `get_creative_brief` | Track, visual medium, voice, narrative sequence, exclusions and recommended style and layout IDs |
| `pick_style` | Palette, typography, CTA treatment and CSS or Tailwind tokens for the detected stack |
| `get_layout` | Section order, wireframe, media guidance and a Tailwind skeleton. Pass a layout ID as `pageType` to select it directly. |
| `get_craft_kit` | Three or four suggested libraries, install commands and copyable components including `PlatformDropdownNav`, `PhotoActionHero`, `MicroUICard` and `DarkGalleryBand` |
| `source_commercial_assets` | Licensed media candidates, SVGs and an art direction prompt for every result |
| `extract_style` | Reference tokens, layout signals, optional section anatomy, brand palette and DESIGN.md |
| `get_section_block` | One complete React/Tailwind section with files, dependencies, token bindings, HTML/CSS guidance and a shadcn command |
| `check_ui` | Playwright findings, metrics, optional reference deltas, local viewport tiles and an in-session comparison |

### Choose a signature

Start with the `heroArtifact` returned by `get_creative_brief`. Name the subject, identify the source, and implement the specified action, visible result and fallback. For example, let a buyer inspect a named bot and see how it responds to a command. A latency map belongs beside a demonstrated workflow.

`pick_style` accepts a `styleId` override. `avatar-studio` pairs a porcelain stage with a vermilion action. `field-catalogue` pairs warm paper and pine ink with asymmetric photography. Use the recommended layout ID as `get_layout.pageType`.

Pass the same options to `get_creative_brief`, `pick_style`, `get_layout`, `get_craft_kit` and `check_ui`.

- `accentMode` defaults to `brand`. Choose `ink` for a solid ink action. Opt into `prismatic` for one primary CTA marked `data-primary` or a single 1px border. Mark the accent with `data-prismatic="cta"` or `data-prismatic="hairline"` and consume `--prismatic-accent` locally. Keep page, section and card fills solid.
- `motionMode` defaults to `tactile`. Choose `click-only` for still surfaces, activation feedback, tab changes, dialogs and user-directed 3D inspection. This disables the ambient budget and removes the hover requirement.

```bash
art-director --brief "Managed Discord bot hosting" --motion-mode click-only --accent-mode prismatic --json
art-director --check http://localhost:5173 --motion-mode click-only --accent-mode prismatic --compact
```

### Source assets

Pass `kind` and `query`. Optional fields are `count` (1 to 6), `aspectRatio` (wide, square, portrait), `polarity` (light, dark, both), `paletteHex` (one or more #RRGGBB values), `iconFamily`, `downloadDir` and `allowNetwork`.

- `brand_logo` checks [SVGL](https://svgl.app/docs/api) for light, dark and wordmark variants, then Iconify Simple Icons. Preserve official colors and review brand permissions.
- `ui_icon` stays in one Iconify family (lucide, phosphor or tabler) and returns SVG, viewBox, currentColor and SPDX metadata. SVGs are also saved when you set `downloadDir`.
- `photo` tries [Openverse](https://openverse.org/about) CC0 and public domain marks first. [Pixabay](https://pixabay.com/api/docs/) adds photos and `video` with `PIXABAY_API_KEY`. Both use `download-to-public` under `public/assets` or your chosen directory. Check rights at the source before shipping.
- With `UNSPLASH_ACCESS_KEY`, the last photo option uses [Unsplash](https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines). Each returned selection triggers its download endpoint. Follow `hotlink-with-utm-credit` using the supplied URL and photographer and Unsplash links.

The 24-hour cache uses `ART_DIRECTOR_CACHE_DIR` or `~/.cache/art-director/assets` and revalidates with ETags. With `allowNetwork: false`, eligible cached files remain usable. A miss, unavailable video provider or explicit `art_brief` returns a structured `artDirectionPrompt` for the subject, lighting, palette, texture, composition, negative space, crop and exclusions.

### Adapt a reference

`extract_style` accepts a URL or local HTML file. The default `depth: "tokens"` includes the original hero, band, dropdown, CTA, elevation and preset/layout signals. Set `depth: "anatomy"` for navigation, hero tracking and OpenType features, section colors, grids and media coverage, elevation and footer structure. `brandPrimaryHex` anchors the accent and rotates chromatic hues in OKLCH while retaining neutrals. Check contrast after a swap. `emitDesignMd: true` returns `designMd` with YAML tokens and Markdown rules. The CLI writes it to `DESIGN.md` or the path after `--design-md`.

### Install sections

Pass a `name` from [registry.json](./registry.json) to `get_section_block`. The bundled files use `--bg`, `--surface`, `--ink`, `--accent` and `--radius`. Supply real media, destinations, actions and attributable evidence. The returned [shadcn command](https://ui.shadcn.com/docs/registry/github) installs from the registry on GitHub's default branch.

| Purpose | Names |
| --- | --- |
| Navigation and footer | `platform-mega-nav`, `fat-directory-footer` |
| Hero | `photo-prompt-hero`, `split-product-hero`, `avatar-inspector`, `editorial-contact-sheet` |
| Product | `micro-ui-steps`, `photo-overlay-feature`, `dark-gallery-band` |
| Buying decision | `prismatic-pricing-band`, `evidence-trust-strip`, `tiered-pricing-matrix`, `two-col-faq` |

### Audit and lint

The checker warns on region latency maps without visible proof, repeated uniform feature grids and misplaced spectrum gradients. A visible result under `data-product-proof` can identify a real task. In click-only mode it also checks for running loops, scroll timelines and autoplay. These heuristics cannot verify the truth of a claim or detect every script-driven animation.

`check_ui` measures viewport space outside text, controls and media (`whitespaceOccupancy`), `mediaAreaRatio`, `textAreaRatio`, `haslerColorfulness`, `quadtreeBalance` and `jpegCompressionComplexity`. These are descriptive metrics. They do not change the hygiene score. `referenceUrl` adds `referenceDeltas` (target minus reference).

`captureTiles: true` saves `desktop-hero.png`, `desktop-mid.png`, `desktop-footer.png` and `mobile-hero.png` in `.art-director/audit/`. `includeImages` defaults to false. Enabling it also requests local tiles. The response contains paths and a two-pass `visionNote`. The host decides how to inspect them.

`init --hooks --target claude` merges a local Edit|Write PostToolUse hook into `.claude/settings.json`. Preview with `--dry-run`. The standalone `--hook-lint` scanner reads the tool event from stdin, checks changed UI text for stock copy, placeholders, empty actions and styling habits, and exits 2 with stderr diagnostics on findings or 0 otherwise. Tests, fixtures and code samples are exempt. Use `art-director-ignore` on a line for an intentional exception.

### Verification

Run `npm run verify` offline after installing dependencies and Chromium. Local HTTP mocks cover provider contracts. Tests include MCP, CLI, registry files, hooks, palette conversion, reference metrics and tile dimensions. The commercial fixture must score 100/100 at 1440x900 and 390x844. Run live audits separately. The checker settles opacity entrances before measuring. It reports moderate contrast failures on short, noninteractive captions in logo rows as warnings, like footer metadata. Body copy still fails at the same contrast.

## CLI

```bash
# Lock dual-track creative direction before coding (commercial-product-led or technical-studio-editorial)
npx -y @levanbuachidze/art-director@latest --brief "AI video generator for creators" --json

# Audit desktop and mobile with clean and annotated screenshots
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --style commercial-product --clean-out ./preview.png --compact
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --viewport mobile --json --compact

# Get routed libraries, install commands, mediaBlueprint, and 9 TSX primitives
npx -y @levanbuachidze/art-director@latest --craft-kit "AI video creator platform" --style commercial-product --json

# Source media or plan an offline shoot
npx -y @levanbuachidze/art-director@latest --assets photo "coastal trail" --aspect-ratio wide --count 2 --download-dir public/images
npx -y @levanbuachidze/art-director@latest --assets ui_icon camera --icon-family tabler
npx -y @levanbuachidze/art-director@latest --assets art_brief "alpine lake" --palette-hex "#0F172A,#2563EB" --offline

# Adapt a reference and compare a local build with it
npx -y @levanbuachidze/art-director@latest --extract https://example.com --depth anatomy --brand-primary "#2563EB" --design-md --json
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --reference-url https://example.com --capture-tiles --json

# Preview project instructions and the optional Claude Code hook
npx -y @levanbuachidze/art-director@latest init --hooks --target claude --dry-run
```

`--check` exits `0` on technical hygiene pass (`0` errors and score `>= 80`) and `1` on failure.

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
