# art-director

Interactive experience & craft director for coding agents (Claude Code, Codex, Antigravity): deterministic design systems with polarity contrast bands and tactile button recipes, interactive 3D/canvas/hotspot layout blueprints, live URL token extraction, a studio `SKILL.md`, and calibrated Playwright visual/motion/a11y UI auditing.

`art-director` stops LLM-generated websites from shipping as dead static templates—eliminating both 2023 AI slop (purple gradients, 3 centered icon cards) and 2025/2026 AI slop (flat 1px boxes, 4-stat strips, `01`–`04` lists, eyebrow spam, zero-hover rectangle buttons, and static mock charts).

![Before and after using art-director](./assets/before-after.png)

![art-director redline UI audit](./assets/audit-preview.png)

## What It Does

1. **Tactile Design Systems (`pick_style`)** — Maps product, domain, tone, and polarity to 9 curated light and dark identities (including `organic-studio`, `swiss-editorial`, `architectural-mono`, `obsidian-terminal`, `paper-atelier`, `hardware-manual`, `nocturne-luxury`, `clinical-precision`, and `warm-terracotta`). Every style ships a paired `contrastBand` (`--contrast-bg` / `--contrast-ink`), `tactileButton` recipes (icon pairing, specular highlight, hover lift, `0.97` press scale), and stack-aware `tokenSnippet` output (`tailwind-v4`, `tailwind-v3`, `css`, auto-detected from `projectDir`).
2. **Interactive Experience Blueprints (`get_layout`)** — Pairs anti-cliche Tailwind layout skeletons with concrete `interactiveCenterpiece` and `experiencePatterns` specs: drag-to-rotate 3D/canvas dioramas with live mode toggles, peeking media carousels with pinned `+` hotspots, choreographed intro reveals with `Replay intro` + `prefers-reduced-motion`, and interactive multi-step configurator modals.
3. **Live URL Style Extraction (`extract_style` / `--extract`)** — Inspects computed styles of any URL or HTML file in headless Chromium using visual-area weighted sampling, extracting palette roles (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded typography via `document.fonts`, geometry, stack-aware tokens, and a 5-rule style contract.
4. **Calibrated Visual, Motion & A11y Auditor (`check_ui` / `--check`)** — Audits rendered pages across `desktop` (`1440x900`), `tablet` (`768x1024`), and `mobile` (`390x844`) with:
   - Deduplicated findings (`(xN)`) and per-category score caps with diminishing penalties
   - **Visual richness (`media-richness`)**: flags text-and-box-only landing pages lacking a real photography, `<canvas>`/WebGL 3D, `<video>`, or multi-primitive `<svg>` centerpiece
   - **Tactile motion physics (`motion-craft`)**: runs a real Playwright `:hover` test on the primary CTA, verifies CSS transitions, interactive state controls, and `@media (prefers-reduced-motion: reduce)` fallbacks
   - **Section polarity rhythm (`visual-rhythm`)**: flags tall (`> 1600px`) landing pages stuck on one flat background color
   - **Anti-slop v2 + a11y**: display scale (`h1 >= 3x body`), eyebrow spam, boxitis/nested boxes, `01-04` lists, 4-stat strips, wide prose measure (`> 760px`), alpha-composited contrast, sticky-aware overlap, keyboard `Tab` focus rings, viewport-aware tap targets, WCAG decorative `alt=""` compliance, `styleId` token-drift auditing, session diffs, clean (`--clean` / `--clean-out`) vs. redline PNGs, and a tailored `visualCritiqueChecklist`
5. **Studio Skill + `init` CLI (`SKILL.md` / `art-director init`)** — Ships a "No Dead Static Pages" `SKILL.md` with a mandatory clean-screenshot + live interaction walkthrough gate, plus a non-destructive `init` command for Claude Code, Codex, and Antigravity.

## Install

Install Chromium once for Playwright:

```bash
npx playwright install chromium
```

### Project Skill Setup (`init`)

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
npx -y @levanbuachidze/art-director --check http://localhost:3000 --style organic-studio --out ./audit.png --clean-out ./preview.png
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
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | Curated palette, `contrastBand`, `tactileButton` recipe, typography, motion, `detectedStack`, drop-in `tokenSnippet`, anti-patterns |
| `extract_style` | `url`, `viewport?` (`desktop` \| `mobile`), `projectDir?`, `format?` | Area-weighted hex palette roles, loaded fonts & scale, geometry, `detectedStack`, `tokenSnippet`, 5-rule style contract |
| `get_layout` | `pageType`, `product?`, `density?` (`airy` \| `balanced` \| `compact`) | Grid spec, `interactiveCenterpiece`, `experiencePatterns`, wireframe, copy-ready `tailwindSkeleton`, anti-patterns |
| `check_ui` | `url`, `viewport?` (`desktop` \| `tablet` \| `mobile`), `width?`, `height?`, `styleId?`, `expectedTokens?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?` | Calibrated score (`0-100`), deduplicated issues (`count`, `suggestedFix`), motion/richness/rhythm checks, session `diff`, `visualCritiqueChecklist`, clean or redline PNG |

## Development

```bash
npm run build
npm run verify
```

## License

MIT
