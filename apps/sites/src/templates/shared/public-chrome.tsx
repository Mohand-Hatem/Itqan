"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PublicSettingsResponse } from "@itqan/shared";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageSwitch } from "@/components/ui/language-switch";
import type { Locale } from "@/i18n/locales";
import type { TemplateId } from "@/templates/registry";
import { safeHttpUrl, whatsappHref } from "./whatsapp-href";

function AlAwalMark({ dark = false, size = 40 }: { dark?: boolean; size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        width="128"
        height="128"
        rx="28"
        fill={dark ? "var(--site-board-deep)" : "var(--site-primary)"}
      />
      <path d="M26 102H102" stroke="#3C6470" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path
        d="M38 66C55 63 68 50 75 32V102"
        stroke="#FAF8F5"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="75" cy="30" r="10" fill="var(--site-accent)" />
    </svg>
  );
}

function BrandLogo({
  site,
  template,
  dark = false,
}: {
  site: PublicSettingsResponse;
  template: TemplateId;
  dark?: boolean;
}) {
  if (site.branding.logoUrl) {
    return (
      <img
        src={site.branding.logoUrl}
        alt=""
        width={dark ? 36 : 40}
        height={dark ? 36 : 40}
        className="size-10 shrink-0 rounded-lg border border-border/40 bg-surface object-contain p-0.5"
      />
    );
  }
  if (template === "al-awal") {
    return <AlAwalMark dark={dark} size={dark ? 36 : 40} />;
  }
  return (
    <span
      aria-hidden="true"
      className={
        dark
          ? "flex size-9 shrink-0 items-center justify-center rounded-lg bg-board-deep border border-board-border font-display text-base font-bold text-on-primary"
          : "flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary font-display text-lg font-bold text-on-primary"
      }
    >
      {site.name.slice(0, 1)}
    </span>
  );
}

