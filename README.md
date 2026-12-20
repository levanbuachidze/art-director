# art-director

[![npm](https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214&label=npm)](https://www.npmjs.com/package/@levanbuachidze/art-director)
[![CI](https://img.shields.io/github/actions/workflow/status/levanbuachidze/art-director/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/levanbuachidze/art-director/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-111214?style=flat-square)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20-111214?style=flat-square)](./package.json)

**v2.1.0** adds Commercial Product-Led Web alongside Technical / Studio Editorial. This MCP server and CLI helps coding agents choose a visual direction, build with matching tokens and React components, then audit the result in Chromium.

![A white Reelcraft video studio with a photo action bar alongside Spool's warm charcoal configuration diff](./assets/showcase.png)

## Choose a track

Start with `get_creative_brief`. The same product prompt can lead to different designs when you specify the buyer or interface.

| Example prompt | Direction | Preset and layout |
| --- | --- | --- |
| AI video generator for creators | Photo hero, working prompt, three miniature previews, one dark gallery | `commercial-product` + `commercial-action-hero` |
| Consumer photo editor | Full-bleed photograph, frosted controls, vertical tabs and reviews | `consumer-editorial` + `consumer-showcase-split` |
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

The six tools use JSON-RPC over stdio. The package includes 15 presets, 14 layouts and 9 TSX primitives.

| Tool | What you get |
| --- | --- |
| `get_creative_brief` | Track, visual medium, voice, narrative sequence, exclusions and recommended style and layout IDs |
| `pick_style` | Palette, typography, CTA treatment and CSS or Tailwind tokens for the detected stack |
| `get_layout` | Section order, wireframe, media guidance and a Tailwind skeleton. Pass a layout ID as `pageType` to select it directly. |
| `get_craft_kit` | Three or four suggested libraries, install commands and copyable components including `PlatformDropdownNav`, `PhotoActionHero`, `MicroUICard` and `DarkGalleryBand` |
| `extract_style` | Palette, fonts, geometry and an `anatomy` object inferred from a URL or local HTML file |
| `check_ui` | Desktop or mobile audit, issue selectors, fixes, clean or annotated screenshots and an in-session comparison |

The new components use React, Tailwind and Lucide in the consuming app. Connect the nav's `onCtaClick` and hero's `onSubmit` to real actions. Use one `data-contrast-band="dark"` showcase between light sections. Keep the lime accent for small step labels. Attribute reviews to real sources.

### Example reference anatomy

```json
{
  "anatomy": {
    "hasPhotographicHero": true,
    "hasDarkContrastBand": true,
    "hasDropdownNav": true,
    "ctaColorStrategy": "brand-vivid",
    "surfaceElevation": "soft-shadow",
    "styleId": "commercial-product",
    "layoutId": "commercial-action-hero"
  }
}
```

### Verification

Run `npm run verify` offline after installing the dependencies and Chromium. The suite checks both tracks, extraction, CLI and MCP, and requires 100/100 with zero errors or warnings on the commercial fixture at 1440x900 and 390x844. It also tests click interception by bottom bars at the initial viewport and page end.

The live Linear check is separate from CI. During v2.1.0 calibration, both versions scored 82/100 with the same four warnings and zero errors. Scores measure technical hygiene. Inspect the screenshots for visual quality and verify the content and interactions before shipping.

## CLI

```bash
# Lock dual-track creative direction before coding (commercial-product-led or technical-studio-editorial)
npx -y @levanbuachidze/art-director@latest --brief "AI video generator for creators" --json

# Audit desktop and mobile with clean and annotated screenshots
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --style commercial-product --clean-out ./preview.png --compact
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --viewport mobile --json --compact

# Get routed libraries, install commands, mediaBlueprint, and 9 TSX primitives
npx -y @levanbuachidze/art-director@latest --craft-kit "AI video creator platform" --style commercial-product --json

# Extract tokens plus anatomy signals from any URL or local HTML file
npx -y @levanbuachidze/art-director@latest --extract https://example.com --format auto --dir .

# Install SKILL.md workflow instructions into a repository
npx -y @levanbuachidze/art-director@latest --init --target all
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
