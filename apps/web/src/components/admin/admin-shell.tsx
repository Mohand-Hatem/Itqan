"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Building2, ChevronDown, ChevronLeft, LogOut, Menu, Shield } from "lucide-react";
import { toast } from "sonner";
import { LanguageSwitch } from "@/components/language-switch";
import { ItqanMark } from "@/components/shell/itqan-mark";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { AdminData } from "@/lib/admin-auth";
import { cn } from "@/lib/utils";

const DESK = "(min-width: 981px)";
export const ADMIN_SIDE_COOKIE = "itqan_admin_side";

const fade =
  "transition-opacity delay-100 duration-200 ease-brand desk:group-data-[collapsed=true]/app:opacity-0 desk:group-data-[collapsed=true]/app:delay-0 desk:group-data-[collapsed=true]/app:duration-100";
const onInk = "focus-visible:outline-sun";

const navLinkClass = cn(
  "relative flex min-h-12 items-center gap-3.5 overflow-hidden rounded-[14px] ps-[17.5px] pe-3.5 text-[15px] whitespace-nowrap text-[#E9E1CF] no-underline transition-colors duration-180 hover:bg-[rgba(255,253,248,.08)] hover:text-paper aria-[current=page]:bg-sun aria-[current=page]:font-semibold aria-[current=page]:text-ink [&>svg]:size-[21px] [&>svg]:shrink-0",
  onInk,
);

const initialOf = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "A";

function titleKeyOf(pathname: string): "academies" | "tenantDetail" {
  const clean = pathname.replace(/^\/admin(?=\/|$)/, "") || "/";
  if (clean.startsWith("/tenants/")) return "tenantDetail";
  return "academies";
}

function isAcademiesPath(pathname: string): boolean {
  const clean = pathname.replace(/^\/admin(?=\/|$)/, "") || "/";
  return clean === "/" || clean.startsWith("/tenants/");
}

function AdminSideContent({ onSignOut, onNavigate }: { onSignOut: () => void; onNavigate?: () => void }) {
  const t = useTranslations("admin");
  const pathname = usePathname();
  const activeAcademies = isAcademiesPath(pathname);

  return (
    <>
      <Link
        href="/"
        onClick={onNavigate}
        className={cn("flex min-h-11 shrink-0 items-center gap-3 overflow-hidden px-1.5 text-paper no-underline", onInk)}
      >
        <ItqanMark className="size-11 shrink-0" />
        <span className={cn("min-w-0", fade)}>
          <span className="block font-display text-lg leading-[1.1] font-extrabold">{t("brand")}</span>
          <span className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-medium text-sun">
            <Shield aria-hidden className="size-3.5 shrink-0" />
            {t("subtitle")}
          </span>
        </span>
      </Link>

      <nav aria-label={t("nav.sections")} className="shrink-0">
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
          <li>
            <Link
              href="/"
              aria-current={activeAcademies ? "page" : undefined}
              title={t("nav.academies")}
              onClick={onNavigate}
              className={navLinkClass}
            >
              <Building2 aria-hidden />
              <span className={cn("min-w-0 flex-1 overflow-hidden", fade)}>{t("nav.academies")}</span>
            </Link>
          </li>
        </ul>
      </nav>

      <div className="mt-auto grid shrink-0 grid-cols-[minmax(0,1fr)] gap-1 border-t border-[rgba(255,253,248,.12)] pt-3.5">
        <button type="button" title={t("nav.signOut")} onClick={onSignOut} className={cn(navLinkClass, "w-full text-start")}>
          <LogOut aria-hidden />
          <span className={cn("min-w-0 flex-1 overflow-hidden", fade)}>{t("nav.signOut")}</span>
        </button>
      </div>
    </>
  );
}

/**
 * Super Admin console frame on admin.<root> (Step 11.2.2a).
 * Shares the Itqan ink-and-paper design tokens with the staff dashboard while remaining completely
 * isolated from tenant-scoped staff hooks and SSE streams.
 */