export function PublicHeader({
  site,
  locale,
  template,
}: {
  site: PublicSettingsResponse;
  locale: Locale;
  template: TemplateId;
}) {
  const pathname = usePathname();
  const tCommon = useTranslations("common");
  const tPublic = useTranslations("public");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const aboutLabel = template === "al-awal" ? tPublic("navAbout") : tPublic("navAboutClassic");
  const navItems = [
    { href: "/", label: tPublic("navHome") },
    { href: "/about", label: aboutLabel },
    { href: "/how-it-works", label: tPublic("navHow") },
  ];

  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-md"
          onClick={() => setMenuOpen(false)}
        >
          <BrandLogo site={site} template={template} />
          <span className="font-display text-[18px] leading-[28px] font-semibold text-primary sm:text-[20px]">
            <bdi>{site.name}</bdi>
          </span>
        </Link>

        <nav aria-label={tCommon("mainNav")} className="hidden items-center gap-6 lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item.href) ? "page" : undefined}
              className="relative inline-flex min-h-[44px] items-center text-[14px] font-medium text-muted-foreground transition-colors duration-150 hover:text-primary after:absolute after:inset-x-0 after:bottom-[8px] after:h-0.5 after:scale-x-0 after:rounded-full after:bg-accent after:transition-transform after:duration-200 hover:after:scale-x-100 aria-[current=page]:text-primary aria-[current=page]:after:scale-x-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitch locale={locale} className="hidden sm:inline-flex" />
          <Link
            href="/redeem"
            className="hidden min-h-[44px] items-center justify-center rounded-md border border-control-border bg-surface px-4 text-[14px] font-medium text-primary transition-colors duration-150 hover:bg-surface-low active:translate-y-px sm:inline-flex"
          >
            {tCommon("activateCode")}
          </Link>
          <Link
            href="/login"
            className="hidden min-h-[44px] items-center justify-center rounded-md bg-primary px-4 text-[14px] font-medium text-on-primary transition-colors duration-150 hover:bg-primary-hover active:translate-y-px sm:inline-flex"
          >
            {tCommon("signIn")}
          </Link>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="public-menu-sheet"
            aria-label={menuOpen ? tCommon("closeMenu") : tCommon("menu")}
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md border border-control-border text-primary transition-colors duration-150 hover:bg-surface-low lg:hidden"
          >
            {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div
          id="public-menu-sheet"
          className="absolute inset-x-0 top-full h-[calc(100dvh-76px)] overflow-y-auto border-t border-border bg-surface lg:hidden"
        >
          <nav
            className="mx-auto flex max-w-[1200px] flex-col gap-1 px-4 py-6 sm:px-6"
            aria-label={tCommon("menu")}
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrent(item.href) ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[48px] items-center rounded-md px-4 font-display text-[18px] font-semibold text-foreground hover:bg-surface-low aria-[current=page]:bg-surface-low aria-[current=page]:text-primary"
              >
                {item.label}
              </Link>
            ))}
            {template === "al-awal" ? (
              <Link
                href="/#faq"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[48px] items-center rounded-md px-4 font-display text-[18px] font-semibold text-foreground hover:bg-surface-low"
              >
                {tPublic("navFaq")}
              </Link>
            ) : null}
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-4">
              <Link
                href="/redeem"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[48px] items-center justify-center rounded-md border border-control-border bg-surface text-[15px] font-medium text-primary"
              >
                {tCommon("activateCode")}
              </Link>
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[48px] items-center justify-center rounded-md bg-primary text-[15px] font-medium text-on-primary"
              >
                {tCommon("signIn")}
              </Link>
            </div>
            <div className="pt-3 sm:hidden">
              <LanguageSwitch locale={locale} className="w-full justify-center" />
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function PublicFooter({
  site,
  template,
}: {
  site: PublicSettingsResponse;
  template: TemplateId;
}) {
  const tCommon = useTranslations("common");
  const tPublic = useTranslations("public");
  const tAlAwal = useTranslations("alAwal");
  const tClassic = useTranslations("classic");

  const aboutLabel = template === "al-awal" ? tPublic("navAbout") : tPublic("navAboutClassic");
  const tagline =
    template === "al-awal" ? tAlAwal("tagline") : site.hero.subtitle || tClassic("heroFallbackSubtitle");
  const showWhatsapp = template === "al-awal" || Boolean(site.contact.whatsapp);
  const waUrl = whatsappHref(site.contact.whatsapp, tCommon("whatsappDefaultMessage"));
  const socialEntries = Object.entries(site.social).flatMap(([network, url]) => {
    const safe = safeHttpUrl(url);
    return safe ? ([[network, safe]] as [string, string][]) : [];
  });
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-board-border bg-primary text-on-primary">
      <div className="mx-auto grid max-w-[1200px] grid-cols-2 items-start gap-x-6 gap-y-10 px-4 py-10 sm:px-6 md:grid-cols-4">
        <div className="col-span-2 flex flex-col gap-2.5 md:col-span-1">
          <Link href="/" className="flex items-center gap-2.5 self-start rounded-md">
            <BrandLogo site={site} template={template} dark />
            <span className="font-display text-[20px] font-semibold text-on-primary">
              <bdi>{site.name}</bdi>
            </span>
          </Link>
          <p className="max-w-[34ch] text-[15px] leading-[25px] text-on-primary/80">
            <bdi>{tagline}</bdi>
          </p>
        </div>

        <nav className="flex flex-col" aria-label={tPublic("footerPages")}>
          <span className="mb-1 text-[14px] font-medium text-accent-on-board">{tPublic("footerPages")}</span>
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
          >
            {tPublic("navHome")}
          </Link>
          <Link
            href="/about"
            className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
          >
            {aboutLabel}
          </Link>
          <Link
            href="/how-it-works"
            className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
          >
            {tPublic("navHow")}
          </Link>
          {template === "al-awal" ? (
            <Link
              href="/#faq"
              className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
            >
              {tPublic("navFaq")}
            </Link>
          ) : null}
        </nav>

        <nav className="flex flex-col" aria-label={tPublic("footerAccount")}>
          <span className="mb-1 text-[14px] font-medium text-accent-on-board">{tPublic("footerAccount")}</span>
          <Link
            href="/login"
            className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
          >
            {tCommon("signIn")}
          </Link>
          <Link
            href="/redeem"
            className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
          >
            {tCommon("activateCode")}
          </Link>
          <Link
            href="/forgot-password"
            className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
          >
            {tPublic("forgotPassword")}
          </Link>
          <Link
            href="/support"
            className="inline-flex min-h-[40px] items-center text-[15px] text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline"
          >
            {tPublic("support")}
          </Link>
        </nav>

        <div className="col-span-2 flex flex-col gap-2.5 md:col-span-1">
          <span className="text-[14px] font-medium text-accent-on-board">{tPublic("footerContact")}</span>
          {showWhatsapp ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-md border border-board-border bg-board-deep px-4 text-[15px] font-medium text-on-primary transition-colors duration-150 hover:border-accent-on-board/60"
            >
              <img src="/templates/al-awal/whatsapp.svg" width={20} height={20} alt="" />
              <span>{tCommon("whatsappCta")}</span>
            </a>
          ) : null}
          {site.contact.email ? (
            <a
              href={`mailto:${site.contact.email}`}
              dir="ltr"
              className="self-start font-code text-[14px] text-on-primary/90 underline-offset-4 hover:underline"
            >
              {site.contact.email}
            </a>
          ) : null}
          {site.contact.phone ? (
            <span dir="ltr" className="self-start font-code text-[14px] text-on-primary/85">
              {site.contact.phone}
            </span>
          ) : null}
          {socialEntries.length > 0 ? (
            <div className="flex flex-wrap gap-3 pt-1">
              {socialEntries.map(([network, url]) => (
                <a
                  key={network}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[13px] capitalize text-on-primary/80 underline-offset-4 hover:text-on-primary hover:underline"
                >
                  {network}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="border-t border-board-border">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-[13px] text-on-primary/75 sm:px-6">
          <span>{tPublic("copyright", { year: String(year), name: site.name })}</span>
          <nav aria-label={tPublic("footerLegal")} className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="hover:text-on-primary hover:underline underline-offset-4">
              {tPublic("privacy")}
            </Link>
            <Link href="/terms" className="hover:text-on-primary hover:underline underline-offset-4">
              {tPublic("terms")}
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
