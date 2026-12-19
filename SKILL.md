---
name: art-director
description: Interactive experience & craft director for web interfaces—deterministic design systems, honest 3D/visual centerpiece rules, authentic brand marks, dedicated 390px mobile art direction, and Playwright visual/motion/a11y auditing.
---

# art-director Studio Workflow ("No Dead Static Pages, No Toy 3D")

Follow this 4-step studio loop whenever building or redesigning a web interface. Every page must feel intentionally art-directed on both desktop (`1440x900`) and mobile (`390x844`).

## Step 1: Lock Direction, Polarity Contrast & Honest Centerpiece
- Call `pick_style` (greenfield) or `extract_style` (reference URL) with `projectDir` / `format`.
  - Pair the primary canvas (`--bg`, `--ink`, `--accent`) with the style's `contrastBand` (`--contrast-bg`, `--contrast-ink`) so the page creates a true light/dark polarity climax.
  - Use `tactileButton` recipes: layered ring or top specular highlight, crisp 16px–18px SVG icon pairing, smooth `cubic-bezier` hover lift, and `active:scale-[0.97]` press detent.
- Call `get_layout` for `pageType` (`landing`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) and adopt `interactiveCenterpiece`, `experiencePatterns`, and `mobileRules`.

## Step 2: Craft Discipline (Brand Marks, Hotspots, Honest 3D & Mobile)
- **Authentic Brand Marks & Clean Logomarks**:
  - Render known third-party platforms with authentic inline SVG marks and true brand colors (`Google Reviews` -> real 4-color Google `G` SVG + gold `#FBBC05` stars without boxing it in a stiff border; `Stripe`, `Apple`, `GitHub`, `Trustpilot` -> real SVG marks).
  - Never trap the site's own header brand logo inside a rounded-square Lucide icon box; use a standalone typographic wordmark or minimal unboxed custom geometric/botanical SVG mark.
- **Hotspot & Photo Overlay Restraint**:
  - Never scatter `>= 2` unlabeled `+` circles over photography and never place instructional helper pills (`Tap any + marker...`, `Click to explore...`) over images.
  - Use at most **1 crisp labeled pill per visible photo** (e.g. `Garden design +` with delicate dot/stem, never covering the subject). On mobile, preserve `>= 40x40px` touch ergonomics via invisible hit-area expansion (`position: relative` + `::after { content: ""; position: absolute; inset: -8px; }`) rather than bloating the visible pin.
- **Honest 3D & Visual Centerpiece Policy**:
  - NEVER build realistic organic/architectural/product objects (trees, gardens, buildings, furniture, people) from raw procedural Three.js boxes/spheres, and NEVER draw fake 3-cube 2D `<canvas>` illustrations.
  - Choose one of 3 honest centerpiece tiers:
    1. **Real `.glb` / `.gltf` / Spline models** for realistic interactive 3D spaces/objects.
    2. **Bespoke High-Res Photography / Interactive Before-After / Motion Showcase** for physical, architectural, hospitality, or service brands.
    3. **Procedural Three.js / WebGL Shaders / Bespoke Data SVG** ONLY for abstract atmospheric lighting, glass/metal optics, fluid gradients, particle fields, or crisp vector/data topologies.
- **Dedicated `390px` Mobile Art Direction & Adaptive Sticky Headers**:
  - Peeking carousels MUST preserve visible peeking neighbor edges on mobile (`80%–84%` active card width), never collapsing to a plain full-width card.
  - Compose mobile hero CTAs cleanly (balanced full-width or centered stack, never uneven ragged left-stacked buttons) and prevent vertical caption clipping (`overflow: hidden` cutting off lines).
  - Sticky headers crossing dark and light bands MUST use subtle glass translucency (`backdrop-filter`) or scroll-aware polarity adaptation—never a stark solid white bar slicing across a dark band.
- **Purge 2023 & 2025/2026 AI Slop**:
  - Ban purple gradients, glowing orbs, 3 centered icon cards, 4-column hero stat strips, `01`–`04` indexed rows, repeated ALL-CAPS eyebrows, flat unstyled rectangle buttons, and nested bordered boxes.

## Step 3: Run `check_ui` on Desktop AND Mobile
- Run `check_ui` with `styleId` on both `desktop` (`1440x900`) and `mobile` (`390x844`), saving a clean preview via `cleanScreenshotPath` (zero HUD badge).
- Fix `overlay-clutter`, `brand-craft`, `mobile-craft`, `media-richness`, `motion-craft`, `visual-rhythm`, `contrast`, `accessibility`, and `ai-slop` issues until `score >= 95`, `summary.errors === 0`, and `diff.newRegressions.length === 0`.

## Step 4: Live Interactive Walkthrough & Visual Critique Pass (Mandatory)
1. **Inspect both clean desktop and mobile screenshots** against `visualCritiqueChecklist`.
2. **Click every interactive control in the browser** (mode toggles, hotspot pills, carousels, configurator modals) to verify smooth state changes and zero clipped copy.
3. **Identify 3 remaining craft weaknesses**, perform one deliberate art-direction polish pass, and re-run `check_ui` to confirm zero regressions.

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --check <url> --viewport desktop --style organic-studio --clean-out ./desktop.png --compact
npx -y @levanbuachidze/art-director --check <url> --viewport mobile --clean-out ./mobile.png --compact
```
