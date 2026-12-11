// Step 11.2.3a: apps/sites CSS tokens match docs/11-design.md §12.2 and every @theme var resolves.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");
const doc = readFileSync(join(__dirname, "../../../../docs/11-design.md"), "utf8");

function rootTokens(): Map<string, string> {
  const block = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.trim());
  return out;
}

function docSiteColorTokens(): Map<string, string> {
  const section = /^### 12\.2 Tokens\b([\s\S]*?)^### 12\.3\b/m.exec(doc)?.[1] ?? "";
  const out = new Map<string, string>();
  for (const line of section.split(/\r?\n/)) {
    if (!line.startsWith("|")) continue;
    const cols = line.split("|").map((c) => c.trim());
    const names = [...(cols[1] ?? "").matchAll(/`(--site-[a-z0-9-]+)`/g)].map((m) => m[1]!);
    const values = [...(cols[2] ?? "").matchAll(/`(#[0-9a-fA-F]{6})`/g)].map((m) => m[1]!);
    if (names.length > 0 && names.length === values.length) {
      names.forEach((n, i) => out.set(n, values[i]!));
    }
  }
  return out;
}

describe("apps/sites design tokens (docs/11-design.md §12.2)", () => {
  const fromDoc = docSiteColorTokens();
  const fromCss = rootTokens();

  it("matches every --site-* color token documented in §12.2", () => {
    expect(fromDoc.size).toBe(23);
    for (const [name, expected] of fromDoc) {
      expect(fromCss.get(name)?.toUpperCase(), name).toBe(expected.toUpperCase());
    }
  });

  it("maps every Tailwind @theme variable to an existing :root token", () => {
    const theme = /@theme inline\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    const refs = [...theme.matchAll(/:\s*var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]!);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) expect(fromCss.has(ref), ref).toBe(true);
  });
});
