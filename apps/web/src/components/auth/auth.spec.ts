// Step 4.5: the staff sign-in, forgot-password and reset-password cards in both languages.
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";
import { intlLocale } from "@/i18n/locales";
import type { Banner } from "@/lib/sign-in";
import { AuthBanner } from "./auth-banner";
import { newPasswordSchema, PasswordRules } from "./fields";
import { ForgotForm } from "./forgot-form";
import { LoginForm } from "./login-form";
import { ResetForm } from "./reset-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }) }));

const render = (locale: "ar" | "en", el: ReactElement) =>
  renderToStaticMarkup(
    h(
      NextIntlClientProvider,
      { locale: intlLocale(locale), messages: locale === "ar" ? ar : en, timeZone: "Africa/Cairo", onError: (e) => { throw e; } },
      el,
    ),
  );

const BANNERS: Banner[] = ["wrong", "suspended", "pending", "limited", "paused", "staffOnly", "expired", "revoked", "ok"];

describe("LoginForm (login.html)", () => {
  it.each(["ar", "en"] as const)("renders the sign-in card in %s with every field", (locale) => {
    const html = render(locale, h(LoginForm, { initialBanner: null }));
    expect(html).toContain('id="email"');
    expect(html).toContain('"current-password"');
    expect(html).toContain('href="/forgot-password"');
    expect(html).not.toContain('role="alert"');
  });

  it.each(["ar", "en"] as const)("shows each banner it is sent with in %s", (locale) => {
    const messages = (locale === "ar" ? ar : en).login.banners;
    for (const kind of BANNERS) {
      expect(render(locale, h(LoginForm, { initialBanner: kind }))).toContain(messages[kind].title);
    }
  });

  it("offers to resend the confirmation link and to change a password after a sign-out", () => {
    expect(render("en", h(LoginForm, { initialBanner: "pending" }))).toContain("Send the link again");
    expect(render("en", h(LoginForm, { initialBanner: "revoked" }))).toMatch(/<a[^>]*href="\/forgot-password"[^>]*>Change my password/);
  });
});

describe("AuthBanner", () => {
  it("writes the wait in the reader's digits", () => {
    expect(render("ar", h(AuthBanner, { kind: "limited", seconds: 42 }))).toContain("٤٢");
    expect(render("en", h(AuthBanner, { kind: "limited", seconds: 42 }))).toContain("<b class=\"font-bold tabular-nums\">42</b> seconds");
    expect(render("en", h(AuthBanner, { kind: "limited", seconds: 1 }))).toContain("</b> second,");
    expect(render("ar", h(AuthBanner, { kind: "limited", seconds: 3 }))).toContain("</b> ثوانٍ");
  });

  it("interrupts for refusals and only informs for a session that ended or a welcome", () => {
    expect(render("en", h(AuthBanner, { kind: "wrong" }))).toContain('role="alert"');
    expect(render("en", h(AuthBanner, { kind: "expired" }))).toContain('role="status"');
    expect(render("en", h(AuthBanner, { kind: "ok" }))).toContain('role="status"');
  });
});

describe("ForgotForm and ResetForm (forgot-password.html)", () => {
  it.each(["ar", "en"] as const)("asks for the email in %s, with the way back to sign-in", (locale) => {
    const html = render(locale, h(ForgotForm));
    expect(html).toContain((locale === "ar" ? ar : en).forgot.heading);
    expect(html).toContain('href="/login"');
  });

  it.each(["ar", "en"] as const)("shows the new-password form for a link with a token in %s", (locale) => {
    const html = render(locale, h(ResetForm, { token: "abc" }));
    expect(html).toContain((locale === "ar" ? ar : en).reset.heading);
    expect(html).toContain(locale === "ar" ? "١٢ حرفًا أو أكثر" : "12 characters or more");
  });

  it("says the link no longer works when it has no token", () => {
    const html = render("en", h(ResetForm, { token: null }));
    expect(html).toContain("This link no longer works");
    expect(html).toContain('href="/forgot-password"');
  });
});

describe("new staff password", () => {
  it("needs 12 characters and the same password twice", () => {
    expect(newPasswordSchema.safeParse({ newPassword: "a".repeat(11), repeat: "a".repeat(11) }).success).toBe(false);
    expect(newPasswordSchema.safeParse({ newPassword: "a".repeat(12), repeat: "a".repeat(12) }).success).toBe(true);
    const mismatch = newPasswordSchema.safeParse({ newPassword: "a".repeat(12), repeat: "b".repeat(12) });
    expect(mismatch.error?.issues[0]?.path).toEqual(["repeat"]);
  });

  it("ticks each rule as it is met; letters and numbers is a hint only", () => {
    const ticks = (value: string) => (render("en", h(PasswordRules, { id: "r", value })).match(/data-ok="true"/g) ?? []).length;
    expect(ticks("short")).toBe(0);
    expect(ticks("abcdefghijkl")).toBe(1);
    expect(ticks("abcdefghijk1")).toBe(2);
    expect(ticks("كلمةسرطويلة1")).toBe(2);
    expect(newPasswordSchema.safeParse({ newPassword: "abcdefghijkl", repeat: "abcdefghijkl" }).success).toBe(true);
  });
});
