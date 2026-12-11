"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Monitor, Plus, Smartphone, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useShellData } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApiError, fetchApi } from "@/lib/browser-api";
import type { Course } from "@/lib/courses";
import { deviceParts } from "@/lib/device-label";
import { type Enrollment, type StudentChange, useStudentChange } from "@/lib/students";
import { cn } from "@/lib/utils";

/** Teacher-only actions (end access, device limit) are hidden for assistants; the API refuses them anyway. */
export const useIsTeacher = () => useShellData()?.person.role === "teacher";

export type Done =
  | "suspended"
  | "reactivated"
  | "signedOut"
  | "revoked"
  | "ended"
  | "restored"
  | "added"
  | "limit"
  | "approved"
  | "extended"
  | "moved"
  | "verificationSent";

/** One student's actions with their toasts. `busy(kind)` says which button waits. */
export function useStudentAct(membershipId: string) {
  const t = useTranslations("students.toast");
  const change = useStudentChange(membershipId);
  const act = (c: StudentChange, done: Done, values: Record<string, string | number> = {}) =>
    change.mutate(c, {
      onSuccess: () => toast(t(done, values), { icon: <Check /> }),
      onError: (e) => {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return;
        // Someone else changed the student meanwhile; the page is refreshed either way.
        toast(t(e instanceof ApiError && e.status < 500 ? "changed" : "failed"));
      },
    });
  const busy = (kind: StudentChange["kind"], id?: string) => {
    const v = change.isPending ? change.variables : undefined;
    if (!v || v.kind !== kind) return false;
    if (id === undefined) return true;
    return Object.values(v).includes(id);
  };
  return { act, busy, pending: change.isPending };
}

/** dash.css `.line`: a course, a device or a request in a short list. */
export function Line({
  icon: Icon,
  title,
  note,
  tone,
  children,
}: {
  icon: LucideIcon;
  title: React.ReactNode;
  note: React.ReactNode;
  tone?: "pend" | "gone";
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-xl bg-[#FBF5E8] px-3 py-2.5 text-sm",
        tone === "pend" && "bg-sun-tint",
        tone === "gone" && "border-[1.5px] border-dashed border-line bg-transparent text-ink-2",
      )}
    >
      <span className="grid size-[34px] flex-none place-items-center rounded-[10px] bg-paper">
        <Icon aria-hidden className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <b className={cn("block text-sm font-semibold", tone === "gone" && "text-ink-2")}>{title}</b>
        <small className="block text-[12.5px] text-ink-2">{note}</small>
      </div>
      {children}
    </div>
  );
}

/** `.line .btn` and `.panel-head .btn`: the small buttons inside lists and panel heads. */
export const lineBtn = "min-h-9 px-3 text-[13.5px] shadow-[0_2px_0_var(--ink)]";

/** A phone or a computer, from the user agent. */
export function deviceIcon(userAgent: string | null) {
  const { os } = deviceParts(userAgent);
  return os === "Android" || os === "iPhone" || os === "iPad" ? Smartphone : Monitor;
}

/** "Access code · since 2 Sep" — links to `/codes/[batchId]` when the student joined by code. */
export function useEnrollmentNote() {
  const t = useTranslations("students.courses");
  const format = useFormatter();
  // "Access code (September trial, no. 17)" when we know the code (step 6.8c), linked to `/codes/[batchId]` (step 6.6b).
  const source = (e: Enrollment) =>
    e.code
      ? e.code.batchName
        ? t("source.codeFrom", { batch: e.code.batchName, n: e.code.serialNumber })
        : t("source.codeNo", { n: e.code.serialNumber })
      : t(`source.${e.source}`);
  return (e: Enrollment): React.ReactNode => {
    if (e.status !== "active") {
      return t("endedOn", { date: format.dateTime(new Date(e.terminatedAt ?? e.enrolledAt), { day: "numeric", month: "short", year: "numeric" }) });
    }
    const date = format.dateTime(new Date(e.enrolledAt), { day: "numeric", month: "short" });
    if (e.code) {
      const batchId = e.code.batchId;
      return t.rich("sinceCode", {
        source: source(e),
        date,
        link: (chunk) => (
          <Link
            href={`/codes/${batchId}`}
            className="rounded underline decoration-line underline-offset-4 hover:text-ink hover:decoration-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
          >
            <bdi>{chunk}</bdi>
          </Link>
        ),
      });
    }
    return t("since", { source: source(e), date });
  };
}

/** dash.css `.stepper`: the student's device limit, 1 to 10 (teacher only). */
export function DeviceStepper({ value, busy, onChange }: { value: number; busy: boolean; onChange: (n: number) => void }) {
  const t = useTranslations("students.devices");
  const format = useFormatter();
  const step = "grid size-9 cursor-pointer place-items-center bg-paper text-lg text-ink hover:bg-sun-tint disabled:cursor-default disabled:text-ink-3 disabled:hover:bg-paper";
  return (
    <span className="inline-flex items-center overflow-hidden rounded-xl border-2 border-line">
      <button type="button" className={step} aria-label={t("fewer")} disabled={busy || value <= 1} onClick={() => onChange(value - 1)}>
        −
      </button>
      <output aria-label={t("limit")} className="min-w-[34px] text-center font-bold tabular-nums">
        {format.number(value)}
      </output>
      <button type="button" className={step} aria-label={t("more")} disabled={busy || value >= 10} onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

/** "+ Add a course": the academy's courses (not archived) the student isn't in now. */
export function AddCourse({
  enrolled,
  busy,
  onAdd,
  className,
  variant = "ghost",
}: {
  enrolled: Enrollment[];
  busy: boolean;
  onAdd: (course: { id: string; title: string }) => void;
  className?: string;
  variant?: "ghost" | "light";
}) {
  const t = useTranslations("students.courses");
  // Same list as the invitation form; 100 is the API's page limit.
  const courses = useQuery({
    queryKey: ["courses", "for-invites"],
    queryFn: () => fetchApi<{ items: Course[] }>("/courses?limit=100").then((r) => r.items.filter((c) => c.status !== "archived")),
  });
  const active = new Set(enrolled.filter((e) => e.status === "active").map((e) => e.courseId));
  const open = courses.data?.filter((c) => !active.has(c.id)) ?? [];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant={variant} size="sm" busy={busy} className={className}>
          <Plus aria-hidden />
          {t("add")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={t("pick")}>
        <DropdownMenuLabel>{t("pick")}</DropdownMenuLabel>
        {courses.isPending ? (
          <DropdownMenuItem disabled>{t("loading")}</DropdownMenuItem>
        ) : open.length === 0 ? (
          <DropdownMenuItem disabled>{t("noneLeft")}</DropdownMenuItem>
        ) : (
          open.map((c) => (
            <DropdownMenuItem key={c.id} onSelect={() => onAdd({ id: c.id, title: c.title })}>
              <bdi>{c.title}</bdi>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
