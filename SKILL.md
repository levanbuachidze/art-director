---
name: art-director
description: Minimalist tactile craft director, domain-routed UI ecosystem orchestrator, and browser-verified functional UX integrity auditor for coding agents.
---

# art-director v1.0 — Minimalist Tactile Craft & Functional UX Integrity

Clean, modern product UI (Linear, Raycast, Arc, Apple, Stripe, Amie) looks effortless **and** actually works—never bloated, never sterile, zero effect circus, zero placebo buttons. A `100/100` hygiene score is **NOT** art-direction approval; execute this 5-step studio loop on desktop (`1440x900`) and mobile (`390x844`).

## Step 1: Lock Tokens, Archetype & Craft Kit
1. Call `pick_style` (try `tactile-minimal` for startups, `anodized-hardware` for hardware, `organic-studio` for studio/editorial) or `extract_style` (from a live reference URL).
2. Call `get_layout` (`hardware-cinema`, `editorial-poster`, `studio-split-asymmetric`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) and obey every `doNotInclude` and `contextGates` ban.
3. Call `get_craft_kit` with your product/domain query to get ONLY the **top 3–4 domain-matched libraries** (never stack all 20), polarity-aware micro-primitive recipes (recessed segmented controls, stacked-depth cards, fluted glass, tactile slider toggles, calm chart tokens, optional muted Web Audio micro-click, spring tokens), and your **Anti-Circus Craft Budget**.

## Step 2: The Tactile Minimal Formula ("Not Too Much, Not Too Less")
- **Soft Rounded Concentric Geometry**: Default to `9999px` pill or `12px–14px` rounded buttons and `18px–24px` squircle containers; keep concentric corner harmony (`outer = inner + padding`). Use sharp `0px–2px` corners ONLY when explicitly requested.
- **Tactile 3D Specular Buttons & Crisp Icons**: Primary CTA uses rich fill/gradient + `1px` top inner specular edge (`inset 0 1px 0 rgba(255,255,255,0.24)`) + layered soft shadow + `-1px` hover lift + `active:scale-[0.97]`. Secondary CTA uses frosted translucent glass (`backdrop-filter: blur(12px)`). Standardize icons on `Lucide` or `Phosphor` (`16px–18px`, `stroke-width: 1.75`, `gap: 8px`).
- **Anti-Circus Budget**: `maxAmbientEffects: 1`, `maxInteractiveShowcases: 1` per viewport, `maxAccentColors: 1`. Never stack spotlights + beams + rainbow glows + 3D tilt cards + spinning globes on one screen. Keep optional Web Audio micro-clicks strictly user-gesture-gated (`gain <= 0.04`), mutable, and disabled under `prefers-reduced-motion`.
- **Domain Authenticity & Grounded Copy**: `Google Reviews` ONLY for local services/hospitality (with real 4-color `G` + `#FBBC05` stars); photo `+` hotspots OPTIONAL and never over empty walls; real `.glb`/high-res photography/abstract WebGL only (zero raw box/sphere trees, zero 3-cube 2D canvases, zero reused hero photos); apply `text-wrap: balance` on display headings; ban LLM slogans (`"Two X. One Y."`, `"shaped by"`, `"quiet light"`, `"tailored to"`) and dot-chained eyebrows (`"City · Model · Batch 04"`).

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
