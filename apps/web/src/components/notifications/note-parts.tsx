"use client";

import { ClipboardCheck, Inbox, Info, MessageSquare, MonitorX, Smartphone, type LucideIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { Day, Note, NoteKind, NoteView } from "@/lib/notifications";
import { cn } from "@/lib/utils";

// notifications.html `.nt .ico` and dash.css `.bell-ico`: one icon and tint per kind.
// A general request has no colour in the screen; it takes the Requests nav icon on the plain tint.
const KIND: Record<NoteKind, { icon: LucideIcon; tint: string }> = {
  device_change: { icon: Smartphone, tint: "bg-blue-tint text-[#1F47B0]" },
  sign_out_other: { icon: MonitorX, tint: "bg-sun-tint text-[#7A5200]" },
  general: { icon: Inbox, tint: "bg-[#F3EBDA] text-ink" },
  lesson_question: { icon: MessageSquare, tint: "bg-mint-tint text-[#22694F]" },
  quiz_closed: { icon: ClipboardCheck, tint: "bg-coral-tint text-[#A5341B]" },
  other: { icon: Info, tint: "bg-[#F3EBDA] text-ink" },
};

export function NoteIcon({ kind, className }: { kind: NoteKind; className?: string }) {
  const { icon: Icon, tint } = KIND[kind];
  return (
    <span aria-hidden className={cn("grid flex-none place-items-center", tint, className)}>
      <Icon />
    </span>
  );
}

/** The note's title and body in the page's language (the stored text for a type this page does not know). */
export function useNoteText() {
  const t = useTranslations("notifications.note");
  return (n: Note, v: NoteView) => ({
    title: v.title ? t(`title.${v.title[0]}`, v.title[1]) : n.title,
    body: v.body ? t(`body.${v.body[0]}`, v.body[1]) : n.body,
  });
}

/** When it happened, as notifications.html shows it: "12 min ago" today, the time or weekday before. */
export function useWhen() {
  const format = useFormatter();
  return (n: Note, day: Day, now: Date) => {
    const at = new Date(n.createdAt);
    // `now` ticks once a minute, so a note that just arrived can be newer: it reads "now", not "in 15 seconds".
    if (day === "today") return format.relativeTime(at, at > now ? at : now);
    if (day === "yesterday") return format.dateTime(at, { hour: "numeric", minute: "2-digit" });
    if (day === "week") return format.dateTime(at, { weekday: "long", hour: "numeric", minute: "2-digit" });
    return format.dateTime(at, { day: "numeric", month: "long" });
  };
}
