import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type InitTarget = "claude" | "codex" | "antigravity" | "all";

export interface InitAction {
  path: string;
  action: "create" | "append" | "skip";
  reason: string;
}

export interface InitResult {
  target: InitTarget;
  projectDir: string;
  dryRun: boolean;
  actions: InitAction[];
  mcpHint: string;
}

const MARKER_START = "<!-- art-director:start -->";
const MARKER_END = "<!-- art-director:end -->";

const POINTER_BLOCK = [
  "",
  MARKER_START,
  "## UI & Design Direction (`art-director`)",
  "Before building or redesigning any web UI, follow the `art-director` skill:",
  "1. Call `pick_style` (or `extract_style` for reference URLs) to lock design tokens.",
  "2. Call `get_layout` to start from an anti-cliche grid skeleton.",
  "3. After rendering, call `check_ui` with `styleId` and fix issues until score >= 95 and 0 errors.",
  MARKER_END,
  "",
].join("\n");

const bundledSkillUrl = new URL("../SKILL.md", import.meta.url);

function loadBundledSkill(): string {
  return readFileSync(bundledSkillUrl, "utf8");
}

function planSkillFile(absPath: string, content: string, dryRun: boolean): InitAction {
  if (existsSync(absPath)) {
    const existing = readFileSync(absPath, "utf8");
    if (existing.trim() === content.trim()) {
      return { path: absPath, action: "skip", reason: "already up to date" };
    }
    return { path: absPath, action: "skip", reason: "existing custom SKILL.md preserved" };
  }

  if (!dryRun) {
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, content, "utf8");
  }
  return { path: absPath, action: "create", reason: "installed art-director SKILL.md" };
}

function planPointerAppend(absPath: string, dryRun: boolean): InitAction {
  if (!existsSync(absPath)) {
    if (!dryRun) {
      mkdirSync(dirname(absPath), { recursive: true });
      writeFileSync(absPath, `${POINTER_BLOCK.trimStart()}`, "utf8");
    }
    return { path: absPath, action: "create", reason: "created with art-director workflow pointer" };
  }

  const existing = readFileSync(absPath, "utf8");
  if (existing.includes(MARKER_START)) {
    return { path: absPath, action: "skip", reason: "art-director pointer already present" };
  }

  if (!dryRun) {
    const sep = existing.endsWith("\n") ? "" : "\n";
    writeFileSync(absPath, `${existing}${sep}${POINTER_BLOCK}`, "utf8");
  }
  return { path: absPath, action: "append", reason: "appended art-director workflow pointer" };
}

export function runInit(options: {
  target?: InitTarget;
  projectDir?: string;
  dryRun?: boolean;
}): InitResult {
  const target: InitTarget = options.target ?? "all";
  const projectDir = resolve(options.projectDir ?? process.cwd());
  const dryRun = options.dryRun ?? false;
  const skillContent = loadBundledSkill();
  const actions: InitAction[] = [];

  if (target === "claude" || target === "all") {
    actions.push(
      planSkillFile(resolve(projectDir, ".claude/skills/art-director/SKILL.md"), skillContent, dryRun),
    );
    if (target === "claude" || existsSync(resolve(projectDir, "CLAUDE.md"))) {
      actions.push(planPointerAppend(resolve(projectDir, "CLAUDE.md"), dryRun));
    }
  }

  if (target === "codex" || target === "antigravity" || target === "all") {
    actions.push(
      planSkillFile(resolve(projectDir, ".agents/skills/art-director/SKILL.md"), skillContent, dryRun),
    );
    if (target === "codex" || existsSync(resolve(projectDir, "AGENTS.md"))) {
      actions.push(planPointerAppend(resolve(projectDir, "AGENTS.md"), dryRun));
    }
  }

  const mcpHint =
    target === "claude"
      ? "claude mcp add art-director -- npx -y @levanbuachidze/art-director"
      : target === "codex"
        ? '[mcp_servers.art-director]\ncommand = "npx"\nargs = ["-y", "@levanbuachidze/art-director"]'
        : '{"mcpServers":{"art-director":{"command":"npx","args":["-y","@levanbuachidze/art-director"]}}}';

  return {
    target,
    projectDir,
    dryRun,
    actions,
    mcpHint,
  };
}
