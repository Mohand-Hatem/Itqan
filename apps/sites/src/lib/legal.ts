// Server-only: reads docs/legal/{privacy-policy,terms}.{ar,en}.md (step 10.5) and parses
// headings, blockquotes, lists, tables, bold, and internal links into typed AST blocks.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Locale } from "@/i18n/locales";

export type LegalDocKind = "privacy" | "terms";

export type InlineRun =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "link"; text: string; href: string };

export type LegalBlock =
  | { type: "h1"; runs: InlineRun[] }
  | { type: "h2"; runs: InlineRun[] }
  | { type: "h3"; runs: InlineRun[] }
  | { type: "p"; runs: InlineRun[] }
  | { type: "quote"; runs: InlineRun[] }
  | { type: "ul"; items: InlineRun[][] }
  | { type: "table"; headers: InlineRun[][]; rows: InlineRun[][][] };

const FILE_MAP: Record<LegalDocKind, string> = {
  privacy: "privacy-policy",
  terms: "terms",
};

function resolveLegalDir(): string {
  const candidates = [
    resolve(process.cwd(), "../../docs/legal"),
    resolve(process.cwd(), "docs/legal"),
  ];
  for (const dir of candidates) {
    if (existsSync(/*turbopackIgnore: true*/ dir)) return dir;
  }
  throw new Error("docs/legal directory not found.");
}

function rewriteHref(href: string): string {
  if (/^privacy-policy\.(ar|en)\.md$/i.test(href)) return "/privacy";
  if (/^terms\.(ar|en)\.md$/i.test(href)) return "/terms";
  if (href.startsWith("//")) return "#";
  return /^(?:https?:\/\/|mailto:|\/)/i.test(href) ? href : "#";
}

export function parseInline(text: string): InlineRun[] {
  const runs: InlineRun[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) runs.push({ type: "text", text: text.slice(last, idx) });
    if (m[1] !== undefined) {
      runs.push({ type: "bold", text: m[1] });
    } else if (m[2] !== undefined && m[3] !== undefined) {
      runs.push({ type: "link", text: m[2], href: rewriteHref(m[3].trim()) });
    }
    last = idx + m[0].length;
  }
  if (last < text.length) runs.push({ type: "text", text: text.slice(last) });
  return runs;
}

export function parseLegalMarkdown(md: string): LegalBlock[] {
  const lines = md.split(/\r?\n/);
  const blocks: LegalBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!.trim();
    if (!line) {
      i++;
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push({ type: "h3", runs: parseInline(line.slice(4).trim()) });
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push({ type: "h2", runs: parseInline(line.slice(3).trim()) });
      i++;
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push({ type: "h1", runs: parseInline(line.slice(2).trim()) });
      i++;
      continue;
    }
    if (line.startsWith("> ")) {
      const parts: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("> ")) {
        parts.push(lines[i]!.trim().slice(2).trim());
        i++;
      }
      blocks.push({ type: "quote", runs: parseInline(parts.join(" ")) });
      continue;
    }
    if (line.startsWith("- ")) {
      const items: InlineRun[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("- ")) {
        items.push(parseInline(lines[i]!.trim().slice(2).trim()));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }
    if (line.startsWith("|") && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1]!.trim())) {
      const splitRow = (row: string) =>
        row
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => parseInline(cell.trim()));
      const headers = splitRow(line);
      i += 2;
      const rows: InlineRun[][][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        rows.push(splitRow(lines[i]!.trim()));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== "" &&
      !lines[i]!.trim().startsWith("#") &&
      !lines[i]!.trim().startsWith("- ") &&
      !lines[i]!.trim().startsWith("> ") &&
      !lines[i]!.trim().startsWith("|")
    ) {
      para.push(lines[i]!.trim());
      i++;
    }
    blocks.push({ type: "p", runs: parseInline(para.join(" ")) });
  }

  return blocks;
}

export function loadLegalDocument(kind: LegalDocKind, locale: Locale): LegalBlock[] {
  const filename = `${FILE_MAP[kind]}.${locale}.md`;
  const filePath = resolve(resolveLegalDir(), filename);
  const content = readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
  return parseLegalMarkdown(content);
}
