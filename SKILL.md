---
name: art-director
description: Deterministic design systems, live URL token extraction, anti-cliche layout skeletons, and Playwright UI auditing for web interfaces. Use before building or redesigning any web page, landing page, dashboard, or marketing site.
---

# art-director Workflow

Follow this 4-step closed loop whenever building or auditing a web UI. Never improvise generic purple-gradient templates or 3-column icon-card defaults.

## Step 1: Establish Design Tokens
- **Greenfield UI**: Call `pick_style` with `product`, `domain`, `tone`, optional `mode` (`light` | `dark`), and `projectDir` (or `format`: `auto` | `tailwind-v4` | `tailwind-v3` | `css`).
- **Matching an existing site**: Call `extract_style` with `url`, optional `viewport` (`desktop` | `mobile`), and `projectDir` / `format`.
- Drop the returned `tokenSnippet` directly into the project stylesheet or Tailwind config. Follow every rule in `implementationRules` or `styleContract`.

## Step 2: Establish Layout Structure
- Call `get_layout` with `pageType` (`landing`, `saas`, `docs`, `portfolio`, `ecommerce`, `dashboard`) and optional `density`.
- Start from `tailwindSkeleton` and honor `aboveTheFoldRule` and `avoid` constraints.

## Step 3: Build with Discipline
- Use the chosen palette tokens (`--bg`, `--surface`, `--ink`, `--muted`, `--border`, `--accent`) and declared fonts.
- Keep all interactive targets >= 40x40px (WCAG 2.2 minimum 24x24px).
- Preserve visible keyboard focus rings (`:focus-visible`), sequential heading levels (`h1 -> h2 -> h3`), `alt` text on non-decorative images, and `aria-label` on icon-only buttons.

## Step 4: Audit and Close the Loop
- Call `check_ui` against the live local URL (or built HTML) with `styleId` set to the chosen style ID.
- Audit across breakpoints (`desktop`, `tablet`, `mobile`) when layout responsiveness matters.
- Apply each issue's `suggestedFix`, then re-run `check_ui` on the same URL.
- Inspect the returned `diff` (`scoreDelta`, `fixedCount`, `newRegressions`) and repeat until:
  - `score >= 95`
  - `summary.errors === 0`
  - `diff.newRegressions.length === 0`

## CLI Equivalent (No MCP Required)
```bash
npx -y @levanbuachidze/art-director --extract <url> --json --compact
npx -y @levanbuachidze/art-director --check <url> --style obsidian-craft --json --compact
```
