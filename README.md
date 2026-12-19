# art-director

Deterministic design systems, stack-aware token extraction, anti-cliche Tailwind layout skeletons, a bundled agent `SKILL.md`, and Playwright visual/DOM/a11y UI auditing for coding agents (Claude Code, Codex, Antigravity).

`art-director` stops LLM-generated interfaces from defaulting to centered purple-gradient SaaS templates, uneven card rows, missing focus rings, low-contrast copy, and undersized tap targets.

![Before and after using art-director](./assets/before-after.png)

![art-director redline UI audit](./assets/audit-preview.png)

## What It Does

1. **Deterministic Design Systems (`pick_style`)** — Maps product, domain, tone, and color mode to one of 8 curated palettes, font pairings, spacing scales, and motion curves. Auto-detects `next`/`vite`/`astro`/`plain` + `tailwind-v4`/`tailwind-v3`/`css` from `projectDir` (or explicit `format`) and returns drop-in `tokenSnippet` output.
2. **Live URL Style Extraction (`extract_style` / `--extract`)** — Inspects computed styles of any URL or HTML file in headless Chromium using visual-area weighted sampling, extracting clustered palette roles (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded typography via `document.fonts`, geometry, stack-aware tokens, and a 5-rule style contract.
3. **Anti-Cliche Layout Blueprints (`get_layout`)** — Returns 12-column grid geometry, above-the-fold constraints, section wireframes, copy-ready Tailwind structural skeletons, and explicit anti-patterns for `landing`, `saas`, `docs`, `portfolio`, `ecommerce`, and `dashboard` pages.
4. **Playwright Visual & A11y Auditor (`check_ui` / `--check`)** — Audits rendered pages across `desktop` (`1440x900`), `tablet` (`768x1024`), and `mobile` (`390x844`) for overflow, element overlap (sticky/fixed layer aware), alpha-composited WCAG AA contrast, tap targets, keyboard focus visibility, heading hierarchy jumps, unlabeled icon controls, sibling card height alignment, section-rail jitter, above-the-fold hierarchy, optional `styleId` token-drift compliance, concrete `suggestedFix` guidance, per-URL session diffs, and optional redline PNGs.
5. **Agent Skill + `init` CLI (`SKILL.md` / `art-director init`)** — Ships an opinionated `SKILL.md` and a non-destructive `init` command that installs workflow instructions for Claude Code, Codex, and Antigravity without overwriting existing rules.

## Install

Install Chromium once for Playwright:

```bash
npx playwright install chromium
```

### Project Skill Setup (`init`)

Install `SKILL.md` and non-destructive workflow pointers into any repository:

```bash
npx -y @levanbuachidze/art-director init --target all
npx -y @levanbuachidze/art-director init --target claude --dry-run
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

Audit any local dev server, production URL, or HTML file (supports `--json` and `--compact` for low-token agent loops):

```bash
npx -y @levanbuachidze/art-director --check http://localhost:3000 --style obsidian-craft --out ./audit.png
npx -y @levanbuachidze/art-director --check ./dist/index.html --viewport tablet --json --compact
```

Extract stack-aware design tokens from any URL or local file:

```bash
npx -y @levanbuachidze/art-director --extract https://example.com --format auto --dir .
npx -y @levanbuachidze/art-director --extract ./index.html --format tailwind-v3 --json --compact
```

`--check` exits `0` on pass (`0` errors and score >= `80`), `1` on audit failure.

## MCP Tools

| Tool | Inputs | Output |
| :--- | :--- | :--- |
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | Curated palette, typography, radii, motion, `detectedStack`, drop-in `tokenSnippet`, `:root` CSS vars, `@theme`, implementation rules |
| `extract_style` | `url`, `viewport?` (`desktop` \| `mobile`), `projectDir?`, `format?` | Area-weighted hex palette roles, loaded fonts & scale, geometry, `detectedStack`, `tokenSnippet`, 5-rule style contract |
| `get_layout` | `pageType`, `product?`, `density?` (`airy` \| `balanced` \| `compact`) | Grid spec, above-the-fold rule, section blueprint, wireframe, copy-ready `tailwindSkeleton`, anti-patterns |
| `check_ui` | `url`, `viewport?` (`desktop` \| `tablet` \| `mobile`), `width?`, `height?`, `styleId?`, `expectedTokens?`, `screenshotPath?`, `fullPage?` | Score (`0-100`), pass/fail, structured issues with `suggestedFix`, session `diff` on re-runs, optional redline PNG |

## Design Philosophy

- **Deterministic over random**: Design tokens are selected via transparent scoring or extracted directly from a reference URL, emitted in the exact format of the target project's stack.
- **Structure before styling**: Layout blueprints ship copy-ready Tailwind skeletons that eliminate centered purple-gradient heroes and 3-column generic icon cards upfront.
- **Closed browser verification loop**: Static review misses overflow, uneven card rows, suppressed focus rings, and composited contrast failures. `check_ui` measures live Chromium rendering and diffs fixes across iterations.

## Development

```bash
npm run build
npm run verify
```

## License

MIT
