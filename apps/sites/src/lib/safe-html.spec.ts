import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { safeHttpUrl } from "@/templates/shared/whatsapp-href";
import { SafePageHtml } from "./safe-html";

describe("SafePageHtml (step 11.2.3b & 11.8)", () => {
  it("renders allow-listed tags and safe links cleanly", () => {
    const html = renderToStaticMarkup(
      SafePageHtml({
        html: '<h2>About</h2><p>Hello <strong>world</strong> &amp; <a href="https://example.com">site</a>.</p><ul><li>Item 1</li></ul>',
      }),
    );
    expect(html).toContain("<h2");
    expect(html).toContain('<strong class="font-semibold">world</strong>');
    expect(html).toContain("Hello ");
    expect(html).toContain(" &amp; ");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
    expect(html).toContain("<li>Item 1</li>");
  });

  it("drops script/style blocks, disallowed tags, and unsafe javascript: URLs", () => {
    const html = renderToStaticMarkup(
      SafePageHtml({
        html: '<script>alert(1)</script><p><img src=x onerror=alert(2)><a href="javascript:alert(3)">click</a></p>',
      }),
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("alert(1)");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("click");
  });

  it("hardens against whitespace closing script tags, data-href spoofing, uppercase schemes, and deep nesting", () => {
    const html = renderToStaticMarkup(
      SafePageHtml({
        html: '<script>evil()</script ><p><a data-href="https://ok.example" href="javascript:bad()">no</a> <a href="HTTPS://GOOD.EXAMPLE/path">yes</a></p>',
      }),
    );
    expect(html).not.toContain("evil()");
    expect(html).not.toContain("ok.example");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="HTTPS://GOOD.EXAMPLE/path"');

    const deep = "<p>".repeat(80) + "inner" + "</p>".repeat(80);
    const renderedDeep = renderToStaticMarkup(SafePageHtml({ html: deep }));
    expect(renderedDeep).toContain("inner");
  });

  it("validates http(s) social URLs with safeHttpUrl", () => {
    expect(safeHttpUrl("https://youtube.com/@itqan")).toBe("https://youtube.com/@itqan");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(safeHttpUrl("//evil.example")).toBeNull();
    expect(safeHttpUrl("")).toBeNull();
  });
});
