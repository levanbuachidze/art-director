---
name: art-director
description: Choose a commercial or technical direction, source assets, extract DESIGN.md, install React sections and audit the rendered UI with Playwright.
---

# art-director v3.1.0

## Step 1. Two-World Decision Rule

Call `get_creative_brief` first. Identify the buyer and what they want to do. Use the returned track, visual direction and recommended IDs throughout the build.

### Name the hero artifact before building

Use the returned `heroArtifact` as a required brief. Specify the actual subject and source, the action, the visible result and the fallback. Choose an inspectable avatar or object, an editorial photograph, an interactive widget, or a hardware specimen. Put the subject name in a heading or caption and mark its container with `data-hero-artifact="Subject name"`. For a hosted bot, show a named avatar and the event it handled, or a labeled replay of a release and reconnect. A dotted map with four region times only explains location. Put location selection beside the task. Never imply that sample timings are live measurements.

Use `avatar-studio` with `avatar-inspector` for a character stage. Supply three matching fallback stills and captions. Use `field-catalogue` with `editorial-contact-sheet` for an asymmetric full view and material details. Follow the opening with a different scale or format such as a ledger or one attributed result. Replace repeated rows of identical icon and copy cards.

Carry `accentMode` and `motionMode` through the brief, style, layout, craft kit and audit. Default to `brand` or use `ink` for a solid action. Only an explicit `prismatic` request permits rainbow color. Spend it once on a single primary CTA or 1px border, never on backgrounds, cards, text, or a row of actions. Keep the `prismatic-pricing-band` prop off unless this is the chosen action. Check text contrast at every stop.

Use `motionMode: "click-only"` when motion must follow user input. Allow pressed states, keyboard activation, tab changes, modal transitions and explicit 3D inspection. Keep idle, hover and scroll views still. Disable autoplay, floating loops, entry animations, auto-orbit and parallax. In `tactile` mode keep feedback brief. Respect reduced motion in both modes.

### Commercial Product-Led Web

Default to this track for creative AI apps, consumer tools, SaaS platforms, marketplaces, agencies, e-commerce and cloud hosting for broad buyers. Honor explicit requests for CLI, terminal, dark minimalism or studio editorial. Reserve developer code blocks, TOML diffs and monospace consoles for actual code tools.

- Choose `commercial-product` for a working input and CTA in a rounded photo hero. Pair Plus Jakarta Sans with Inter on #FFFFFF. Use #F6F7FA preview stages, soft shadows and one brand CTA with its matching foreground. Reserve #C6F135 for tiny step labels.
- Choose `consumer-editorial` for photography, DM Sans and Inter, ink or iris/mint pills, and a vertical selector beside a photo. Dock one frosted Replace / Remove / Add widget in a corner.
- Build multi-item dropdown navigation with Sign in and a mobile drawer. Give the hero a contrast scrim and one clear action. Use compact previews when each one illustrates a distinct product action.
- Place one #0E1015 gallery between white sections. Use distinct outputs, attributable reviews or verified integrations, a spacious two-column FAQ and a multi-column footer. Never invent ratings or endorsements.

### Technical / Studio Editorial

Keep developer infrastructure, editorial AI, fintech operations and studio products grounded in their actual artifacts. Show a working config diff for a CLI, an annotated document for research, a ledger for treasury, or product photography for hardware. Preserve the recommended typography and polarity, including warm-charcoal, paper-atelier, tactile-minimal and obsidian-minimal.

## Step 2. Choose tokens, assets and sections

1. Call `pick_style` or use `extract_style` with a reference URL or local HTML file. Request `depth: "anatomy"` to examine navigation, hero tracking, OpenType settings, section order, polarity, media coverage, elevation and footer. Use `brandPrimaryHex` to rotate chromatic hues in OKLCH. Verify foreground contrast after the swap. Request `emitDesignMd: true` for reusable YAML tokens and Markdown rules.
2. Call `get_layout` with the recommended layout ID as `pageType`. Choose the sections that explain the product and support a real decision.
3. Call `source_commercial_assets` with `kind`, `query`, `aspectRatio`, `paletteHex` and optional `downloadDir`. For `photo` and `video`, follow each `integrationContract`. Use the downloaded file for Openverse and Pixabay. Keep Unsplash URLs intact and render the returned attribution links. Check licenses before use. Pixabay video requires `PIXABAY_API_KEY`. Use `allowNetwork: false` offline. If you get `art_brief`, use the returned `artDirectionPrompt` to commission the asset or plan the shot.
4. Request `brand_logo` with `polarity: "both"` for official variants. Never recolor them. For `ui_icon`, choose one `iconFamily` and retain its license.
5. Use `get_section_block` with a `name` such as `photo-prompt-hero`, `micro-ui-steps` or `two-col-faq`. Use the included React/Tailwind files, shadcn command or HTML/CSS guidance. Bind `--bg`, `--surface`, `--ink`, `--accent` and `--radius`. Use `get_craft_kit` for individual primitives and library suggestions.
6. Keep display tracking between `-0.025em` and `-0.02em` with `word-spacing: 0.02em`. Avoid negative tracking on labels at 18px or smaller. Vary headline cadence and remove boilerplate.

