"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// profile.html: the pieces every section shares.

/** profile.html `.sec` with its `.sec-h`: icon bubble, title, one line under it, and "Teacher only" on academy parts. */
export function Section({
  id,
  icon: Icon,
  title,
  sub,
  teacherOnly = false,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  sub: string;
  teacherOnly?: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("profile");
  return (
    <Card id={id} aria-labelledby={`h-${id}`} className="grid scroll-mt-4 gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-xl bg-sun-tint">
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id={`h-${id}`} className="text-[19px] font-extrabold">
            {title}
          </h2>
          <p className="text-[13.5px] text-ink-2">{sub}</p>
        </div>
        {teacherOnly && (
          <Badge variant="warn" className="ms-auto">
            {t("teacherOnly")}
          </Badge>
        )}
      </div>
      {children}
    </Card>
  );
}

/** Two (or three) columns, one on phones. */
export const grid2 = "grid grid-cols-2 gap-4 max-[680px]:grid-cols-1";
export const grid3 = "grid grid-cols-3 gap-4 max-[680px]:grid-cols-1";
export const field = "grid content-start gap-2";
export const hint = "text-[13px] text-ink-2";
/** profile.html `.sw-row` and `.sess`: a soft row on the cream background. */
export const softRow = "flex items-center gap-3 rounded-xl bg-[#FBF5E8] px-3.5 py-3";

/** The table of contents' current section: the one crossing the upper third of the screen. */
export function useCurrentSection(ids: readonly string[]) {
  const [current, setCurrent] = useState(ids[0]);
  const key = ids.join(",");
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id)),
      {
        rootMargin: "-30% 0px -60% 0px",
      },
    );
    key.split(",").forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [key]);
  return current;
}

/** profile.html `.toc`: the page's sections, sticky beside them; two columns, then one, on smaller screens. */
export function Toc({
  groups,
}: {
  groups: { label: string; links: { id: string; icon: LucideIcon; label: string }[] }[];
}) {
  const t = useTranslations("profile");
  const current = useCurrentSection(groups.flatMap((g) => g.links.map((l) => l.id)));
  return (
    <nav
      aria-label={t("tocLabel")}
      className="sticky top-4 grid gap-0.5 rounded-card bg-paper p-2.5 shadow-card max-[1050px]:static max-[1050px]:grid-cols-2 max-[680px]:grid-cols-1"
    >
      {groups.map((g, i) => (
        <div key={g.label} className="contents">
          <div
            className={cn(
              "col-span-full px-2.5 pb-1 text-xs font-semibold text-ink-2",
              i ? "pt-2.5" : "pt-1",
            )}
          >
            {g.label}
          </div>
          {g.links.map(({ id, icon: Icon, label }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={current === id ? "true" : undefined}
              className="flex min-h-[42px] items-center gap-2.5 rounded-[10px] px-2.5 text-[14.5px] text-ink no-underline hover:bg-[#FFF8E8] aria-[current=true]:bg-sun-tint aria-[current=true]:font-semibold"
            >
              <Icon aria-hidden className="size-[18px] flex-none text-ink-2" />
              {label}
            </a>
          ))}
        </div>
      ))}
    </nav>
  );
}
