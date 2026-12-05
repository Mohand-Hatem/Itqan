"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ShellData } from "@/lib/shell-data";
import { ItqanMark } from "./itqan-mark";
import { currentHref, NAV, NAV_FOOT, NEW_STUDENT, type NavItem, type ShellCounts } from "./nav";
import { useSignOut } from "./use-sign-out";

// docs/11-design.md §4, dash.css ".side". On desktop the shell root (group/app) carries data-collapsed;
// inside the phone drawer (a portal, outside that group) nothing collapses.
// Classes are written out in full so Tailwind finds them. Labels fade out before the width moves, back in once there is room.
const fade =
  "transition-opacity delay-100 duration-200 ease-brand desk:group-data-[collapsed=true]/app:opacity-0 desk:group-data-[collapsed=true]/app:delay-0 desk:group-data-[collapsed=true]/app:duration-100";
const onInk = "focus-visible:outline-sun"; // §9: the focus outline is sun on the ink side nav

const link = cn(
  "relative flex min-h-12 items-center gap-3.5 overflow-hidden rounded-[14px] ps-[17.5px] pe-3.5 text-[15px] whitespace-nowrap text-[#E9E1CF] no-underline transition-colors duration-180 hover:bg-[rgba(255,253,248,.08)] hover:text-paper aria-[current=page]:bg-sun aria-[current=page]:font-semibold aria-[current=page]:text-ink [&>svg]:size-[21px] [&>svg]:shrink-0",
  onInk,
);

function NavLink({ item, current, count, onNavigate }: { item: NavItem; current: boolean; count?: number; onNavigate?: () => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const label = t(item.labelKey);
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={current ? "page" : undefined} title={label} onClick={onNavigate} className={cn("group/link", link)}>
      <Icon aria-hidden />
      <span className={cn("min-w-0 flex-1 overflow-hidden", fade)}>{label}</span>
      {count ? (
        <span
          className={cn(
            "grid h-[22px] min-w-6 shrink-0 place-items-center rounded-full bg-coral-strong px-[7px] text-[12.5px] font-bold text-white tabular-nums",
            "desk:group-data-[collapsed=true]/app:absolute desk:group-data-[collapsed=true]/app:start-[30px] desk:group-data-[collapsed=true]/app:top-[5px] desk:group-data-[collapsed=true]/app:h-[18px] desk:group-data-[collapsed=true]/app:min-w-[18px] desk:group-data-[collapsed=true]/app:px-[5px] desk:group-data-[collapsed=true]/app:text-[11px] desk:group-data-[collapsed=true]/app:shadow-[0_0_0_2px_var(--ink)]",
            "desk:group-data-[collapsed=true]/app:group-aria-[current=page]/link:shadow-[0_0_0_2px_var(--sun)]",
          )}
        >
          {format.number(count)}
        </span>
      ) : null}
    </Link>
  );
}

export function SideContent({ data, counts, onNavigate }: { data: ShellData; counts: ShellCounts; onNavigate?: () => void }) {
  const t = useTranslations("shell");
  const tAll = useTranslations();
  const current = currentHref(usePathname());
  const signOut = useSignOut();

  return (
    <>
      <Link href="/" onClick={onNavigate} className={cn("flex min-h-11 shrink-0 items-center gap-3 overflow-hidden px-1.5 text-paper no-underline", onInk)}>
        {data.academy.logoUrl ? (
          // A plain img: the academy's logo is a public R2 URL of any size.
          <img src={data.academy.logoUrl} alt="" className="size-11 shrink-0 rounded-[13px] bg-paper object-cover" />
        ) : (
          <ItqanMark className="size-11 shrink-0" />
        )}
        <span className={cn("min-w-0", fade)}>
          {/* Inline in the body line box, as in the screen; a long name wraps. */}
          <span className="font-display text-lg leading-[1.1] font-extrabold">{data.academy.name}</span>
          <span className="block text-[12.5px] text-[#BFB39C]">{t("dashboard")}</span>
        </span>
      </Link>

      <Link
        href={NEW_STUDENT.href}
        title={tAll(NEW_STUDENT.labelKey)}
        aria-current={current === NEW_STUDENT.href ? "page" : undefined}
        onClick={onNavigate}
        className={cn(
          "flex min-h-14 shrink-0 items-center gap-3 overflow-hidden rounded-full bg-paper py-1.5 ps-1.5 pe-[18px] text-[15.5px] font-semibold whitespace-nowrap text-ink no-underline transition-[background-color,transform] duration-200 ease-brand hover:bg-sun-tint active:scale-[.98] aria-[current=page]:bg-sun",
          "desk:group-data-[collapsed=true]/app:bg-transparent",
          onInk,
        )}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-sun">
          <NEW_STUDENT.icon aria-hidden className="size-5" />
        </span>
        <span className={fade}>{tAll(NEW_STUDENT.labelKey)}</span>
      </Link>

      <nav aria-label={t("sections")} className="shrink-0">
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
          {NAV.map((item) => (
            <li key={item.href}>
              <NavLink item={item} current={current === item.href} count={item.count && counts[item.count]} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-auto grid shrink-0 grid-cols-[minmax(0,1fr)] gap-1 border-t border-[rgba(255,253,248,.12)] pt-3.5">
        <NavLink item={NAV_FOOT} current={current === NAV_FOOT.href} onNavigate={onNavigate} />
        <button type="button" title={t("nav.signOut")} onClick={signOut} className={cn(link, "w-full text-start")}>
          <LogOut aria-hidden />
          <span className={cn("min-w-0 flex-1 overflow-hidden", fade)}>{t("nav.signOut")}</span>
        </button>
      </div>
    </>
  );
}
