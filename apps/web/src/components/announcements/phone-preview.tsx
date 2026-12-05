"use client";

import { useTranslations } from "next-intl";
import { ItqanMark } from "@/components/shell/itqan-mark";
import { useShellData } from "@/components/shell/shell-context";
import { previewBody } from "@/lib/announcements";
import { cn } from "@/lib/utils";

// announcements.html `.phone`, `.push`, `.cut-note`: live preview of the notification students receive.

export function PhonePreview({ title, body }: { title: string; body: string }) {
  const t = useTranslations("announcements.preview");
  const shell = useShellData();
  const trimmedTitle = title.trim();
  const cut = previewBody(body);
  const empty = !trimmedTitle && !cut.text;
  const academyName = shell?.academy.name ?? "";
  const logoUrl = shell?.academy.logoUrl ?? null;

  return (
    <section aria-labelledby="h-prev" className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 id="h-prev" className="me-auto text-[17px] font-extrabold">
          {t("heading")}
        </h3>
      </div>

      <div
        aria-hidden="true"
        className="grid w-[min(330px,100%)] justify-self-center gap-2.5 rounded-[30px] border-[3px] border-ink bg-[#F3EBDA] px-3 pt-3.5 pb-[18px]"
      >
        <div dir="ltr" className="flex justify-between px-2 text-[11.5px] font-semibold">
          <span>9:41</span>
          <span className="inline-flex items-end gap-[3px]">
            <i className="h-[5px] w-1 rounded-[1px] bg-ink" />
            <i className="h-2 w-1 rounded-[1px] bg-ink" />
            <i className="h-[11px] w-1 rounded-[1px] bg-ink" />
          </span>
        </div>

        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-1 rounded-2xl bg-paper p-3 shadow-card">
          <span className="row-span-3 size-[34px] overflow-hidden rounded-[10px]">
            {logoUrl ? (
              <img src={logoUrl} alt="" className="size-full object-cover" />
            ) : (
              <ItqanMark className="size-[34px]" />
            )}
          </span>
          <span className="flex justify-between gap-2 text-[11.5px] text-ink-2">
            <span className="truncate">{academyName}</span>
            <span className="shrink-0">{t("now")}</span>
          </span>
          <b className={cn("text-sm leading-[1.4] break-words [overflow-wrap:anywhere]", empty && "text-ink-3")}>
            {trimmedTitle || t("titlePlaceholder")}
          </b>
          <p className={cn("text-[13px] leading-[1.55] text-ink-2 break-words [overflow-wrap:anywhere]", empty && "text-ink-3")}>
            {cut.text || t("bodyPlaceholder")}
          </p>
        </div>
      </div>

      <p className="text-center text-[12.5px] text-ink-2">{cut.truncated ? t("noteCut") : t("noteNormal")}</p>
    </section>
  );
}
