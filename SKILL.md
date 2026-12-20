---
name: art-director
description: Minimalist tactile craft director, domain-adaptive palette & TSX primitive orchestrator, and browser-verified functional UX integrity auditor for coding agents.
---

# art-director v1.1 — Minimalist Tactile Craft & Functional UX Integrity

Clean, modern product UI (Linear, Raycast, Arc, Apple, Stripe, Amie) looks effortless **and** actually works—never bloated, never sterile, zero Linear-clone monoculture, zero effect circus, zero placebo buttons. A `100/100` hygiene score is **NOT** art-direction approval; execute this 5-step studio loop on desktop (`1440x900`) and mobile (`390x844`).

## Step 1: Lock Domain-Adaptive Tokens, Archetype & Drop-In TSX Primitives
1. Call `pick_style` (`tactile-minimal` for warm light startups/editorial/design/fintech tools, `obsidian-minimal` for dark atmospheric AI/developer apps, `anodized-hardware` for flagship hardware, `organic-studio` for studios) or `extract_style` (from a live reference URL). Both `tactile-minimal` and `obsidian-minimal` dynamically pick a distinct brand accent from their domain-adaptive pool—never force every SaaS app into a `#5E6AD2` Linear clone or Tailwind `#2563EB` blue.
2. Call `get_layout` (`product-stage-unified` for SaaS/AI apps, `hardware-cinema`, `editorial-poster`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) and obey every `doNotInclude` and `contextGates` ban.
3. Call `get_craft_kit` with your product/domain query to get the **top 3–4 domain-matched libraries**, verified `installCommands`, and **3 drop-in React/TSX primitives** (`SlidingSegmentedControl`, `TactileSwitch`, `AppStageFrame`) plus your **Anti-Circus Craft Budget**. Actually install (`npm install motion lucide-react`) and copy/adapt `tsxPrimitives` instead of falling back to static hand-coded Tailwind `div`s.

## Step 2: The Tactile Minimal Formula ("Not Too Much, Not Too Less")
- **Unified Polarity & Full-Width Product Stage**: Pick ONE cohesive canvas world across the hero and main showcase—either calm warm ivory (`#FAF9F6` -> `#FFFFFF`) OR deep atmospheric obsidian (`#090A0D` -> `#111318`)—with a full-width (`max-w-[1160px]`) real interactive HTML/CSS `[data-hero-stage]` application window. Never paste a black right-hand widget box onto a white hero followed by a hard cut into a black band.
- **Calm Dark-Mode Segmented Controls**: Inside dark recessed tracks (`#14171F`), use **machined elevated graphite (`#232836` with `inset 0 1px 0 rgba(255,255,255,0.12)`)** + crisp `#F4F5F7` text for active tabs—never blinding solid `#FFFFFF` blocks inside dark rails. Reserve solid ivory pills strictly for one high-priority action.
- **Typography Tracking Discipline & Lower-Page Rhythm**: Restrict tight negative display tracking (`-0.03em` to `-0.05em`) strictly to large display headlines (`>= 32px`); keep `<= 18px` UI titles, buttons, and row labels at `normal` (or `>= -0.01em`) so letters never collide. Down the full page, alternate section rhythms (full-width stage -> open borderless asymmetric spread -> structured hairline ledger/pricing)—never stack 3+ consecutive 3-column boxed card grids.
- **Soft Rounded Concentric Geometry & Tactile 3D Buttons**: Default to `9999px` pill or `12px–14px` rounded buttons and `18px–24px` squircle containers (`outer = inner + padding`). Primary CTAs use a tonal gradient + `1px` top inner specular edge (`inset 0 1px 0 rgba(255,255,255,0.22)`) + soft layered shadow + `-1px` hover lift + `active:scale-[0.97]`. Secondary CTAs use frosted glass (`backdrop-filter: blur(12px)`). Standardize icons on `Lucide` or `Phosphor` (`16px–18px`, `stroke-width: 1.75`, `gap: 8px`).
- **Anti-Circus Budget & Authentic Shipping Polish**: `maxAmbientEffects: 1`, `maxInteractiveShowcases: 1` per viewport, `maxAccentColors: 1`. Ban miniature inline SVG flowcharts (`< 9px` text), cliché LLM names (`Maya Chen`, `Elena Rostova`, `Sarah Jenkins`, `Alex Rivera`, `Northstar Logistics`, `Acme Corp`), LLM slogans (`"Two X. One Y."`, `"shaped by"`, `"quiet light"`, `"tailored to"`), dot-chained eyebrows, and default `vite.svg` / `Vite + React` metadata. Keep optional Web Audio micro-clicks user-gesture-gated (`gain <= 0.04`), mutable, and disabled under `prefers-reduced-motion`.

## Step 3: Functional UX Covenant (Zero Placebo UI)
- **Zero placebo/no-op controls**: Every visible button, tab, switch, and trigger MUST cause a real observable state, DOM, scroll, or dialog change.
- **Zero dead links**: Never ship bare `href="#"` or `javascript:void(0)` links.
- **Keyboard & Dialog Discipline**: Every modal/drawer MUST close on `Escape` and return focus to its trigger; every interactive control MUST expose a visible `:focus-visible` ring.
- **Real feedback & `390x844` mobile framing**: Preserve an accessible mobile menu trigger (`aria-expanded`) and keep the hero visual (`[data-hero-stage]` or media) above `y = 560px`.

## Step 4: Audit Full-Page Visual + Functional Hygiene (`check_ui`)
Run `check_ui` with `styleId` on BOTH `desktop` (`1440x900`) and `mobile` (`390x844`), saving pristine previews via `cleanScreenshotPath` (captured before interactive probes, zero HUD). Fix all `ux-integrity`, `layout-balance`, `typography`, `ai-slop`, `copy-slop`, `media-reuse`, `motion-craft`, `alignment`, `mobile-craft`, `brand-craft`, `contrast`, and `accessibility` issues until `Technical Hygiene >= 95/100` (`0` errors, `0` regressions).

## Step 5: Mandatory 5-Point Red-Team Rejection Pass
Inspect both clean screenshots and actively reject your design if ANY fail: (1) Feels like a generic wireframe or Linear clone? (2) Any cargo-cult widget or effect circus? (3) Hero visual weak or buried on desktop/mobile? (4) Cookie-cutter lower-page card grids, cramped small-text tracking, or repeated photos? (5) Copy sounds LLM-generated or any control feels dead? Polish once and re-verify.

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --craft-kit "AI research workspace" --style obsidian-minimal --json
npx -y @levanbuachidze/art-director --check <url> --viewport desktop --style tactile-minimal --clean-out ./desktop.png --compact
npx -y @levanbuachidze/art-director --check <url> --viewport mobile --style tactile-minimal --clean-out ./mobile.png --compact
```
