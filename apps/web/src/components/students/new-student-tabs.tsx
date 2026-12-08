"use client";

import { Bell, ChevronRight, Lock, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CodesTab } from "@/components/codes/codes-tab";
import { InvitesTab } from "@/components/invitations/invites-tab";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { CreateStudentPageView } from "./create-student-page";

export type NewStudentTab = "codes" | "invites" | "students";

/**
 * `/students/new` ("New student"): three ways to onboard students — Access codes (default first),
 * Invitations, and direct Student account creation — synced with `?tab=`.
 */
export function NewStudentTabs({ tab }: { tab: NewStudentTab }) {
  const tAccounts = useTranslations("accounts");
  const tCrumbs = useTranslations("createStudent.crumbs");
  const router = useRouter();
  const path = usePathname();
  const go = (next: string) => router.replace(next === "codes" ? path : `${path}?tab=${next}`, { scroll: false });

  return (
    <>
      <nav
        aria-label={tCrumbs("aria")}
        className="mt-4 flex flex-wrap items-center gap-1.5 text-sm text-ink-2"
      >
        <Link href="/accounts" className="text-ink-2 no-underline hover:text-ink hover:underline">
          {tCrumbs("accounts")}
        </Link>
        <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
        <span aria-current="page" className="font-semibold text-ink">
          {tCrumbs("current")}
        </span>
      </nav>

      <div className="mt-4 max-w-full overflow-x-auto">
        <Segmented value={tab} onValueChange={go} aria-label={tAccounts("tabs.label")}>
          <SegmentedItem value="codes">
            <Lock aria-hidden />
            {tAccounts("tabs.codes")}
          </SegmentedItem>
          <SegmentedItem value="invites">
            <Bell aria-hidden />
            {tAccounts("tabs.invites")}
          </SegmentedItem>
          <SegmentedItem value="students">
            <UsersRound aria-hidden />
            {tAccounts("tabs.students")}
          </SegmentedItem>
        </Segmented>
      </div>

      {tab === "codes" && <CodesTab startOpen />}
      {tab === "invites" && <InvitesTab startOpen startRole="student" />}
      {tab === "students" && (
        <CreateStudentPageView showBreadcrumb={false} onSwitchToInvites={() => go("invites")} />
      )}
    </>
  );
}
