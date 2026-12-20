---
name: art-director
description: Visual-first design system, living canvas and Bento primitive router, and live Playwright UX auditor for coding agents.
---

# art-director v1.2: Visual-First Craft & Functional UX Audits

**A coded dark box full of monospace logs is NOT visual design.** Clean software interfaces (Linear, Raycast, Apple, Stripe, Amie) pair disciplined typography and restrained color with genuine visual craft and verified interactive behavior. A `100/100` hygiene score is NOT art-direction approval; execute this 5-step loop on desktop (`1440x900`) and mobile (`390x844`).

## Step 1: Lock Tokens, Visual Archetype & Craft Kit
1. Call `pick_style` (`tactile-minimal` for warm light startups/editorial/fintech, `obsidian-minimal` for dark atmospheric software, `anodized-hardware` for flagship hardware, `organic-studio` for studios) or `extract_style` (from a reference URL).
2. Call `get_layout` (`visual-cinema-hero`, `bento-craft-showcase`, `editorial-media-split`, `hardware-cinema`, `editorial-poster`, `product-stage-unified`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) and follow every `visualMediaPlan`, `contextGates`, and `doNotInclude` ban. Do NOT collapse every tech/cloud/infra page into a coded fake dashboard box.
3. Call `get_craft_kit` to get ONLY the **top 3 to 4 matched libraries**, verified `installCommands`, `mediaBlueprint`, and **5 copy-ready TSX primitives** (`LivingAtmosphereCanvas`, `VisualBentoCard`, `SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`).

## Step 2: Visual-First Art Direction Rules
- **Real Visual Media Required**: Every landing page MUST include genuine visual media beyond text-only divs: bespoke generated artwork/3D renders/photography or a looping WebM/MP4/GIF when appropriate, a living `<LivingAtmosphereCanvas />` atmospheric layer, `<VisualBentoCard />` visual storytelling cards, and crisp non-icon visual graphics. A text-only `[data-hero-stage]` log box with 0 images, 0 videos, and 0 canvases will fail `media-richness`.
- **Dark-Mode Color Restraint**: On dark surfaces (`obsidian-minimal`), primary CTA pill buttons MUST be **crisp architectural ivory (`#F4F5F7` background, `#090A0D` ink, top specular lip, zero neon halo)** or deep tonal glass. NEVER use glowing neon cyan (`#22B8CF`), neon lime, or magenta fills on primary buttons. Reserve domain accents strictly for `<= 14%` ambient washes, subtle hairlines, small data strokes, and `6px-8px` status dots.
- **Authentic Brand Ecosystem Marks**: Whenever referencing real platforms (Discord, Telegram, Slack, GitHub, Stripe, Linear, Node.js, Python, Go, Rust, Docker, React), render clean recognizable brand SVGs (`simple-icons` paths) paired with `lucide-react` (`16px-18px`, `strokeWidth={1.75}`) UI icons. Never render bare gray text pills for real brands.
- **Calm Dark Tabs, Tracking & Lower-Page Rhythm**: Inside dark recessed tracks (`#14171F`), use machined elevated graphite (`#232836`) + `#F4F5F7` text for active tabs. Restrict negative display tracking (`-0.03em` to `-0.05em`) strictly to headlines `>= 32px` (never `<= 18px` UI titles). Alternate lower-page rhythms with visual Bento cards or open spreads instead of flat voids or 3+ consecutive identical 3-column card grids.
- **Zero Em-Dashes & Clean Copy**: Never output em-dashes (`—`) or en-dashes (`–`) in copy or UI metadata. Ban miniature inline SVG flowcharts (`< 9px` text), cliché LLM names (`Maya Chen`, `Elena Rostova`, `Sarah Jenkins`, `Alex Rivera`, `Northstar Logistics`, `Acme Corp`), LLM slogans (`"Two X. One Y."`, `"shaped by"`, `"quiet light"`), and starter metadata (`vite.svg`, `Vite + React`, missing OpenGraph tags).

## Step 3: Functional UX Covenant (Zero Placebo UI)
- Every visible button, tab, switch, and trigger MUST produce a real observable DOM, state, scroll, or dialog change.
- Never ship bare `href="#"` or `javascript:void(0)` links.
- Every modal/drawer MUST close on `Escape` and restore focus; every interactive control MUST keep a visible `:focus-visible` ring.
- Preserve an accessible mobile menu trigger (`aria-expanded`) and keep the hero visual above `y = 560px` on `390x844`.

## Step 4: Audit Visual Media + Functional Hygiene (`check_ui`)
Run `check_ui` with `styleId` on BOTH `desktop` (`1440x900`) and `mobile` (`390x844`), saving pristine previews via `cleanScreenshotPath`. Fix all `media-richness`, `ux-integrity`, `layout-balance`, `typography`, `ai-slop`, `copy-slop`, `media-reuse`, `motion-craft`, `alignment`, `mobile-craft`, `brand-craft`, `contrast`, and `accessibility` issues until `Technical Hygiene >= 95/100` (`0` errors, `0` regressions).

## Step 5: Mandatory 5-Point Visual Critique Pass
Inspect both clean screenshots honestly and reject your build if ANY fail: (1) Looks like a coded log box or dark crypto template? (2) Zero real visual media or flat sterile lower sections? (3) Hero visual weak or buried on desktop/mobile? (4) Bare gray text pills where brand SVGs belong or repeated 3-column grids? (5) Copy sounds synthetic or any control feels dead? Polish once and re-verify.

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --craft-kit "cloud container hosting" --style obsidian-minimal --json
npx -y @levanbuachidze/art-director --check <url> --viewport desktop --style obsidian-minimal --clean-out ./desktop.png --compact
npx -y @levanbuachidze/art-director --check <url> --viewport mobile --style obsidian-minimal --clean-out ./mobile.png --compact
```
