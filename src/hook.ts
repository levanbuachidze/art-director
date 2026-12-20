import { readFileSync } from "node:fs";

interface HookEvent {
  tool_name?: string;
  tool_input?: { file_path?: string; content?: string; new_string?: string };
}

const rules = [
  ["copy", /\b(?:everything you need to|unleash (?:the (?:full )?power|your potential)|built to keep|scale effortlessly|zero friction|no surprise bills|start building today)\b/i, "Describe an actual outcome or constraint."],
  ["placeholder", /(?:lorem ipsum|placehold(?:er)?\.co(?:m)?\/|picsum\.photos\/|via\.placeholder\.com|dummyimage\.com|Maya Chen|Northstar Logistics)/i, "Use real content or omit the placeholder."],
  ["placebo", /\bhref\s*=\s*\{?\s*["']\s*(?:#|javascript:\s*void\s*\(\s*0\s*\);?)\s*["']|\bon(?:click|submit|change)\s*=\s*(?:["']\s*["']|\{\s*(?:\([^)]*\)|\w+)\s*=>\s*(?:\{\s*\}|null|undefined|void 0|alert\(["'](?:todo|coming soon)["']\))\s*\})/i, "Wire the control to a destination or a working handler."],
  ["habit", /(?:tracking-\[-0\.(?:0[4-9]|[1-9])\d*em\]|letter-spacing:\s*-0\.(?:0[4-9]|[1-9])\d*em|(?:animate-pulse|animate-bounce)[^"'<>]{0,90}animate-(?:ping|spin)|\bTwo \w+\. One \w+\.)/i, "Review tight tracking, stacked motion or repeated slogan cadence."],
] as const;

export function scanHook(event: HookEvent): string[] {
  const { tool_input: input, tool_name: tool } = event;
  if (!input || (tool && tool !== "Write" && tool !== "Edit")) return [];
  if (input.file_path != null && typeof input.file_path !== "string") return [];
  const path = (input.file_path ?? "").replaceAll("\\", "/");
  if (path && (!/\.(html?|jsx?|tsx?|vue|svelte|astro|mdx|css|scss)$/i.test(path) ||
    /(?:^|\/)(?:tests?|__tests__|fixtures?|stories|docs|dist|node_modules|vendor|examples?)\/|\.(?:spec|stories|test|min|generated)\./i.test(path))) return [];
  const text = input.new_string ?? input.content;
  if (typeof text !== "string") return [];
  const source = text.replace(/^.*art-director-ignore.*$/gm, "").replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .split(/\r?\n/).filter(line => !/^\s*\/\//.test(line)).join("\n");
  return rules.filter(([, pattern]) => pattern.test(source)).map(([tag, , advice]) => "[" + tag + "] " + advice);
}

export function runHook(): number {
  let event: HookEvent;
  try { event = JSON.parse(readFileSync(0, "utf8")); }
  catch { return 0; }
  const issues = scanHook(event ?? {});
  if (!issues.length) return 0;
  process.stderr.write("art-director\n" + issues.join("\n") + "\n");
  return 2;
}
