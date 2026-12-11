// Defense-in-depth renderer for API-sanitized page HTML (apps/api/src/settings/page-html.ts).
// Parses only the 12 allow-listed tags and safe href schemes into React nodes — no dangerouslySetInnerHTML.
import type { ReactNode } from "react";

const ALLOWED_TAGS = new Set(["p", "br", "strong", "em", "u", "h2", "h3", "ul", "ol", "li", "blockquote", "a"]);
const SAFE_HREF_RE = /^(?:https?:\/\/|mailto:)/i;

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&nbsp;": " ",
};

function decodeEntities(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|nbsp|#39|#x27);/gi, (m) => ENTITIES[m.toLowerCase()] ?? m);
}

type NodeFrame = {
  tag: string;
  href?: string;
  children: ReactNode[];
};

const MAX_NESTING_DEPTH = 32;
const TOKEN_RE = /<\/?([a-z0-9]+)([^>]*)>|([^<]+)/gi;
const HREF_ATTR_RE = /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

function renderElement(frame: NodeFrame, key: number): ReactNode {
  const { tag, href, children } = frame;
  switch (tag) {
    case "h2":
      return (
        <h2 key={key} className="mt-6 font-display text-[22px] font-semibold text-primary first:mt-0">
          {children}
        </h2>
      );
    case "h3":
      return (
        <h3 key={key} className="mt-5 font-display text-[18px] font-semibold text-foreground first:mt-0">
          {children}
        </h3>
      );
    case "p":
      return (
        <p key={key} className="text-[16px] leading-[28px] text-foreground">
          {children}
        </p>
      );
    case "ul":
      return (
        <ul key={key} className="list-disc space-y-1.5 ps-6 text-[16px] leading-[28px] text-foreground">
          {children}
        </ul>
      );
    case "ol":
      return (
        <ol key={key} className="list-decimal space-y-1.5 ps-6 text-[16px] leading-[28px] text-foreground">
          {children}
        </ol>
      );
    case "li":
      return <li key={key}>{children}</li>;
    case "blockquote":
      return (
        <blockquote key={key} className="border-s-4 border-accent bg-surface-low px-4 py-3 text-muted-foreground">
          {children}
        </blockquote>
      );
    case "strong":
      return <strong key={key} className="font-semibold">{children}</strong>;
    case "em":
      return <em key={key}>{children}</em>;
    case "u":
      return <u key={key}>{children}</u>;
    case "a":
      if (href && SAFE_HREF_RE.test(href)) {
        return (
          <a
            key={key}
            href={href}
            target={/^https?:\/\//i.test(href) ? "_blank" : undefined}
            rel="noopener noreferrer nofollow"
            className="text-primary underline decoration-accent/60 underline-offset-4 hover:decoration-accent"
          >
            {children}
          </a>
        );
      }
      return <span key={key}>{children}</span>;
    default:
      return <span key={key}>{children}</span>;
  }
}

export function SafePageHtml({ html }: { html: string }) {
  const root: NodeFrame = { tag: "root", children: [] };
  const stack: NodeFrame[] = [root];
  let keyCounter = 0;

  // Strip dangerous script/style blocks completely before tokenizing.
  const stripped = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");

  for (const match of stripped.matchAll(TOKEN_RE)) {
    const raw = match[0];
    const tagName = match[1]?.toLowerCase();
    const attrs = match[2] ?? "";
    const text = match[3];
    const current = stack[stack.length - 1]!;

    if (text !== undefined) {
      const decoded = decodeEntities(text);
      if (decoded) current.children.push(decoded);
      continue;
    }

    if (!tagName || !ALLOWED_TAGS.has(tagName)) continue;

    if (raw.startsWith("</")) {
      if (stack.length > 1 && current.tag === tagName) {
        const closed = stack.pop()!;
        stack[stack.length - 1]!.children.push(renderElement(closed, ++keyCounter));
      }
      continue;
    }

    if (tagName === "br") {
      current.children.push(<br key={++keyCounter} />);
      continue;
    }

    let href: string | undefined;
    if (tagName === "a") {
      const hm = HREF_ATTR_RE.exec(attrs);
      const rawHref = (hm?.[1] ?? hm?.[2] ?? hm?.[3] ?? "").trim();
      if (SAFE_HREF_RE.test(rawHref)) href = decodeEntities(rawHref);
    }

    const frame: NodeFrame = { tag: tagName, href, children: [] };
    if (raw.endsWith("/>") || stack.length >= MAX_NESTING_DEPTH) {
      current.children.push(renderElement(frame, ++keyCounter));
    } else {
      stack.push(frame);
    }
  }

  while (stack.length > 1) {
    const unclosed = stack.pop()!;
    stack[stack.length - 1]!.children.push(renderElement(unclosed, ++keyCounter));
  }

  return <div className="space-y-4">{root.children}</div>;
}
