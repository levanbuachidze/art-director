# art-director

Deterministic design systems, live URL design-token extraction, anti-cliche Tailwind layout skeletons, and automated Playwright visual/DOM UI auditing for coding agents (Claude Code, Codex, Antigravity).

`art-director` stops LLM-generated interfaces from defaulting to centered purple-gradient SaaS templates, uneven card rows, low-contrast copy, and undersized tap targets.

![Before and after using art-director](./assets/before-after.png)

![art-director redline UI audit](./assets/audit-preview.png)

## What It Does

1. **Deterministic Design Systems (`pick_style`)** — Maps product, domain, tone, and color mode to one of 8 curated palettes, font pairings, spacing scales, motion curves, `:root` CSS variables, and Tailwind v4 `@theme` tokens. Same input always yields the same system.
2. **Live URL Style Extraction (`extract_style` / `--extract`)** — Inspects computed styles of any URL or HTML file in headless Chromium and extracts clustered palette roles (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), typography scale, border radii, surface treatment, `:root` CSS variables, `@theme` tokens, and a 5-rule style contract.
3. **Anti-Cliche Layout Blueprints (`get_layout`)** — Returns 12-column grid geometry, above-the-fold constraints, section wireframes, copy-ready Tailwind structural skeletons, and explicit anti-patterns for `landing`, `saas`, `docs`, `portfolio`, `ecommerce`, and `dashboard` pages.
4. **Playwright Visual & DOM Auditor (`check_ui` / `--check`)** — Audits rendered pages in headless Chromium with alpha-composited WCAG AA contrast, sticky/sr-only false-positive filtering, font-load verification, sibling card-height and section-rail alignment, above-the-fold hierarchy, optional `styleId` / token-drift compliance, concrete `suggestedFix` guidance, per-URL session diffs, and optional redline PNGs.

## Install

Install Chromium once for Playwright:

```bash
npx playwright install chromium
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

### Antigravity / Generic MCP JSON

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

Then point your MCP client at `node /path/to/art-director/dist/index.js`.

## CLI Mode

Audit any local dev server, production URL, or HTML file:

```bash
npx -y @levanbuachidze/art-director --check http://localhost:3000 --style obsidian-craft --out ./audit.png
npx -y @levanbuachidze/art-director --check ./dist/index.html --width 1440 --height 900 --json
```

Extract design tokens from any URL or local file:

```bash
npx -y @levanbuachidze/art-director --extract https://example.com --viewport desktop
npx -y @levanbuachidze/art-director --extract ./index.html --json
```

`--check` exits `0` on pass (`0` errors and score >= `80`), `1` on audit failure.

## MCP Tools

| Tool | Inputs | Output |
| :--- | :--- | :--- |
| `pick_style` | `product`, `domain?`, `tone?`, `mode?` (`light` \| `dark`) | Curated palette, typography, radii, spacing, motion, `:root` CSS variables, `@theme` block, implementation rules |
| `extract_style` | `url`, `viewport?` (`desktop` \| `mobile`) | Extracted hex palette roles, typography scale, radii/surface geometry, `:root` CSS variables, `@theme` block, 5-rule style contract |
| `get_layout` | `pageType`, `product?`, `density?` (`airy` \| `balanced` \| `compact`) | Grid spec, above-the-fold rule, ordered section blueprint, ASCII wireframe, copy-ready `tailwindSkeleton`, anti-patterns |
| `check_ui` | `url`, `width?`, `height?`, `styleId?`, `expectedTokens?`, `screenshotPath?`, `fullPage?` | Score (`0-100`), pass/fail, structured issues with `suggestedFix` and rects, session `diff` on re-runs, optional redline PNG |

## Design Philosophy

- **Deterministic over random**: Coding agents should not roll dice on aesthetics. Design tokens are selected via transparent scoring or extracted directly from a reference URL.
- **Structure before styling**: Layout blueprints ship copy-ready Tailwind skeletons that eliminate centered purple-gradient heroes and 3-column generic icon cards upfront.
- **Measured in a real browser**: Static review misses overflow, uneven card rows, micro-misaligned section rails, and composited contrast failures. `check_ui` measures live geometry in Chromium and diffs fixes across iterations.

## Development

```bash
npm run build
npm run verify
```

## License

MIT
