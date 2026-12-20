import { readFileSync } from "node:fs";

interface RegistryItem {
  name: string;
  title: string;
  description: string;
  dependencies: string[];
  files: { path: string; type: string }[];
}
const root = new URL("../", import.meta.url);
const items: RegistryItem[] = JSON.parse(readFileSync(new URL("registry.json", root), "utf8")).items;
export const blockNames = items.map(item => item.name) as [string, ...string[]];

export function getSectionBlock(name: string) {
  const item = items.find(entry => entry.name === name);
  if (!item) throw new Error("Unknown section. Choose " + blockNames.join(", "));
  return {
    ...item,
    shadcnInstallCmd: "npx shadcn@latest add levanbuachidze/art-director/" + item.name,
    tokenBindings: ["--bg", "--surface", "--ink", "--accent", "--radius"],
    requirements: ["React", "Tailwind CSS"],
    htmlCssGuidance: item.description + " Use the five CSS custom properties on the section or :root. Preserve semantic elements, keyboard access and visible focus.",
    files: item.files.map(file => ({ ...file, content: readFileSync(new URL(file.path, root), "utf8") })),
  };
}
