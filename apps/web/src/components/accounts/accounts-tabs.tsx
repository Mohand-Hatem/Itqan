"use client";

import { Bell, Info, Lock, UserRoundCog, UsersRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CodesTab } from "@/components/codes/codes-tab";
import { InvitesTab } from "@/components/invitations/invites-tab";
import type { InviteRole } from "@/lib/invitations";
import { useShellData } from "@/components/shell/shell-context";
import { StudentsTab } from "@/components/students/students-tab";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { StaffTab } from "./staff-tab";

export type AccountTab = "students" | "staff" | "invites" | "codes";

/**
 * accounts.html: Students, Staff (teacher only), Invitations and Access codes, kept in `?tab=` so a
 * link opens the right one.
 */
export function AccountsTabs({ tab }: { tab: AccountTab }) {
  const t = useTranslations("accounts");
  const router = useRouter();
  const path = usePathname();
  const shell = useShellData();
  const isTeacher = shell?.person.role === "teacher";
  const shown = tab === "staff" && !isTeacher ? "students" : tab;
  const go = (next: string) => router.replace(next === "students" ? path : `${path}?tab=${next}`, { scroll: false });
  // "Invite by email" (Students) and "Invite them instead" (Staff) open the Invitations tab with its form open.
  const [invite, setInvite] = useState<Exclude<InviteRole, "teacher"> | null>(null);
  const openInvite = (role: Exclude<InviteRole, "teacher">) => {
    setInvite(role);
    go("invites");
  };

  return (
    <>
      <div className="mt-[22px] max-w-full overflow-x-auto">
        <Segmented
          value={shown}
          onValueChange={(v) => {
            setInvite(null);
            go(v);
          }}
          aria-label={t("tabs.label")}
        >
          <SegmentedItem value="students">
            <UsersRound aria-hidden />
            {t("tabs.students")}
          </SegmentedItem>
          {isTeacher && (
            <SegmentedItem value="staff">
              <UserRoundCog aria-hidden />
              {t("tabs.staff")}
            </SegmentedItem>
          )}
          <SegmentedItem value="invites">
            <Bell aria-hidden />
            {t("tabs.invites")}
          </SegmentedItem>
          <SegmentedItem value="codes">
            <Lock aria-hidden />
            {t("tabs.codes")}
          </SegmentedItem>
        </Segmented>
      </div>
      {!isTeacher && (
        <p className="mt-4 flex items-center gap-2.5 rounded-[14px] bg-blue-tint px-4 py-3 text-sm text-[#183A8C]">
          <Info aria-hidden className="size-[18px] shrink-0" />
          {t("assistantNote")}
        </p>
      )}
      {shown === "students" && (
        <StudentsTab
          onInvite={() => openInvite("student")}
          onCodes={() => go("codes")}
        />
      )}
      {shown === "staff" && <StaffTab onInvite={() => openInvite("assistant")} />}
      {shown === "invites" && <InvitesTab startOpen={invite !== null} startRole={invite ?? "student"} />}
      {shown === "codes" && <CodesTab />}
    </>
  );
}
