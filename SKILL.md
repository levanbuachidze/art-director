---
name: art-director
description: Dual-track commercial product-led web and technical/editorial design system, TSX primitive router, URL anatomy extractor, and Playwright UX auditor for AI coding agents.
---

# art-director v2.1.0

## Step 1. Two-World Decision Rule

Call `get_creative_brief` first. Identify the buyer and what they want to do. Use the returned track, visual direction and recommended IDs throughout the build.

### Commercial Product-Led Web

Default to this track for creative AI apps, consumer tools, SaaS platforms, marketplaces, agencies, e-commerce and cloud hosting for broad buyers. Honor explicit requests for CLI, terminal, dark minimalism or studio editorial. Reserve developer code blocks, TOML diffs and monospace consoles for actual code tools.

- Choose `commercial-product` for a working input and CTA in a rounded photo hero. Pair Plus Jakarta Sans with Inter on #FFFFFF. Use #F6F7FA preview stages, soft shadows and one brand CTA with its matching foreground. Reserve #C6F135 for tiny step labels.
- Choose `consumer-editorial` for photography, DM Sans and Inter, ink or iris/mint pills, and a vertical selector beside a photo. Dock one frosted Replace / Remove / Add widget in a corner.
- Build multi-item dropdown navigation with Sign in and a mobile drawer. Give the hero a contrast scrim and one clear action. Show three or four airy miniatures, each with two short lines of copy.
- Place one #0E1015 gallery between white sections. Use distinct outputs, attributable reviews or verified integrations, a spacious two-column FAQ and a multi-column footer. Never invent ratings or endorsements.

### Technical / Studio Editorial

Keep developer infrastructure, editorial AI, fintech operations and studio products grounded in their actual artifacts. Show a working config diff for a CLI, an annotated document for research, a ledger for treasury, or product photography for hardware. Preserve the recommended typography and polarity, including warm-charcoal, paper-atelier, tactile-minimal and obsidian-minimal.

## Step 2: Lock Tokens, Archetype & Drop-In Primitives
1. Call `pick_style` (15 presets) or `extract_style` on a live reference URL (returns `anatomy`: `hasPhotographicHero`, `hasDarkContrastBand`, `hasDropdownNav`, `ctaColorStrategy`, `surfaceElevation`, `styleId`, `layoutId`).
2. Call `get_layout` (`commercial-action-hero`, `consumer-showcase-split`, `studio-split-asymmetric`, `visual-cinema-hero`, `bento-craft-showcase`, `editorial-media-split`, `hardware-cinema`, `editorial-poster`, `product-stage-unified`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`).
3. Call `get_craft_kit` to get ONLY the top 3 to 4 routed libraries, verified `installCommands`, and **9 copy-ready TSX primitives** (`PlatformDropdownNav`, `PhotoActionHero`, `MicroUICard`, `DarkGalleryBand`, `SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`, `LivingAtmosphereCanvas`, `VisualBentoCard`).
4. **Typography & Restraint**: Cap display `letter-spacing` at `-0.02em` to `-0.025em` with `word-spacing: 0.02em` (never `< -0.032em` and never negative tracking on `<= 18px` labels). Vary headline punctuation across sections (never end 3+ consecutive `h1`/`h2`s in periods). Zero em-dashes, zero en-dashes, zero boilerplate phrases (`"No surprise bills"`, `"Built to keep"`, `"Scale effortlessly"`).

## Step 3: Build with Real Proof & Functional UX Covenant
- Every visible button, dropdown menu, tab, switch, slider, and hero input bar MUST produce a real observable DOM, state, scroll, or dialog change. Never ship bare `href="#"` or `javascript:void(0)` links.
- Every modal, dropdown, and drawer MUST close on `Escape` and restore focus; every interactive control MUST keep a visible `:focus-visible` ring.
- Verify sticky/fixed bottom bars NEVER overlap FAQ accordions or clickable footer controls at scroll bottom.
- Preserve an accessible mobile menu trigger (`aria-expanded`), keep hero media above `y = 560px` on `390x844`, and ship real `<title>`, custom favicon, and OpenGraph tags.

## Step 4: Audit (`check_ui`) + 7-Point Creative Director Rejection Pass
Run `check_ui` with `styleId` on BOTH `desktop` (`1440x900`) and `mobile` (`390x844`), saving pristine previews via `cleanScreenshotPath`. Fix all errors and warnings until `Technical Hygiene >= 95/100` (`0` errors, `0` regressions).

Open both clean screenshots and REJECT your build if ANY of these 7 checks fail:
1. **Buyer-World Fit & Swap Test**: Does the visual world genuinely match the buyer (commercial product web vs technical studio), and would anyone notice if you swapped the company name?
2. **Demo Tell / Skeleton Check**: Does it look like a bare 3-link single-page demo or the lifeless 6-section AI SaaS boilerplate (`Logo strip + text-only 2x2 bento + 'Most popular' pricing + FAQ`)?
3. **Visual Authenticity**: Are there meaningless floating AI 3D cubes/monoliths, misplaced code terminals on a consumer product, or unblended dark seam edges?
4. **Headline Cadence & Copy Slop**: Are 3+ section headlines ending in periods with the same slogan cadence, or using `"No surprise bills"` / `"Built to keep"` / fake commit logs?
5. **Typography & Contrast Rhythm**: Is display tracking clean (`-0.02em` to `-0.025em`), is pure white `#FFFFFF` / mid-page `#0E1015` contrast intentional, and are dark-canvas buttons free of garish neon fills?
6. **Airy Micro-UI & Brand Craft**: Do commercial cards pair 2 short human lines with simplified UI miniatures, and do real platforms render authentic brand SVGs?
7. **Mobile & Live Functional Reality**: On `390x844` and `1440x900`, is hero media immediate, do dropdowns/tabs/modals/`Escape` work cleanly, and are zero sticky overlays blocking clicks?

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --brief "AI video generator for creators" --json
npx -y @levanbuachidze/art-director --extract https://example.com --format auto --json
npx -y @levanbuachidze/art-director --check <url> --viewport desktop --style commercial-product --clean-out ./desktop.png --compact
npx -y @levanbuachidze/art-director --check <url> --viewport mobile --style commercial-product --clean-out ./mobile.png --compact
```
