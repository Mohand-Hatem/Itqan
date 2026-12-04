"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { LanguageSwitch } from "@/components/language-switch";
import { BellMenu } from "@/components/notifications/bell-menu";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ShellData } from "@/lib/shell-data";
import { titleKeyOf } from "./nav";
import { useSignOut } from "./use-sign-out";

const initialOf = (name: string) => [...name.trim()][0] ?? "?";

// docs/11-design.md §4, dash.css `.dash-bar`. `menuButton` is the phone drawer's trigger (≤980px).
export function TopBar({ data, menuButton }: { data: ShellData; menuButton: React.ReactNode }) {
  const t = useTranslations();
  const signOut = useSignOut();
  const role = t(`shell.roles.${data.person.role}`);

  return (
    <header className="flex items-center gap-3 border-b border-line pt-[22px] pb-[18px] max-tablet:gap-1.5">
      {menuButton}
      <h1 className="me-auto min-w-0 truncate text-[30px] font-extrabold max-wide:text-[26px] max-desk:text-[24px] max-tablet:text-[21px]">
        {t(titleKeyOf(usePathname()))}
      </h1>

      <LanguageSwitch className="min-h-12 min-w-11 rounded-full border-2 border-line bg-paper px-3.5 text-sm font-semibold transition-colors duration-180 hover:border-ink hover:bg-sun-tint max-tablet:min-h-11 max-tablet:px-2.5 max-tablet:text-[13px]" />

      <BellMenu />

      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("shell.accountOf", { name: data.person.name, role })}
          className="group/me flex min-h-[52px] items-center gap-2.5 rounded-full bg-paper p-[5px] pe-3.5 text-start shadow-card transition-colors duration-180 hover:bg-sun-tint max-wide:pe-[5px] max-tablet:min-h-11 max-tablet:p-px"
        >
          <Avatar kind={data.person.role} initial={initialOf(data.person.name)} className="max-tablet:size-10" />
          <span className="max-wide:hidden">
            <b className="block text-[14.5px] leading-[1.3] whitespace-nowrap">{data.person.name}</b>
            <small className="block text-[12.5px] leading-[1.3] whitespace-nowrap text-ink-2">{role}</small>
          </span>
          <ChevronDown
            aria-hidden
            className="size-[18px] text-ink-2 transition-[rotate] duration-200 ease-brand group-data-[state=open]/me:rotate-180 max-wide:hidden"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label={t("shell.account")}>
          <div className="flex items-center gap-2.5 px-2.5 pt-2 pb-2.5">
            <Avatar kind={data.person.role} initial={initialOf(data.person.name)} />
            <span className="min-w-0">
              <b className="block text-[14.5px] leading-[1.3]">{data.person.name}</b>
              <small dir="ltr" className="block text-start text-[12.5px] text-ink-2">
                {data.person.email}
              </small>
            </span>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/profile">
              <UserRound /> {t("shell.myProfile")}
            </Link>
          </DropdownMenuItem>
          {data.permissions.canManageSettings && (
            <DropdownMenuItem asChild>
              <Link href="/profile#academy">
                <Settings /> {t("shell.academySettings")}
                <span className="ms-auto rounded-full bg-sun-tint px-2 py-0.5 text-[11.5px] font-semibold text-[#7A5200]">
                  {t("shell.teacherOnly")}
                </span>
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="danger" onSelect={signOut}>
            <LogOut /> {t("shell.nav.signOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
