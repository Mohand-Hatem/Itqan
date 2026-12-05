"use client";

import { Bell, Info, ShieldCheck } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useShellData } from "@/components/shell/shell-context";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { ActivityLogPanel } from "./activity-log";
import { NotificationsInbox } from "./inbox";

export type NotificationSection = "inbox" | "log";

/**
 * notifications.html top Sections switch (step 9.10b): Notifications for all staff,
 * Activity log for teachers only (assistants see the info note instead).
 */
export function NotificationsTabs({ initialTab }: { initialTab: NotificationSection }) {
  const t = useTranslations("notifications.sections");
  const router = useRouter();
  const path = usePathname();
  const shell = useShellData();

  const isTeacher = shell?.person.role === "teacher";
  const tab: NotificationSection = isTeacher && initialTab === "log" ? "log" : "inbox";

  const go = (next: string) => {
    if (!next) return;
    router.replace(next === "inbox" ? path : `${path}?tab=${next}`, { scroll: false });
  };

  return (
    <>
      <div className="mt-[22px] inline-flex max-w-full overflow-x-auto">
        <Segmented value={tab} onValueChange={go} aria-label={t("label")}>
          <SegmentedItem value="inbox">
            <Bell aria-hidden />
            {t("inbox")}
          </SegmentedItem>
          {isTeacher && (
            <SegmentedItem value="log">
              <ShieldCheck aria-hidden />
              {t("log")}
            </SegmentedItem>
          )}
        </Segmented>
      </div>

      {!isTeacher && (
        <p className="mt-4 flex max-w-[920px] items-center gap-2.5 rounded-[14px] bg-blue-tint px-4 py-3 text-sm text-[#183A8C]">
          <Info aria-hidden className="size-[18px] shrink-0" />
          <span>{t("assistantNote")}</span>
        </p>
      )}

      {tab === "inbox" ? <NotificationsInbox /> : <ActivityLogPanel enabled={isTeacher} />}
    </>
  );
}
