# art-director

Deterministic design systems, anti-cliche layout blueprints, and automated Playwright visual/DOM UI auditing for coding agents (Claude Code, Codex, Antigravity).

`art-director` stops LLM-generated interfaces from defaulting to centered purple-gradient SaaS templates, broken layouts, low-contrast text, and undersized tap targets.

![art-director redline audit preview](assets/audit-preview.png)

## What It Does

1. **Deterministic Design Systems (`pick_style`)** — Maps product, domain, tone, and color mode to one of 8 curated palettes, font pairings, spacing scales, motion curves, CSS custom properties, and Tailwind v4 `@theme` tokens. Same input always yields the same system.
2. **Anti-Cliche Layout Blueprints (`get_layout`)** — Returns grid geometry, above-the-fold constraints, section-by-section wireframes, and explicit anti-patterns for `landing`, `saas`, `docs`, `portfolio`, `ecommerce`, and `dashboard` pages.
3. **Playwright Visual & DOM Auditor (`check_ui` / `--check`)** — Renders any URL or local HTML file in headless Chromium and flags horizontal overflow, element collisions, WCAG AA contrast failures, undersized tap targets, broken images, and AI-slop gradients or copy. Optionally outputs a redline-annotated PNG screenshot.

## Install

```bash
npm install -g art-director
npx playwright install chromium
```

Or run from source:

```bash
git clone https://github.com/levanbuachidze/art-director.git
cd art-director
npm install
npx playwright install chromium
npm run build
```

### Claude Code

```bash
claude mcp add art-director -- npx -y art-director
```

### Codex (`~/.codex/config.toml`)

```toml
[mcp_servers.art-director]
command = "npx"
args = ["-y", "art-director"]
```

### Antigravity / Generic MCP JSON

```json
{
  "mcpServers": {
    "art-director": {
      "command": "npx",
      "args": ["-y", "art-director"]
    }
  }
}
```

## CLI Mode

Audit any local dev server, production URL, or HTML file directly from the terminal:

```bash
art-director --check http://localhost:3000 --out ./audit.png
art-director --check ./dist/index.html --width 1440 --height 900 --json
```

Exits `0` on pass (`0` errors and score >= `80`), `1` on audit failure.

## MCP Tools

| Tool | Inputs | Output |
| :--- | :--- | :--- |
| `pick_style` | `product`, `domain?`, `tone?`, `mode?` (`light` \| `dark`) | Curated palette, typography, radii, spacing, motion, `:root` CSS variables, `@theme` block, implementation rules |
| `get_layout` | `pageType`, `product?`, `density?` (`airy` \| `balanced` \| `compact`) | 12-column grid spec, above-the-fold rule, ordered section blueprint, ASCII wireframe, anti-patterns |
| `check_ui` | `url`, `width?`, `height?`, `screenshotPath?`, `fullPage?` | Score (`0-100`), pass/fail, structured issues with CSS selectors and bounding rects, optional redline PNG |

## Design Philosophy

- **Deterministic over random**: Coding agents should not roll dice on aesthetics. Design tokens are selected via transparent scoring with a stable tie-breaker.
- **Structure before styling**: Layout blueprints ban the centered purple-gradient hero and 3-column generic icon cards before a single line of CSS is written.
- **Measured in a real browser**: Static code review misses overflow, overlapping absolute badges, and composited contrast failures. `check_ui` inspects live computed styles and bounding boxes in Chromium.

## Development

```bash
npm run build
npm run verify
```

## License

MIT
