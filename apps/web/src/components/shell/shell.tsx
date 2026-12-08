"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ChevronLeft, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { ShellData } from "@/lib/shell-data";
import { useOpenQuestionsCount } from "@/lib/lesson-questions";
import { useLiveEvents } from "@/lib/live";
import { useLatestNotes } from "@/lib/notifications";
import { useOpenCount } from "@/lib/requests";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";
import { SIDE_COOKIE, type ShellCounts } from "./nav";
import { ShellDataProvider } from "./shell-context";
import { SideContent } from "./side-nav";
import { TopBar } from "./top-bar";

const DESK = "(min-width: 981px)"; // docs/11-design.md §4: the side nav from here up, the drawer below

/**
 * The staff dashboard frame (docs/11-design.md §4): side nav or phone drawer, top bar, content.
 * `data` is the layout's server answer; the shell then follows the live one (useMe, step 4.9b).
 */
export function Shell({
  data: initialData,
  counts: given = {},
  initialCollapsed,
  initialOpenRequests,
  initialOpenQuestions,
  children,
}: {
  data: ShellData;
  counts?: ShellCounts;
  initialCollapsed: boolean;
  /** The layout's server answer for the Requests badge; then live (useOpenCount, 5.8b). */
  initialOpenRequests?: number;
  /** The layout's server answer for the Questions badge; then live (useOpenQuestionsCount, 9.7b). */
  initialOpenQuestions?: number;
  children: React.ReactNode;
}) {
  const t = useTranslations("shell");
  const data = useMe(initialData);
  const counts: ShellCounts = {
    ...given,
    requests: useOpenCount(initialOpenRequests),
    questions: useOpenQuestionsCount(initialOpenQuestions),
    unread: useLatestNotes().data?.unreadCount,
  };
  useLiveEvents(); // one SSE stream per tab: new notifications, revoked device or session (9.3)
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // The drawer belongs to phone widths only: close it when the window grows past them.
  useEffect(() => {
    const desk = window.matchMedia(DESK);
    const close = () => desk.matches && setDrawerOpen(false);
    desk.addEventListener("change", close);
    return () => desk.removeEventListener("change", close);
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDE_COOKIE}=${next ? "mini" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <>
      <a
        href="#main"
        className="absolute -top-15 start-4 z-50 rounded-[10px] bg-ink px-4 py-2.5 text-paper no-underline focus:top-3"
      >
        {t("skipToContent")}
      </a>
      <div
        data-collapsed={collapsed}
        className={cn(
          "group/app grid min-h-dvh grid-cols-[minmax(0,1fr)] transition-[grid-template-columns] duration-320 ease-brand",
          collapsed ? "desk:grid-cols-[88px_minmax(0,1fr)]" : "desk:grid-cols-[288px_minmax(0,1fr)]",
        )}
      >
        <aside
          id="side"
          aria-label={t("mainMenu")}
          className="relative z-30 hidden min-w-0 bg-ink text-paper desk:block"
        >
          <div className="sticky top-0 flex h-dvh min-w-0 flex-col">
            <button
              type="button"
              onClick={toggle}
              aria-controls="side"
              aria-expanded={!collapsed}
              aria-label={t("sideMenu")}
              className="absolute -end-4 top-[30px] z-10 grid size-8 place-items-center rounded-full border-2 border-ink bg-paper text-ink transition-colors duration-180 hover:bg-sun focus-visible:outline-sun focus-visible:outline-offset-2"
            >
              {/* Points the way the menu will move: toward the edge, and back out when collapsed. */}
              <ChevronLeft
                aria-hidden
                className={cn("size-4 transition-transform duration-320 ease-brand", collapsed ? "ltr:-scale-x-100" : "rtl:-scale-x-100")}
              />
            </button>
            <div className="flex min-h-0 flex-1 flex-col gap-[22px] overflow-x-hidden overflow-y-auto px-4 pt-[22px] pb-[18px] [scrollbar-color:rgba(255,253,248,.22)_transparent] [scrollbar-width:thin]">
              <SideContent data={data} counts={counts} />
            </div>
          </div>
        </aside>

        <main id="main" tabIndex={-1} className="min-w-0 px-[clamp(16px,2.4vw,36px)] pb-24 outline-none">
          <TopBar
            data={data}
            menuButton={
              <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                <SheetTrigger asChild>
                  <Button variant="round" aria-label={t("openMenu")} className="desk:hidden max-tablet:size-11">
                    <Menu />
                  </Button>
                </SheetTrigger>
                <SheetContent aria-describedby={undefined} className="gap-[22px] overflow-y-auto px-4 pt-[22px] pb-[18px]">
                  <SheetTitle className="sr-only">{t("mainMenu")}</SheetTitle>
                  <SideContent data={data} counts={counts} onNavigate={() => setDrawerOpen(false)} />
                </SheetContent>
              </Sheet>
            }
          />
          <ShellDataProvider value={data}>{children}</ShellDataProvider>
        </main>
      </div>
    </>
  );
}
