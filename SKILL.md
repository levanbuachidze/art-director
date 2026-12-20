---
name: art-director
description: Minimalist tactile craft director, domain-routed UI ecosystem orchestrator, and browser-verified functional UX integrity auditor for coding agents.
---

# art-director v1.0 — Minimalist Tactile Craft & Functional UX Integrity

Clean, modern product UI (Linear, Raycast, Arc, Apple, Stripe, Amie) looks effortless **and** actually works—never bloated, never sterile, zero effect circus, zero placebo buttons. A `100/100` hygiene score is **NOT** art-direction approval; execute this 5-step studio loop on desktop (`1440x900`) and mobile (`390x844`).

## Step 1: Lock Tokens, Archetype & Craft Kit
1. Call `pick_style` (`tactile-minimal` for warm monochrome light startups, `obsidian-minimal` for Linear/Raycast-caliber dark AI/SaaS apps, `anodized-hardware` for flagship hardware, `organic-studio` for studio/editorial) or `extract_style` (from a live reference URL).
2. Call `get_layout` (`product-stage-unified` for SaaS/AI apps, `hardware-cinema`, `editorial-poster`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) and obey every `doNotInclude` and `contextGates` ban.
3. Call `get_craft_kit` with your product/domain query to get ONLY the **top 3–4 domain-matched libraries** (never stack all 20), polarity-aware micro-primitive recipes, and your **Anti-Circus Craft Budget**.

## Step 2: The Tactile Minimal Formula ("Not Too Much, Not Too Less")
- **Unified Polarity for SaaS & AI Apps**: Pick ONE cohesive canvas world across the hero and main showcase—either deep atmospheric obsidian (`#090A0D` -> `#111318`) OR calm warm ivory (`#FAF9F6` -> `#FFFFFF`)—with a full-width (`1100px+`) real interactive HTML/CSS `[data-hero-stage]` application window. Never default to Tailwind `#2563EB` blue or paste a black right-hand widget box onto a white hero followed by a hard cut into a black band.
- **Ban Miniature Inline SVG Flowcharts**: Never draw hand-coded node-and-arrow SVG boxes with tiny scaled text (`< 9px`) to fill a hero. Render real, legible HTML/CSS product interfaces (`>= 12px` type) with genuine interactive states, or bespoke high-resolution photography/art.
- **Soft Rounded Concentric Geometry & Tactile 3D Buttons**: Default to `9999px` pill or `12px–14px` rounded buttons and `18px–24px` squircle containers (`outer = inner + padding`). Primary CTAs use a tonal fill/gradient + `1px` top inner specular edge (`inset 0 1px 0 rgba(255,255,255,0.22)`) + soft layered shadow + `-1px` hover lift + `active:scale-[0.97]`. Secondary CTAs use frosted glass (`backdrop-filter: blur(12px)`). Standardize icons on `Lucide` or `Phosphor` (`16px–18px`, `stroke-width: 1.75`, `gap: 8px`).
- **Anti-Circus Budget**: `maxAmbientEffects: 1`, `maxInteractiveShowcases: 1` per viewport, `maxAccentColors: 1`. Never stack spotlights + beams + rainbow glows + 3D tilt cards + spinning globes. Keep optional Web Audio micro-clicks user-gesture-gated (`gain <= 0.04`), mutable, and disabled under `prefers-reduced-motion`.
- **No LLM Placeholder Cast & Authentic Shipping Polish**: Never invent cliché names (`Maya Chen`, `Elena Rostova`, `Sarah Jenkins`, `Alex Rivera`, `Northstar Logistics`, `Acme Corp`) or boilerplate `$680k ARR` tables—write grounded, specific product states. Always ship a real product `<title>`, custom brand `<link rel="icon">`, and `og:title`/`og:description` metadata (never `vite.svg` or `Vite + React`). Keep `Google Reviews` strictly for local services/hospitality, keep `+` hotspots off empty walls, use `text-wrap: balance`, and ban LLM slogans (`"Two X. One Y."`, `"shaped by"`, `"quiet light"`, `"tailored to"`) and dot-chained eyebrows.

## Step 3: Functional UX Covenant (Zero Placebo UI)
- **Zero placebo/no-op controls**: Every visible button, tab, switch, and trigger MUST cause a real observable state, DOM, scroll, or dialog change—never leave dead mock buttons.
- **Zero dead links**: Never ship bare `href="#"` or `javascript:void(0)` links.
- **Keyboard & Dialog Discipline**: Every modal/drawer MUST close on `Escape` and return focus to its trigger; every interactive control MUST expose a visible `:focus-visible` ring (never bare `outline: none` without a replacement ring).
- **Real feedback & `390x844` mobile framing**: Forms must give visible confirmation/validation; mobile headers must retain an accessible menu trigger (`aria-expanded`) and keep the hero visual above `y = 560px`.

## Step 4: Audit Visual + Functional Hygiene (`check_ui`)
Run `check_ui` with `styleId` on BOTH `desktop` (`1440x900`) and `mobile` (`390x844`), saving pristine previews via `cleanScreenshotPath` (captured before interactive probes, zero HUD). Fix all `ux-integrity`, `ai-slop`, `copy-slop`, `media-reuse`, `motion-craft`, `alignment`, `mobile-craft`, `contrast`, and `accessibility` issues until `Technical Hygiene >= 95/100` (`0` errors, `0` regressions).

## Step 5: Mandatory 5-Point Red-Team Rejection Pass
Inspect both clean screenshots and actively reject your design if ANY fail: (1) Feels like a generic wireframe or flat template? (2) Any cargo-cult widget or effect circus? (3) Hero visual weak or buried on desktop/mobile? (4) Repeated photos or broken concentric corners? (5) Copy sounds LLM-generated or any control feels dead? Polish once and re-verify.

## CLI Equivalent
```bash
npx -y @levanbuachidze/art-director --craft-kit "consumer startup landing page" --style tactile-minimal --compact
npx -y @levanbuachidze/art-director --check <url> --viewport desktop --style tactile-minimal --clean-out ./desktop.png --compact
npx -y @levanbuachidze/art-director --check <url> --viewport mobile --style tactile-minimal --clean-out ./mobile.png --compact
```
