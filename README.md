# art-director

Ruthless creative direction, domain-authentic compositional archetypes, live URL token extraction, and calibrated Playwright technical-hygiene auditing for coding agents (Claude Code, Codex, Antigravity).

`art-director` stops LLM-generated websites from shipping as safe 50/50 Tailwind wireframes or checklist cargo-cult pages—eliminating 2023 AI slop (purple gradients, 3 centered icon cards), 2025/2026 AI slop (washed-out gray boxes, 4-stat strips, `01`–`04` lists, eyebrow spam, zero-hover buttons), and blind-test craft failures (off-domain Google Reviews on hardware/dev tools, floating `+` hotspots on empty walls, duplicate hero photography reused in lower sections, LLM brochure slogans, heading orphans, missing mobile nav triggers, and buried mobile hero media).

![Before and after using art-director](./assets/before-after.png)

![art-director redline UI audit](./assets/audit-preview.png)

## What It Does

1. **Material-Driven Design Systems (`pick_style`)** — Maps product, domain, tone, and polarity to 10 curated light and dark identities (`anodized-hardware`, `hardware-manual`, `organic-studio`, `swiss-editorial`, `architectural-mono`, `obsidian-terminal`, `paper-atelier`, `nocturne-luxury`, `clinical-precision`, `warm-terracotta`). Ships paired `contrastBand` tokens, `tactileButton` recipes, stack-aware `tokenSnippet` output (`tailwind-v4`, `tailwind-v3`, `css`), and a domain-tailored `doNotInclude` ban list.
2. **Flagship Compositional Archetypes & Context Gates (`get_layout`)** — Replaces safe 50/50 split-hero defaults with domain-matched archetypes (`hardware-cinema`, `editorial-poster`, `studio-split-asymmetric`, `saas-product-showcase`, `developer-docs-hub`, `portfolio-monograph`, `ecommerce-atelier`, `dashboard-operational`). Enforces strict `contextGates` (Google Reviews only for local service/hospitality, hotspots optional and never on empty backgrounds, zero duplicate section photography) and visual-first `390px` mobile skeletons.
3. **Live URL Style Extraction (`extract_style` / `--extract`)** — Inspects computed styles of any URL or HTML file in headless Chromium using visual-area weighted sampling, extracting palette roles (`bg`, `surface`, `ink`, `muted`, `border`, `accent`), loaded typography via `document.fonts`, geometry, stack-aware tokens, and a 5-rule style contract.
4. **Honest Technical Hygiene & Anti-Slop v3 Auditor (`check_ui` / `--check`)** — Audits rendered pages across `desktop` (`1440x900`), `tablet` (`768x1024`), and `mobile` (`390x844`), explicitly framing lint passes as **`Technical Hygiene: X/100 (HYGIENE PASS — NOT art-direction approval)`** alongside a page-specific 5-point Red-Team Art-Direction Gate:
   - **Duplicate image detection (`media-reuse`)**: flags repeating the exact same large photograph across 2+ distinct sections
   - **LLM copy-slop detector (`copy-slop`)**: catches antithetical slogans (`"Two instruments. One reference plane."`), brochure clichés (`"shaped by"`, `"quiet light"`, `"tailored to"`, `"seamlessly"`), and 3-segment dot/pipe-chained mono eyebrows (`"Copenhagen · M1 & D1 · Batch 04"`)
   - **Photo overlay & hotspot discipline (`overlay-clutter`)**: flags `>= 2` unlabeled `+` circles, oversized overlays (`> 6%`), instructional meta-pills (`Tap any + marker...`), and `>= 3` stacked text/badge blocks over a photo
   - **Typography balance (`typography`)**: flags timid desktop display scale, overly wide prose (`> 760px`), and multi-line desktop `h1`/`h2` single-word orphans (`<= 6` chars) missing `text-wrap: balance`
   - **Mobile framing & nav access (`mobile-craft`)**: flags clipped text on `390x844`, missing mobile nav/drawer triggers, buried mobile hero media pushed below `y = 560px`, and harsh opaque light sticky headers clashing over dark bands
   - **Visual richness, motion physics, brand craft & smart `styleId` tolerance**: verifies real visual centerpieces, live Playwright `:hover` transitions, `prefers-reduced-motion`, authentic third-party brand marks, unboxed header wordmarks, and font-class tolerance (`Instrument Serif` accepted on serif presets)
   - **Deduplicated scoring & clean vs. redline PNGs**: `(xN)` deduplication, per-category score caps, per-URL session `diff`, and separate `--clean-out` (zero HUD) vs. `--out` (redline overlay)
5. **Creative Director `SKILL.md` + `init` CLI (`art-director init`)** — Ships an anti-cargo-cult `SKILL.md` enforcing Domain Authenticity, killing 50/50 Tailwind wireframes, grounded human copy, and a mandatory 5-question Red-Team Rejection Pass.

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
npx -y @levanbuachidze/art-director --check http://localhost:3000 --style anodized-hardware --out ./audit.png --clean-out ./preview.png
npx -y @levanbuachidze/art-director --check https://linear.app --compact
npx -y @levanbuachidze/art-director --check ./dist/index.html --viewport mobile --json --compact
```

Extract stack-aware design tokens from any URL or local file:

```bash
npx -y @levanbuachidze/art-director --extract https://example.com --format auto --dir .
npx -y @levanbuachidze/art-director --extract ./index.html --format tailwind-v3 --json --compact
```

`--check` exits `0` on technical hygiene pass (`0` errors and score >= `80`), `1` on hygiene failure.

## MCP Tools

| Tool | Inputs | Output |
| :--- | :--- | :--- |
| `pick_style` | `product`, `domain?`, `tone?`, `mode?`, `projectDir?`, `format?` | Curated palette, `contrastBand`, `tactileButton` recipe, typography, motion, `detectedStack`, drop-in `tokenSnippet`, domain-tailored `doNotInclude` bans |
| `extract_style` | `url`, `viewport?` (`desktop` \| `mobile`), `projectDir?`, `format?` | Area-weighted hex palette roles, loaded fonts & scale, geometry, `detectedStack`, `tokenSnippet`, 5-rule style contract |
| `get_layout` | `pageType`, `product?`, `density?` (`airy` \| `balanced` \| `compact`) | Compositional archetype (`hardware-cinema`, `editorial-poster`, `studio-split-asymmetric`, etc.), `contextGates`, `doNotInclude`, `interactiveCenterpiece`, wireframe, copy-ready `tailwindSkeleton` |
| `check_ui` | `url`, `viewport?` (`desktop` \| `tablet` \| `mobile`), `width?`, `height?`, `styleId?`, `expectedTokens?`, `screenshotPath?`, `cleanScreenshotPath?`, `annotate?`, `fullPage?` | `hygieneLabel`, numeric `score` (`0-100`), deduplicated issues (`count`, `suggestedFix`), `media-reuse`/`copy-slop`/overlay/orphan/mobile/motion checks, session `diff`, 5-point Red-Team `visualCritiqueChecklist`, clean or redline PNG |

## Development

```bash
npm run build
npm run verify
```

## License

MIT