## Step 3: Build with Real Proof & Functional UX Covenant
- Every visible button, dropdown menu, tab, switch, slider, and hero input bar MUST produce a real observable DOM, state, scroll, or dialog change. Never ship bare `href="#"` or `javascript:void(0)` links.
- Every modal, dropdown, and drawer MUST close on `Escape` and restore focus; every interactive control MUST keep a visible `:focus-visible` ring.
- Verify sticky/fixed bottom bars NEVER overlap FAQ accordions or clickable footer controls at scroll bottom.
- Preserve an accessible mobile menu trigger (`aria-expanded`), keep hero media above `y = 560px` on `390x844`, and ship real `<title>`, custom favicon, and OpenGraph tags.

## Step 4. Audit in two passes

1. Run `check_ui` with `styleId` at desktop (1440x900) and mobile (390x844). Request `captureTiles: true` once. Inspect the four viewport PNGs in `.art-director/audit/` using local image viewing tools. Keep `includeImages` false by default. With a `referenceUrl`, use target-minus-reference deltas for whitespace, text and media coverage, colorfulness, balance and JPEG complexity to locate differences worth reviewing.
2. Fix verified issues and rerun the affected views. Aim for at least 95/100 with zero errors and regressions. Inspect the updated images and report unresolved issues. Review these seven questions before shipping.

1. **Buyer-World Fit & Swap Test**: Does the visual world genuinely match the buyer (commercial product web vs technical studio), and would anyone notice if you swapped the company name?
2. **Demo Tell / Skeleton Check**: Does it look like a bare 3-link single-page demo or the lifeless 6-section AI SaaS boilerplate (`Logo strip + text-only 2x2 bento + 'Most popular' pricing + FAQ`)?
3. **Visual Authenticity**: Are there meaningless floating AI 3D cubes/monoliths, misplaced code terminals on a consumer product, or unblended dark seam edges?
4. **Headline Cadence & Copy Slop**: Are 3+ section headlines ending in periods with the same slogan cadence, or using `"No surprise bills"` / `"Built to keep"` / fake commit logs?
5. **Typography & Contrast Rhythm**: Is display tracking clean (`-0.02em` to `-0.025em`), is the chosen surface contrast intentional, and are dark-canvas buttons free of garish neon fills?
6. **Airy Micro-UI & Brand Craft**: Do commercial cards pair 2 short human lines with simplified UI miniatures, and do real platforms render authentic brand SVGs?
7. **Mobile & Live Functional Reality**: On `390x844` and `1440x900`, is hero media immediate, do dropdowns/tabs/modals/`Escape` work cleanly, and are zero sticky overlays blocking clicks?

## CLI examples

In Claude Code projects, preview `art-director init --hooks --target claude --dry-run` before opting into PostToolUse checks on Edit and Write. The local `--hook-lint` command reads stdin JSON and exits 2 for copy, placeholder, styling or empty action findings.

```bash
npx -y @levanbuachidze/art-director --brief "AI video generator for creators" --json
npx -y @levanbuachidze/art-director --extract https://example.com --depth anatomy --brand-primary "#2563EB" --design-md --json
npx -y @levanbuachidze/art-director --assets photo "coastal trail" --aspect-ratio wide --download-dir public/images
npx -y @levanbuachidze/art-director --check http://localhost:5173 --viewport desktop --style commercial-product --capture-tiles --json
npx -y @levanbuachidze/art-director --check http://localhost:5173 --viewport mobile --style commercial-product --clean-out ./mobile.png --compact
```
