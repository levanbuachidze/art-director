---
name: art-director
description: Holistic creative, brand, copy, visual-medium, studio typography, and Playwright functional UX director for AI coding agents.
---

# art-director v2.0: Holistic Creative, Visual, Copy & UX Director

**Clean buttons cannot rescue an AI template.** A site with tactile pills and `100/100` CSS hygiene still screams AI if it pastes floating 3D glass cubes onto black, repeats the 6-section SaaS skeleton (`Hero -> Logo Bar -> 2x2 Bento -> 3-col "Most popular" Pricing -> FAQ`), ends every headline in a period, or defaults lazily to `#090A0D` + `Plus Jakarta Sans`. A `Technical Hygiene` score is NOT art-direction approval. Execute this 4-step Creative Director loop on desktop (`1440x900`) and mobile (`390x844`).

## Step 1: Lock the Creative Brief FIRST (`get_creative_brief`)
Call `get_creative_brief` BEFORE `pick_style` or writing a single component:
1. **Commit to the routed `narrativeArc`**: Adopt one of 5 anti-template arcs (`interactive-proof-first`, `editorial-manifesto`, `split-sticky-narrative`, `swiss-catalog-index`, `cinema-editorial-craft`). Explicitly BREAK the 6-section AI SaaS skeleton (`Header -> 2-col Hero -> Logo Bar -> 2x2 Bento -> 3-col Pricing with "Most popular" -> 5-item FAQ -> Footer`).
2. **Adopt the authentic `visualDirection`**:
   - **BANNED**: Generic AI 3D stock renders (floating glass cubes, dark server monoliths, glowing titanium pucks, neon brains, swirling crystals) and stock art with rectangular dark seam edges.
   - **Dev / Infra / Hosting**: Live interactive Old-Way vs New-Way config/CLI diff, authentic protocol/topology typography, or real product mechanics.
   - **Editorial / Research / AI Knowledge**: Oversized expressive serif/grotesque typography, paper/ink or warm charcoal materiality, annotated real document spreads, inline citation margins.
   - **Consumer / Hardware / Commerce / Studio**: Art-directed photography, real physical materiality, unique macro shots per section.
   - **Fintech / Ops / B2B**: Precision tabular ledger typography, interactive cost/yield/settlement calculators with live sliders.
3. **Commit to the `copyDirection` voice archetype**: Follow its anti-AI copy laws strictly. NEVER end every section headline in a period across a repetitive 3-to-8-word cadence. Vary structure across sections (unpunctuated statement, contrast, direct question, concrete spec). Ban boilerplate SaaS lines (`"No surprise bills"`, `"Built to keep"`, `"Everything you need to"`, `"Start building today"`, `"Scale effortlessly"`, `"Zero friction"`), synthetic commit roleplay (`commit 8a4f2c1`, `0ms dropped`), em-dashes, and en-dashes.

## Step 2: Select Distinct Studio Typography, Polarity & Tactile Craft (`pick_style`, `get_layout`, `get_craft_kit`)
1. Call `pick_style` (or `extract_style` from a reference URL). Stop defaulting every tech/AI site to `#090A0D` + `Plus Jakarta Sans`: use warm archival paper (`#F7F5F0`, `swiss-editorial` / `paper-atelier`), cool architectural stone (`#F4F5F7`, `architectural-mono`), or deep warm charcoal (`#111110`, `warm-charcoal`) alongside `obsidian-minimal` and `tactile-minimal`.
2. Respect the 6 curated studio typography pairings (`Geist + Geist Mono`, `Instrument Serif + Inter + IBM Plex Mono`, `Bricolage Grotesque + Inter + JetBrains Mono`, `Newsreader + Plus Jakarta Sans + IBM Plex Mono`, `Space Grotesk + DM Sans + JetBrains Mono`, and `Plus Jakarta Sans + DM Sans` reserved for warm light `tactile-minimal`).
3. **Display Tracking Cap**: Keep display `letter-spacing` at `-0.02em` to `-0.025em` with `word-spacing: 0.02em` (never `< -0.032em` which crushes words together, and never negative tracking on `<= 18px` UI titles).
4. Call `get_layout` and `get_craft_kit` to get ONLY the top 3 to 4 routed libraries, verified `installCommands`, and drop-in TSX primitives (`SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`, `LivingAtmosphereCanvas`, `VisualBentoCard`).
5. **Dark-Mode & Brand Restraint**: Primary CTAs on dark surfaces MUST be crisp ivory (`#F4F5F7` or `#F3F1EC` with dark ink, zero neon cyan/lime/magenta fills). Inside dark segmented tracks, use machined graphite (`#232836` / `#2B2925`) active pills. Render real recognizable brand SVGs (`simple-icons`) for GitHub, Docker, Discord, Telegram, Slack, Stripe, Node.js instead of bare gray text pills.

