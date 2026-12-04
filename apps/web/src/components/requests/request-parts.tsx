"use client";

import { MessageSquare, MonitorX, Smartphone, type LucideIcon } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { deviceParts } from "@/lib/device-label";
import type { RequestType } from "@/lib/requests";
import { cn } from "@/lib/utils";

/** requests.html TYPE: the chip colour and icon of each request type. */
export const TYPE: Record<RequestType, { variant: "info" | "warn" | "ok"; icon: LucideIcon }> = {
  device_change: { variant: "info", icon: Smartphone },
  sign_out_other: { variant: "warn", icon: MonitorX },
  general: { variant: "ok", icon: MessageSquare },
};

export function TypeChip({ type, dot = true, className }: { type: RequestType; dot?: boolean; className?: string }) {
  const t = useTranslations("requests.type");
  return (
    <Badge variant={TYPE[type].variant} className={cn(!dot && "min-h-[22px] text-[11.5px] before:hidden", className)}>
      {t(type)}
    </Badge>
  );
}

/** "12 min ago", in the page's language; moves on by itself every minute. */
export function useAgo() {
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  return (date: string | Date) => format.relativeTime(new Date(date), now);
}

/** "Chrome on Android" (or what the user agent tells, or "Unknown device"). */
export function useDeviceName() {
  const t = useTranslations("requests.device");
  return (userAgent: string | null | undefined) => {
    const { browser, os } = deviceParts(userAgent);
    if (browser && os) return t("label", { browser, os });
    return browser ?? os ?? t("unknown");
  };
}

/** requests.html `.dev`: a device or session card; `fresh` is the new device (ink border). */
export function DeviceCard({
  label,
  icon: Icon,
  name,
  note,
  fresh = false,
}: {
  label: string;
  icon: LucideIcon;
  name: string;
  note: string;
  fresh?: boolean;
}) {
  return (
    <div className={cn("grid gap-1.5 rounded-[14px] border-2 p-3.5", fresh ? "border-ink bg-[#FFFBF0]" : "border-line")}>
      <span className="text-[12.5px] font-semibold text-ink-2">{label}</span>
      <b className="flex items-center gap-2 text-[15px]">
        <Icon aria-hidden className="size-5 shrink-0" />
        {name}
      </b>
      <small className="text-[13px] text-ink-2">{note}</small>
    </div>
  );
}
