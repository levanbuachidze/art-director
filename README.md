# art-director

Interactive experience & craft director for coding agents (Claude Code, Codex, Antigravity): deterministic design systems with polarity contrast bands and tactile button recipes, honest 3D/visual centerpiece blueprints, authentic brand-mark & hotspot discipline, dedicated `390px` mobile art direction, live URL token extraction, a studio `SKILL.md`, and calibrated Playwright visual/motion/a11y UI auditing.

`art-director` stops LLM-generated websites from shipping as dead static templates or toy procedural demos—eliminating 2023 AI slop (purple gradients, 3 centered icon cards), 2025/2026 AI slop (flat 1px boxes, 4-stat strips, `01`–`04` lists, eyebrow spam, zero-hover buttons), and real-world craft mistakes (unlabeled `+` pin clutter over photos, boxed app-icon logos, monochrome fake review stars, raw Three.js box/sphere trees, clipped mobile text, and harsh solid headers over dark bands).

![Before and after using art-director](./assets/before-after.png)

![art-director redline UI audit](./assets/audit-preview.png)

## What It Does

1. **Tactile Design Systems (`pick_style`)** — Maps product, domain, tone, and polarity to 9 curated light and dark identities (`organic-studio`, `swiss-editorial`, `architectural-mono`, `obsidian-terminal`, `paper-atelier`, `hardware-manual`, `nocturne-luxury`, `clinical-precision`, `warm-terracotta`). Ships paired `contrastBand` tokens, `tactileButton` recipes (icon pairing, specular highlight, hover lift, `0.97` press scale), and stack-aware `tokenSnippet` output (`tailwind-v4`, `tailwind-v3`, `css`, auto-detected from `projectDir`).
2. **Interactive Experience & Mobile Blueprints (`get_layout`)** — Pairs anti-cliche Tailwind skeletons with honest `interactiveCenterpiece` rules (real `.glb`/Spline models, bespoke photography with at most 1 labeled hotspot pill, or WebGL shaders / crisp bespoke vector telemetry—never toy box/sphere 3D or fake 3-cube 2D canvases), `experiencePatterns`, and `390px` mobile art-direction rules.
3. **Live URL Style Extraction (`extract_style` / `--extract`)** — Inspects computed styles of any URL or HTML file in headless Chromium using visual-area weighted sampling, extracting palette roles (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded typography via `document.fonts`, geometry, stack-aware tokens, and a 5-rule style contract.
4. **Calibrated Visual, Motion & Craft Auditor (`check_ui` / `--check`)** — Audits rendered pages across `desktop` (`1440x900`), `tablet` (`768x1024`), and `mobile` (`390x844`) with:
   - Deduplicated findings (`(xN)`) and per-category score caps with diminishing penalties
   - **Photo overlay & hotspot discipline (`overlay-clutter`)**: flags `>= 2` unlabeled `+` circles over photos, oversized overlays (`> 6%` of media area), and instructional meta-pills (`Tap any + marker...`)
   - **Brand trust & logo craft (`brand-craft`)**: flags unbranded or off-brand monochrome `Google` / `Trustpilot` review blocks and generic rounded-square boxed header icon logos
   - **Mobile framing & adaptive headers (`mobile-craft`)**: catches vertically clipped mobile text (`scrollHeight > clientHeight`) and harsh opaque light sticky headers clashing over dark contrast bands
   - **Visual richness, motion physics & polarity (`media-richness`, `motion-craft`, `visual-rhythm`)**: verifies real visual centerpieces, runs a live Playwright `:hover` test on the primary CTA, checks `prefers-reduced-motion` awareness, and flags flat single-color tall pages
   - **Smart font-class tolerance (`style-drift`)**: accepts loaded expressive webfonts matching the style's typographic category (e.g., `Instrument Serif` on a serif style) while flagging system fallbacks (`Arial`, `Georgia`, `Times New Roman`) and category mismatches
   - **Clean vs. Redline PNGs & Critique Gate**: supports clean unannotated previews (`--clean` / `--clean-out`), redline overlays (`--out`), per-URL session `diff`, and a tailored `visualCritiqueChecklist`
5. **Studio Skill + `init` CLI (`SKILL.md` / `art-director init`)** — Ships a studio-grade `SKILL.md` and non-destructive `init` command for Claude Code, Codex, and Antigravity.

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
npx -y @levanbuachidze/art-director --check http://localhost:3000 --style architectural-mono --out ./audit.png --clean-out ./preview.png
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
| `get_layout` | `pageType`, `product?`, `density?` (`airy` \| `balanced` \| `compact`) | Grid spec, honest `interactiveCenterpiece`, `experiencePatterns`, wireframe, copy-ready `tailwindSkeleton`, anti-patterns |
| `check_ui` | `url`, `viewport?` (`desktop` \| `tablet` \| `mobile`), `width?`, `height?`, `styleId?`, `expectedTokens?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?` | Calibrated score (`0-100`), deduplicated issues (`count`, `suggestedFix`), overlay/brand/mobile/motion/richness checks, session `diff`, `visualCritiqueChecklist`, clean or redline PNG |

## Development

```bash
npm run build
npm run verify
```

## License

MIT
