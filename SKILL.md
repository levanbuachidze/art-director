---
name: art-director
description: Interactive experience & craft director for web interfaces—deterministic design systems with polarity contrast bands, tactile button recipes, 3D/canvas/hotspot blueprints, and Playwright visual/motion/a11y auditing.
---

# art-director Studio Workflow ("No Dead Static Pages")

Follow this 4-step studio loop whenever building or redesigning a web interface. Dead static HTML pages with flat colored buttons and zero real visual centerpieces do not pass.

## Step 1: Lock Direction, Polarity Contrast & Interactive Centerpiece
- Call `pick_style` (greenfield) or `extract_style` (matching a reference URL) with `projectDir` / `format`.
  - Use BOTH the primary canvas tokens (`--bg`, `--surface`, `--ink`, `--accent`) AND the style's `contrastBand` (`--contrast-bg`, `--contrast-ink`) so the page has a genuine dark/light polarity climax.
  - Adopt `tactileButton` recipes: layered outer/inner ring or subtle top specular highlight, crisp 16px–18px inline SVG/Lucide icon pairing, smooth `cubic-bezier` hover lift, and `active:scale-[0.97]` physical press feedback.
- Call `get_layout` for `pageType` (`landing`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`).
  - Commit to the returned `interactiveCenterpiece` and `experiencePatterns` (rotatable Three.js / Canvas 3D diorama with live mode toggles, peeking media carousel with pinned `+` hotspots, choreographed intro reveal with `Replay intro`, or an interactive multi-step configurator modal).

## Step 2: Build with Physical Craft & Zero AI Slop
- **Commanding display scale**: Desktop `h1` >= `3.0x` body size (`56px–96px`), tight tracking (`-0.03em`), open breathing room.
- **Real visual centerpiece**: Every landing/product page must ship at least one substantial visual centerpiece—real photography, generated imagery, procedural Three.js / Canvas 3D stage (`>= 240x160`), video, or bespoke multi-primitive SVG. Never fake visuals with dead CSS boxes or static bar charts.
- **Real interactivity & motion**:
  - Wire actual state-changing controls (3D mode toggle pills, hotspot callouts, interactive tabs, or `<dialog>` configurator modals).
  - Include `@media (prefers-reduced-motion: reduce)` fallbacks for all animations and transitions.
- **Purge 2023 & 2025/2026 AI slop**:
  - Ban purple gradients, glowing orbs, 3 centered icon cards, 4-column hero stat strips, `01`–`04` indexed capability rows, repeated ALL-CAPS eyebrows above every heading, flat unstyled rectangle buttons, and box-inside-box borders.

## Step 3: Run `check_ui` Across Breakpoints
- Call `check_ui` with `styleId` and `cleanScreenshotPath` (never stamp the audit HUD on a final design preview).
- Verify `media-richness`, `motion-craft` (real Playwright `:hover` physics + reduced-motion), `visual-rhythm` (polarity contrast on tall pages), `contrast`, `accessibility`, and `ai-slop` checks.
- Fix issues using `suggestedFix` and re-run until `score >= 95`, `summary.errors === 0`, and `diff.newRegressions.length === 0`.

## Step 4: Live Interactive Walkthrough & Visual Critique Pass (Mandatory)
A `100/100` audit score is a floor, not proof of studio-grade craft:
1. **Inspect the clean screenshot** and answer every item in `visualCritiqueChecklist`.
2. **Click through every interactive control in a real browser**—drag/rotate the 3D or canvas stage, toggle mode pills, click pinned hotspots, open and close configurator modals—to confirm crisp state transitions and zero visual glitches.
3. **Identify 3 things that still feel timid or templated**, execute one deliberate art-direction polish pass, and re-run `check_ui` to verify zero regressions.

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --extract <url> --json --compact
npx -y @levanbuachidze/art-director --check <url> --style organic-studio --clean-out ./preview.png --compact
```
