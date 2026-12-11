// Step 3.2: the CSS tokens must match docs/11-design.md §3 exactly, in both directions.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");
const doc = readFileSync(join(__dirname, "../../../../docs/11-design.md"), "utf8");

// Compare values without spaces or case: the doc writes rgba(122,82,0,.32), the CSS rgba(122, 82, 0, .32).
const norm = (v: string) => v.replace(/\s+/g, "").toLowerCase();

function docTokens(): Map<string, string> {
  // Only §3 (dashboard tokens); §12 documents apps/sites tokens in its own table.
  const section = /^## 3\. Tokens\b([\s\S]*?)^## 4\./m.exec(doc)?.[1] ?? "";
  const out = new Map<string, string>();
  for (const line of section.split(/\r?\n/)) {
    const m = /^\|\s*`(--[a-z0-9-]+)`\s*\|\s*([^|]+?)\s*\|/.exec(line);
    if (!m) continue;
    const cell = m[2]!;
    const ticked = /^`([^`]+)`/.exec(cell);
    out.set(m[1]!, ticked ? ticked[1]! : cell.split(/\s\(|;/)[0]!.trim());
  }
  return out;
}

function rootTokens(): Map<string, string> {
  const block = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.trim());
  return out;
}

describe("design tokens (docs/11-design.md §3)", () => {
  const fromDoc = docTokens();
  const fromCss = rootTokens();

  it("finds the tokens in both files", () => {
    expect(fromDoc.size).toBe(26); // 16 colours, 3 fonts, 3 radii, 2 shadows, 2 easings
    expect([...fromCss.keys()].sort()).toEqual([...fromDoc.keys()].sort());
  });

  it("gives every token the value written in the doc", () => {
    for (const [name, value] of fromDoc) {
      const actual = fromCss.get(name)!;
      // Font tokens: the doc names the family; the CSS puts the next/font variable first and adds fallbacks.
      const family = actual.replace(/^var\([^)]*\),\s*/, "").split(",")[0]!.replace(/'/g, "");
      const compared = name.startsWith("--f-") ? family : actual;
      expect(norm(compared), name).toBe(norm(value));
    }
  });

  it("maps every Tailwind theme name to an existing token", () => {
    const theme = /@theme inline\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    const refs = [...theme.matchAll(/:\s*var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]!);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) expect(fromCss.has(ref), ref).toBe(true);
  });
});
