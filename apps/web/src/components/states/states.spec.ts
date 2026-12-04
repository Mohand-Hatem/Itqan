import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { LibraryBig } from "lucide-react";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";
import { intlLocale } from "@/i18n/locales";
import type { ShellData } from "@/lib/shell-data";
import { ShellDataProvider } from "../shell/shell-context";
import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";
import { computePermissions } from "@itqan/shared";
import type { ErrorKind } from "./board-art";

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));

const data: ShellData = {
  academy: { name: "أكاديمية النور", logoUrl: null },
  person: { name: "منى علي", email: "mona@example.com", role: "assistant" },
  permissions: computePermissions(false, "assistant"),
};

const render = (locale: "ar" | "en", kind: ErrorKind, shell: ShellData | null = data) =>
  renderToStaticMarkup(
    h(
      NextIntlClientProvider,
      { locale: intlLocale(locale), messages: locale === "ar" ? ar : en, timeZone: "Africa/Cairo", onError: (e) => { throw e; } },
      h(ShellDataProvider, { value: shell }, h(ErrorState, { kind })),
    ),
  );

describe("ErrorState (step 3.7, error.html)", () => {
  it.each(["ar", "en"] as const)("renders every kind in %s with no missing message", (locale) => {
    for (const kind of [404, 403, 500] as const) expect(render(locale, kind)).toContain(`<h2 id=`);
  });

  it("writes the error code in the reader's digits", () => {
    expect(render("ar", 404)).toContain("خطأ ٤٠٤");
    expect(render("en", 500)).toContain("Error 500");
  });

  it("names the signed-in assistant and academy on the 403, and nobody outside the shell", () => {
    expect(render("ar", 403)).toContain("منى علي · مساعد في أكاديمية النور");
    expect(render("en", 403)).toContain("منى علي · Assistant at أكاديمية النور");
    expect(render("ar", 403, null)).not.toContain("منى علي");
  });

  it("offers Try again only on the 500 and Go back only on 404 and 403", () => {
    expect(render("en", 500)).toContain("Try again");
    expect(render("en", 500)).not.toContain("Go back");
    expect(render("en", 404)).toContain("Go back");
    expect(render("en", 403)).not.toContain("Try again");
  });

  it("never mentions the search, which is not built", () => {
    expect(render("en", 404)).not.toMatch(/search/i);
    expect(render("ar", 404)).not.toContain("البحث");
  });
});

describe("EmptyState", () => {
  it("shows the title, the text and the action", () => {
    const html = renderToStaticMarkup(
      h(EmptyState, { icon: LibraryBig, title: "No courses yet", action: h("a", { href: "/courses" }, "Create") }, "Start with one."),
    );
    expect(html).toContain("No courses yet");
    expect(html).toContain("<p");
    expect(html).toContain('href="/courses"');
  });
});