## Step 3: Build with Product Specificity & Functional UX Covenant
- Replace fake logs and cliché personas (`Maya Chen`, `Northstar Logistics`, `Acme Corp`) with real domain artifacts: runnable configs, interactive calculators, real documents, or authentic photography.
- Zero placebo UI: every visible button, tab, switch, slider, and trigger MUST produce an observable DOM, state, scroll, or dialog change. Never ship bare `href="#"` or `javascript:void(0)` links.
- Every modal/drawer MUST close on `Escape` and restore focus; every interactive control MUST keep a visible `:focus-visible` ring.
- Preserve an accessible mobile menu trigger (`aria-expanded`) and keep the hero visual above `y = 560px` on `390x844`.
- Ship real `<title>`, custom `<link rel="icon">`, and `og:title` / `og:description` metadata (never `Vite + React` or `/vite.svg`).

## Step 4: Audit (`check_ui`) + Ruthless 7-Point Creative Director Rejection Pass
Run `check_ui` with `styleId` on BOTH `desktop` (`1440x900`) and `mobile` (`390x844`), saving pristine clean previews via `cleanScreenshotPath`. Fix every flagged issue until `Technical Hygiene >= 95/100` (`0` errors, `0` regressions).

Then open both clean screenshots and REJECT your build if ANY of these 7 checks fail:
1. **Swap Test**: If I swapped the company name on these images and headlines, would anyone notice it belonged to a different product?
2. **Skeleton Check**: Does this follow the predictable 6-section AI SaaS template (`Hero -> Logo Bar -> 2x2 Bento -> 3-col "Most popular" Pricing -> FAQ`)?
3. **Visual Authenticity**: Are there meaningless abstract AI 3D stock renders (floating glass cubes, dark monoliths, glowing pucks) or rectangular dark seam edges?
4. **Headline Cadence & Copy Slop**: Are 3+ section headlines ending in periods with the same slogan cadence, or using `"No surprise bills"` / `"Built to keep"` / fake commit logs?
5. **Typography & Polarity Uniform**: Did I default lazily to pitch-black `#090A0D` + `Plus Jakarta Sans`, or crush display words with `< -0.032em` tracking?
6. **Real Proof & Brand Craft**: Does the hero showcase a genuine domain artifact and authentic brand SVGs instead of gray pills or text-only boxes?
7. **Mobile & Live Functional Reality**: On `390x844` and `1440x900`, is the hero visual immediately clear, does every control/modal/`Escape` key actually work, and is keyboard focus visible?

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --brief "cloud runtime for production Discord bots" --json
npx -y @levanbuachidze/art-director --craft-kit "cloud bot hosting" --style warm-charcoal --json
npx -y @levanbuachidze/art-director --check <url> --viewport desktop --style warm-charcoal --clean-out ./desktop.png --compact
npx -y @levanbuachidze/art-director --check <url> --viewport mobile --style warm-charcoal --clean-out ./mobile.png --compact
```
