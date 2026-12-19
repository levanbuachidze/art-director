---
name: art-director
description: Deterministic design systems, live URL token extraction, anti-cliche layout skeletons, and Playwright visual/a11y UI auditing for web interfaces. Use before building or redesigning any web page, landing page, dashboard, or marketing site.
---

# art-director Workflow

Follow this 4-step art-direction loop whenever building or redesigning a web UI. A `100/100` lint score is a floor, not proof of great design.

## Step 1: Pick Direction Deliberately (Avoid Dark-Box Defaults)
- **Greenfield UI**: Call `pick_style` with `product`, `domain`, `tone`, optional `mode` (`light` | `dark`), and `projectDir` / `format`. Prefer light editorial or architectural palettes unless dark mode genuinely serves the product.
- **Reference site**: Call `extract_style` with `url`, `viewport`, and `projectDir` / `format`.
- Call `get_layout` for `pageType` (`landing`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) and adopt `tailwindSkeleton` + `avoid` rules.

## Step 2: Build with Bold Scale, Varied Rhythm, and Real Proof
- **Commanding display scale**: On desktop landing/marketing pages, make `h1` >= `3.0x` body size (`>= 56px–96px`), never timid `36px–44px` headlines.
- **Purge 2023 AND 2025/2026 AI slop**:
  - Ban purple gradients, glowing orbs, and centered 3-column icon cards.
  - Ban 4-column single-metric stat strips below the hero, `01`–`04` numbered capability lists, repeated small ALL-CAPS eyebrow labels above every heading, flat 1px boxes around every section, nested bordered boxes, and dead static CSS charts.
- **Vary section rhythm**: Alternate open borderless typography, full-bleed tonal shifts, asymmetric editorial spreads, and at least one real interactive/state-changing showcase.
- **Accessibility & measure**: Keep body prose `<= 65ch` (`<= 760px`), visible `:focus-visible` outlines, sequential headings (`h1 -> h2 -> h3`), explicit `alt` on images (`alt=""` for decorative), and `aria-label` on icon-only controls.

## Step 3: Run `check_ui` Until Technical & Aesthetic Checks Pass
- Run `check_ui` with `styleId` across `desktop` (`1440x900`) and `mobile` (`390x844`) as needed.
- Capture a **clean** screenshot (`annotate: false` or `cleanScreenshotPath`) for visual review—never present an audit-HUD overlay as a final design preview.
- Fix reported issues using `suggestedFix` and re-run until `score >= 95`, `summary.errors === 0`, and `diff.newRegressions.length === 0`.

## Step 4: Mandatory Visual Critique & Polish Pass (Do Not Skip)
Passing `check_ui` is NOT the finish line. Inspect your clean rendered screenshot with brutal honesty and answer the `visualCritiqueChecklist`:
1. **Identify 3 specific things that still feel AI-generated or timid** (e.g., monotonous spacing, weak typographic tension, leftover boxed containers, static placeholder visuals, generic copy).
2. **Execute one deliberate art-direction polish pass** fixing all 3 weaknesses.
3. **Re-run `check_ui`** to confirm zero regressions (`diff.newRegressions.length === 0`, `score >= 95`).

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --extract <url> --json --compact
npx -y @levanbuachidze/art-director --check <url> --style swiss-editorial --json --compact
```
