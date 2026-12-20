# art-director

[![npm](https://img.shields.io/npm/v/%40levanbuachidze%2Fart-director?style=flat-square&color=111214&label=npm)](https://www.npmjs.com/package/@levanbuachidze/art-director)
[![license](https://img.shields.io/badge/license-MIT-111214?style=flat-square)](./LICENSE)

MCP server and CLI that gives AI coding agents consistent UI tokens, component primitives, and a Playwright browser audit. Catches visual bugs, broken interactions, and unfinished metadata before you ship.

![art-director showcase](./assets/showcase.png)

## Setup

Install Chromium once for Playwright audits, then run the MCP server over stdio:

```bash
npx playwright install chromium
npx -y @levanbuachidze/art-director@latest
```

<details>
<summary>Claude Code</summary>

```bash
claude mcp add art-director -- npx -y @levanbuachidze/art-director@latest
```

</details>

<details>
<summary>Cursor (<code>.cursor/mcp.json</code>)</summary>

```json
{ "mcpServers": { "art-director": { "command": "npx", "args": ["-y", "@levanbuachidze/art-director@latest"] } } }
```

</details>

<details>
<summary>Antigravity (MCP config JSON)</summary>

```json
{ "mcpServers": { "art-director": { "command": "npx", "args": ["-y", "@levanbuachidze/art-director@latest"] } } }
```

</details>

<details>
<summary>Codex (<code>~/.codex/config.toml</code>)</summary>

```toml
[mcp_servers.art-director]
command = "npx"
args = ["-y", "@levanbuachidze/art-director@latest"]
```

</details>

<details>
<summary>Windsurf (<code>~/.codeium/windsurf/mcp_config.json</code>)</summary>

```json
{ "mcpServers": { "art-director": { "command": "npx", "args": ["-y", "@levanbuachidze/art-director@latest"] } } }
```

</details>

## MCP tools

| Tool | Description |
| :--- | :--- |
| `pick_style` | Returns a deterministic palette, typography, button CSS, and Tailwind or CSS variables for a product query. |
| `get_layout` | Returns a page wireframe, Tailwind HTML skeleton, and section rules for a target page type. |
| `get_craft_kit` | Routes a query to 3 or 4 matching UI libraries, install commands, and copy-ready React/TSX components. |
| `extract_style` | Reads computed styles from a live URL or local HTML file and emits matching design tokens. |
| `check_ui` | Audits a rendered page in headless Chromium for layout, contrast, accessibility, and interactive defects. |

## Browser audit

```text
$ npx -y @levanbuachidze/art-director --check http://localhost:5173 --compact
Technical Hygiene: 72/100 (HYGIENE FAIL) (1E/3W) http://localhost:5173
- [E:overflow] #pricing-table: Element overflows viewport horizontally by 64px -> Set max-width: 100%; width: auto;
- [W:ux-integrity] #export-btn: Placebo/no-op button: clicking #export-btn produced zero DOM, state, scroll, or dialog change -> Wire #export-btn to a real action or remove it.
- [W:ux-integrity] nav a: Keyboard :focus-visible ring is suppressed on nav a -> Add :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
- [W:contrast] .muted-copy: Low text contrast (3.21:1 over #FAF9F6, requires >= 4.5:1) -> Set color: #5A5E66;
```

What `check_ui` inspects across desktop (`1440x900`), tablet (`768x1024`), and mobile (`390x844`):

- Layout, alpha-composited WCAG contrast, overflow, overlaps, typography scale, and small-text tracking.
- Live interaction probes for dead `href="#"` links, no-op buttons, modals that ignore `Escape`, and stripped `:focus-visible` outlines.
- Mobile framing, navigation access, clipped text, unreadable miniature inline SVG labels, and repeated section images.
- Basic shipping metadata including custom `<title>`, favicon (flags `vite.svg` and starter defaults), and OpenGraph tags.

Checked against `https://linear.app`, `check_ui` scores `82/100` with `0` errors.

## CLI

```bash
npx -y @levanbuachidze/art-director@latest --check http://localhost:5173 --compact
npx -y @levanbuachidze/art-director@latest --craft-kit "SaaS analytics dashboard" --json
npx -y @levanbuachidze/art-director@latest --extract https://example.com --format auto --dir .
npx -y @levanbuachidze/art-director@latest --init --target all
```

## License

MIT
