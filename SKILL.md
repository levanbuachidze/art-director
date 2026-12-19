---
name: art-director
description: Ruthless art direction, domain-authentic compositional archetypes, honest hygiene auditing, and mandatory red-team critique for coding agents building web interfaces.
---

# art-director Creative Direction Protocol

A `100/100` hygiene score is **NEVER** art-direction approval—safe, lifeless Tailwind wireframes pass CSS linting effortlessly. Follow these four rules ruthlessly on every desktop (`1440x900`) and mobile (`390x844`) screen you ship.

## Rule 1 — Domain Authenticity Over Feature Checklists (Kill Cargo-Culting)
- Call `pick_style` (greenfield) or `extract_style` (reference URL) and `get_layout` first. Respect every item in `doNotInclude` and `contextGates`.
- **Match the world's best reference for the exact category**:
  - Precision hardware / audio / industrial: Dieter Rams / Braun, Teenage Engineering, Bang & Olufsen, Apple.
  - Architecture / hospitality / craft / studio: Aesop, Kinfolk, Swiss architectural monographs.
  - Developer infrastructure / APIs / B2B software: Linear, Stripe, Vercel engineering clarity.
- **Strict Context Gates — NEVER paste widgets just because they exist**:
  - **Google Reviews / star bars**: ONLY for local services, clinics, hospitality, or local retail where Google Maps reviews genuinely drive trust (if used, render the real 4-color Google `G` SVG + `#FBBC05` gold stars without a stiff border). **BANNED** on boutique hardware, luxury design, agencies, developer infrastructure, and enterprise software.
  - **Photo `+` hotspots**: STRICTLY OPTIONAL and **BANNED** unless pinned directly on a specific physical detail with clear contrast—never floating over empty studio wall/sky, never `>= 2` unlabeled `+` circles, never `"Tap any + marker..."` helper pills.
  - **Peeking carousels & configurator modals**: Use ONLY when the product genuinely needs multi-item visual exploration or multi-parameter configuration.
  - **Unique imagery**: NEVER reuse the exact same hero photograph in a lower carousel, feature grid, or comparison band.
  - **Honest 3D**: Use real `.glb`/`.gltf`/Spline assets for realistic physical objects, bespoke high-res photography for physical/architectural brands, and procedural Three.js/WebGL shaders strictly for abstract lighting/optics/data. NEVER assemble trees, speakers, or buildings from raw boxes/spheres or draw fake 3-cube 2D canvases.

## Rule 2 — Kill the Safe 50/50 Tailwind Wireframe
- Reject washed-out gray (`#EAECEF`) split boxes, dual stacked black+white rectangular CTA buttons, boxed rounded-square header app-icon logos, 4-column single-metric spec/stat strips, `01`–`04` numbered rows, and repeated ALL-CAPS eyebrows.
- Lead with a bold compositional archetype:
  - **`hardware-cinema`**: Edge-to-edge full-bleed product stage (`>= 75%` viewport / `100svh`), subtle tonal scrim, balanced display lockup, single crisp primary CTA, alternating dark anodized and warm archival stone bands.
  - **`editorial-poster`**: Monumental balanced display type (`clamp(4.2rem, 8.5vw, 8.5rem)`, `text-wrap: balance`), intentional negative space, edge-bleeding photography with zero dead side voids.
  - **`studio-split-asymmetric`**: Reserved for live interactive software consoles/canvases beside tight editorial copy with zero empty right-side void and a full-bleed tonal spread below.
- **Visual-First `390x844` Mobile Craft**:
  - Keep the first meaningful hero visual prominently visible above `y = 560px` on `390x844`—never eat the top 65% of mobile with eyebrow + huge heading + long paragraph + two giant stacked buttons.
  - Always preserve mobile navigation access (visible links or an accessible `<button aria-label="Open menu" aria-expanded="false">`).
  - Use translucent glass blur (`backdrop-filter`) or scroll-aware polarity on sticky headers crossing dark/light bands, and prevent vertical text clipping (`overflow: hidden` truncating copy).
  - Apply `text-wrap: balance` on multi-line display headings to eliminate single-word final-line orphans.

## Rule 3 — Write Human, Grounded Copy
- Write like an actual founder, acoustic engineer, or architect—concrete, specific, plainspoken.
- **BANNED LLM Copy Slop**:
  - Antithetical formula slogans (`"Two instruments. One reference plane."`, `"One ledger. One truth."`).
  - Brochure filler (`"shaped by"`, `"quiet light"`, `"tailored to"`, `"elevate your"`, `"reimagine"`, `"seamlessly"`, `"crafted for those who"`, `"where X meets Y"`).
  - Dot/pipe-chained mono eyebrow templates (`"Copenhagen · M1 & D1 · Batch 04"`).

## Rule 4 — Hygiene Audit + Mandatory Red-Team Rejection Pass
1. Run `check_ui` with `styleId` on BOTH `desktop` (`1440x900`) and `mobile` (`390x844`), saving clean previews via `cleanScreenshotPath` (zero HUD).
2. Resolve all `errors` and warnings (`media-reuse`, `copy-slop`, `overlay-clutter`, `mobile-craft`, `typography`, `contrast`, `accessibility`, `motion-craft`, `ai-slop`) until `Technical Hygiene >= 95/100` (`0` errors, `0` regressions).
3. **STOP AND RED-TEAM YOUR OWN WORK**: Open both clean desktop and mobile screenshots and actively try to **reject** your own design on 5 brutal tests:
   1. *Does this look like a generic Tailwind wireframe or safe 50/50 template?*
   2. *Did I paste any widget (Google Reviews, `+` hotspot, carousel, stat strip) just because I read about it, rather than because this exact brand needs it?*
   3. *Does the hero visual command immediate authority in the first viewport on BOTH `1440x900` and `390x844`?*
   4. *Are any photographs, section grids, or visual clichés repeated across bands?*
   5. *Does any headline, eyebrow, or intro paragraph sound written by an LLM?*
4. Click every interactive control (mode toggles, finish switchers, mobile drawer, modals) to verify real state transitions, fix every red-team failure in one deliberate polish pass, and re-run `check_ui` to confirm zero regressions.

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --check <url> --viewport desktop --style anodized-hardware --clean-out ./desktop.png --compact
npx -y @levanbuachidze/art-director --check <url> --viewport mobile --style anodized-hardware --clean-out ./mobile.png --compact
```