export function AdminShell({
  admin,
  initialCollapsed,
  children,
}: {
  admin: AdminData;
  initialCollapsed: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("admin");
  const tShell = useTranslations("shell");
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const desk = window.matchMedia(DESK);
    const close = () => desk.matches && setDrawerOpen(false);
    desk.addEventListener("change", close);
    return () => desk.removeEventListener("change", close);
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${ADMIN_SIDE_COOKIE}=${next ? "mini" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };

  const signOut = async () => {
    try {
      const res = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (!res.ok) throw new Error(`sign-out ${res.status}`);
    } catch {
      toast.error(tShell("signOutFailed"));
      return;
    }
    router.replace("/login?reason=signedOut");
    router.refresh();
  };

  const title = t(`titles.${titleKeyOf(pathname)}`);

  return (
    <>
      <a
        href="#main"
        className="absolute -top-15 start-4 z-50 rounded-[10px] bg-ink px-4 py-2.5 text-paper no-underline focus:top-3"
      >
        {tShell("skipToContent")}
      </a>
      <div
        data-collapsed={collapsed}
        className={cn(
          "group/app grid min-h-dvh grid-cols-[minmax(0,1fr)] transition-[grid-template-columns] duration-320 ease-brand",
          collapsed ? "desk:grid-cols-[88px_minmax(0,1fr)]" : "desk:grid-cols-[276px_minmax(0,1fr)]",
        )}
      >
        <aside
          id="admin-side"
          aria-label={t("nav.mainMenu")}
          className="relative z-30 hidden min-w-0 bg-ink text-paper desk:block"
        >
          <div className="sticky top-0 flex h-dvh min-w-0 flex-col">
            <button
              type="button"
              onClick={toggle}
              aria-controls="admin-side"
              aria-expanded={!collapsed}
              aria-label={t("nav.sideMenu")}
              className="absolute -end-4 top-[30px] z-10 grid size-8 place-items-center rounded-full border-2 border-ink bg-paper text-ink transition-colors duration-180 hover:bg-sun focus-visible:outline-sun focus-visible:outline-offset-2"
            >
              <ChevronLeft
                aria-hidden
                className={cn(
                  "size-4 transition-transform duration-320 ease-brand",
                  collapsed ? "ltr:-scale-x-100" : "rtl:-scale-x-100",
                )}
              />
            </button>
            <div className="flex min-h-0 flex-1 flex-col gap-[22px] overflow-x-hidden overflow-y-auto px-4 pt-[22px] pb-[18px] [scrollbar-color:rgba(255,253,248,.22)_transparent] [scrollbar-width:thin]">
              <AdminSideContent onSignOut={signOut} />
            </div>
          </div>
        </aside>

        <main id="main" tabIndex={-1} className="min-w-0 px-[clamp(16px,2.4vw,36px)] pb-24 outline-none">
          <header className="flex items-center gap-3 border-b border-line pt-[22px] pb-[18px] max-tablet:gap-1.5">
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button variant="round" aria-label={t("nav.openMenu")} className="desk:hidden max-tablet:size-11">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent aria-describedby={undefined} className="gap-[22px] overflow-y-auto px-4 pt-[22px] pb-[18px]">
                <SheetTitle className="sr-only">{t("nav.mainMenu")}</SheetTitle>
                <AdminSideContent onSignOut={signOut} onNavigate={() => setDrawerOpen(false)} />
              </SheetContent>
            </Sheet>

            <h1 className="me-auto min-w-0 truncate text-[30px] font-extrabold max-wide:text-[26px] max-desk:text-[24px] max-tablet:text-[21px]">
              {title}
            </h1>

            <LanguageSwitch className="min-h-12 min-w-11 rounded-full border-2 border-line bg-paper px-3.5 text-sm font-semibold transition-colors duration-180 hover:border-ink hover:bg-sun-tint max-tablet:min-h-11 max-tablet:px-2.5 max-tablet:text-[13px]" />

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t("nav.account")}
                className="group/me flex min-h-[52px] items-center gap-2.5 rounded-full bg-paper p-[5px] pe-3.5 text-start shadow-card transition-colors duration-180 hover:bg-sun-tint max-wide:pe-[5px] max-tablet:min-h-11 max-tablet:p-px"
              >
                <Avatar initial={initialOf(admin.user.name)} className="max-tablet:size-10" />
                <span className="max-wide:hidden">
                  <b className="block text-[14.5px] leading-[1.3] whitespace-nowrap">{admin.user.name}</b>
                  <small className="block text-[12.5px] leading-[1.3] whitespace-nowrap text-ink-2">{t("role")}</small>
                </span>
                <ChevronDown
                  aria-hidden
                  className="size-[18px] text-ink-2 transition-[rotate] duration-200 ease-brand group-data-[state=open]/me:rotate-180 max-wide:hidden"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent aria-label={t("nav.account")}>
                <div className="flex items-center gap-2.5 px-2.5 pt-2 pb-2.5">
                  <Avatar initial={initialOf(admin.user.name)} />
                  <span className="min-w-0">
                    <b className="block text-[14.5px] leading-[1.3]">{admin.user.name}</b>
                    <small dir="ltr" className="block text-start text-[12.5px] text-ink-2">
                      {admin.user.email}
                    </small>
                  </span>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="danger" onSelect={signOut}>
                  <LogOut /> {t("nav.signOut")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>

          <div className="pt-6">{children}</div>
        </main>
      </div>
    </>
  );
}
