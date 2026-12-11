"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MeResponse, PublicSettingsResponse } from "@itqan/shared";
import {
  BookOpen,
  ClipboardCheck,
  ExternalLink,
  HelpCircle,
  LogOut,
  Megaphone,
  User,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { DropdownMenu } from "radix-ui";
import { LanguageSwitch } from "@/components/ui/language-switch";
import type { Locale } from "@/i18n/locales";
import { callApi } from "@/lib/browser-api";
import { useStudentLiveEvents } from "@/lib/live";
import { disableBrowserPush } from "@/lib/push";
import { useStudentMe } from "@/lib/use-me";
import { BellMenu } from "./bell-menu";

export function StudentShell({
  initialMe,
  site,
  locale,
  children,
}: {
  initialMe: MeResponse;
  site: PublicSettingsResponse;
  locale: Locale;
  children: React.ReactNode;
}) {
  const me = useStudentMe(initialMe);
  useStudentLiveEvents();

  const pathname = usePathname();
  const t = useTranslations("studentShell");

  const navItems = [
    { href: "/learn", label: t("navCourses"), icon: BookOpen, exact: true },
    { href: "/learn/exams", label: t("navExams"), icon: ClipboardCheck, exact: false },
    { href: "/learn/announcements", label: t("navAnnouncements"), icon: Megaphone, exact: false },
    { href: "/learn/support", label: t("navSupport"), icon: HelpCircle, exact: false },
  ];

  const isCurrent = (href: string, exact: boolean) =>
    exact ? pathname === href || pathname.startsWith("/learn/courses") : pathname.startsWith(href);

  async function handleSignOut() {
    await disableBrowserPush().catch(() => null);
    await callApi("/auth/sign-out", {}).catch(() => null);
    window.location.assign("/login?reason=signedOut");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background pb-20 lg:pb-0">
      {/* Sticky student app header (screens/al-awal/course.html S9) */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-[70px] max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/learn" className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-md">
            {site.branding.logoUrl ? (
              <img
                src={site.branding.logoUrl}
                alt=""
                width={36}
                height={36}
                className="size-9 shrink-0 rounded-lg border border-border bg-surface object-contain p-0.5"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary font-display text-base font-bold text-on-primary"
              >
                {site.name.slice(0, 1)}
              </span>
            )}
            <span className="max-w-[160px] truncate font-display text-[17px] font-semibold text-primary sm:max-w-[240px] sm:text-[18px]">
              <bdi>{site.name}</bdi>
            </span>
          </Link>

          <nav aria-label={t("navLabel")} className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isCurrent(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary/10 px-3.5 text-[14.5px] font-semibold text-primary"
                      : "inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-[14.5px] font-medium text-muted-foreground transition-colors hover:bg-surface-low hover:text-primary"
                  }
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitch locale={locale} className="hidden sm:inline-flex" />
            <BellMenu />

            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={t("accountMenuLabel")}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-[14px] font-medium text-foreground transition-colors hover:bg-surface-low"
                >
                  <span className="flex size-7 items-center justify-center rounded-full bg-primary font-display text-[13px] font-bold text-on-primary">
                    {me.user.name.slice(0, 1)}
                  </span>
                  <span className="hidden max-w-[120px] truncate lg:inline">
                    <bdi>{me.user.name}</bdi>
                  </span>
                </button>
              </DropdownMenu.Trigger>

              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 min-w-[220px] rounded-xl border border-border bg-surface p-1.5 shadow-lg"
                >
                  <div className="border-b border-border px-3 py-2">
                    <p className="truncate font-display text-[14px] font-semibold text-foreground">
                      <bdi>{me.user.name}</bdi>
                    </p>
                    <p dir="ltr" className="truncate text-[12.5px] text-muted-foreground">
                      {me.user.email}
                    </p>
                  </div>

                  <DropdownMenu.Item asChild>
                    <Link
                      href="/learn/profile"
                      className="mt-1 flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[14px] text-foreground outline-none hover:bg-surface-low focus:bg-surface-low"
                    >
                      <User className="size-4 text-primary" aria-hidden="true" />
                      <span>{t("profile")}</span>
                    </Link>
                  </DropdownMenu.Item>

                  <DropdownMenu.Item asChild>
                    <Link
                      href="/"
                      className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[14px] text-foreground outline-none hover:bg-surface-low focus:bg-surface-low"
                    >
                      <ExternalLink className="size-4 text-muted-foreground" aria-hidden="true" />
                      <span>{t("publicSite")}</span>
                    </Link>
                  </DropdownMenu.Item>

                  <div className="my-1 border-t border-border sm:hidden">
                    <div className="p-2">
                      <LanguageSwitch locale={locale} className="w-full justify-center" />
                    </div>
                  </div>

                  <DropdownMenu.Separator className="my-1 h-px bg-border" />

                  <DropdownMenu.Item
                    onSelect={handleSignOut}
                    className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[14px] font-medium text-error outline-none hover:bg-error-bg/60 focus:bg-error-bg/60"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    <span>{t("signOut")}</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      {/* Fixed phone & tablet bottom bar (< 1024px) */}
      <nav
        aria-label={t("mobileNavLabel")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-5">
          {[...navItems, { href: "/learn/profile", label: t("navProfile"), icon: User, exact: false }].map(
            (item) => {
              const Icon = item.icon;
              const active = isCurrent(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold text-primary"
                      : "flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11.5px] font-medium text-muted-foreground"
                  }
                >
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </Link>
              );
            },
          )}
        </div>
      </nav>
    </div>
  );
}
