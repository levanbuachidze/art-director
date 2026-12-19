# art-director

Deterministic design systems, stack-aware live URL token extraction, anti-cliche layout skeletons, a bundled agent `SKILL.md`, and calibrated Playwright visual/DOM/a11y UI auditing for coding agents (Claude Code, Codex, Antigravity).

`art-director` prevents LLM-generated UIs from defaulting to both 2023 AI slop (purple gradients, 3 centered icon cards) and 2025/2026 AI slop (timid headlines, 4-stat strips, `01`–`04` feature lists, ALL-CAPS eyebrow spam, flat 1px boxes everywhere, and dead static mock charts).

![Before and after using art-director](./assets/before-after.png)

![art-director redline UI audit](./assets/audit-preview.png)

## What It Does

1. **Deterministic Design Systems (`pick_style`)** — Maps product, domain, tone, and polarity to 8 curated light and dark identities (`swiss-editorial`, `architectural-mono`, `obsidian-terminal`, `paper-atelier`, `hardware-manual`, `nocturne-luxury`, `clinical-precision`, `warm-terracotta`). Auto-detects `next`/`vite`/`astro`/`plain` + `tailwind-v4`/`tailwind-v3`/`css` from `projectDir` (or explicit `format`) and emits drop-in `tokenSnippet` output.
2. **Live URL Style Extraction (`extract_style` / `--extract`)** — Inspects computed styles of any URL or HTML file in headless Chromium using visual-area weighted sampling, extracting palette roles (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded typography via `document.fonts`, geometry, stack-aware tokens, and a 5-rule style contract.
3. **Anti-Cliche Layout Blueprints (`get_layout`)** — Returns varied-rhythm grid blueprints and copy-ready Tailwind skeletons pairing bold display scale, borderless editorial spreads, full-bleed tonal shifts, and real interactive product showcases.
4. **Calibrated Playwright Visual & Anti-Slop Auditor (`check_ui` / `--check`)** — Audits rendered pages across `desktop` (`1440x900`), `tablet` (`768x1024`), and `mobile` (`390x844`) with:
   - Deduplicated findings (`(xN)`) and per-category score caps with diminishing penalties
   - Viewport-aware tap targets (`>= 24px` desktop, `>= 40px` touch) and WCAG decorative `alt=""` compliance
   - Alpha-composited contrast, sticky/fixed-aware overlap, keyboard `Tab` focus-ring checks, heading outline order, and unlabeled icon controls
   - Anti-slop v2 aesthetic checks: display scale ratio (`h1 >= 3x body`), eyebrow spam, boxitis / nested bordered boxes, `01-04` indexed rows, 4-column hero stat strips, and wide prose measure (`> 760px`)
   - Optional `styleId` token-drift compliance, per-URL session diffs, clean (`--clean` / `--clean-out`) vs. annotated redline screenshots, and a mandatory `visualCritiqueChecklist`
5. **Agent Skill + `init` CLI (`SKILL.md` / `art-director init`)** — Ships an art-direction `SKILL.md` (including a mandatory clean-screenshot visual critique gate) and a non-destructive `init` command for Claude Code, Codex, and Antigravity.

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

Audit any local dev server, production URL, or HTML file:

```bash
npx -y @levanbuachidze/art-director --check http://localhost:3000 --style swiss-editorial --out ./audit.png --clean-out ./preview.png
npx -y @levanbuachidze/art-director --check https://linear.app --compact
npx -y @levanbuachidze/art-director --check ./dist/index.html --viewport mobile --json --compact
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
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | Curated palette, typography, radii, motion, `detectedStack`, drop-in `tokenSnippet`, `:root` CSS vars, `@theme`, anti-patterns |
| `extract_style` | `url`, `viewport?` (`desktop` \| `mobile`), `projectDir?`, `format?` | Area-weighted hex palette roles, loaded fonts & scale, geometry, `detectedStack`, `tokenSnippet`, 5-rule style contract |
| `get_layout` | `pageType`, `product?`, `density?` (`airy` \| `balanced` \| `compact`) | Grid spec, above-the-fold rule, section blueprint, wireframe, copy-ready `tailwindSkeleton`, anti-patterns |
| `check_ui` | `url`, `viewport?` (`desktop` \| `tablet` \| `mobile`), `width?`, `height?`, `styleId?`, `expectedTokens?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?` | Calibrated score (`0-100`), deduplicated issues (`count`, `suggestedFix`), session `diff`, `visualCritiqueChecklist`, clean or redline PNG |

## Design Philosophy

- **Deterministic direction, zero template drift**: Choose or extract concrete visual tokens in the exact format of the target stack instead of rolling dice on generic defaults.
- **Anti-slop v2 by construction**: Reject timid display scales, 4-stat strips, `01-04` lists, eyebrow spam, and flat bordered box-soup before a single component is written.
- **Linting is the floor, visual critique is the bar**: Automated checks catch layout, contrast, focus, and cliche regressions in Chromium; the mandatory clean-screenshot critique pass drives real art-direction polish.

## Development

```bash
npm run build
npm run verify
```

## License

MIT
