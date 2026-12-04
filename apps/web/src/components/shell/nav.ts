// The dashboard's sections (docs/11-design.md §4, screens/dashboard/shared/dash.js), shared by the side nav and the phone drawer.
import {
  Bell,
  ClipboardCheck,
  Inbox,
  Info,
  LayoutDashboard,
  LibraryBig,
  Megaphone,
  MessageSquare,
  UserRoundCog,
  UserRoundPlus,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

/** Counts the shell can show; each comes with its own page's step (and live with SSE, 9.1). */
export type ShellCounts = Partial<Record<"requests" | "questions" | "unread", number>>;

export type NavItem = { href: string; labelKey: string; icon: LucideIcon; count?: keyof ShellCounts };

export const NAV: readonly NavItem[] = [
  { href: "/", labelKey: "shell.nav.overview", icon: LayoutDashboard },
  { href: "/courses", labelKey: "shell.nav.courses", icon: LibraryBig },
  { href: "/quizzes", labelKey: "shell.nav.quizzes", icon: ClipboardCheck },
  { href: "/requests", labelKey: "shell.nav.requests", icon: Inbox, count: "requests" },
  { href: "/questions", labelKey: "shell.nav.questions", icon: MessageSquare, count: "questions" },
  { href: "/announcements", labelKey: "shell.nav.announcements", icon: Megaphone },
  { href: "/accounts", labelKey: "shell.nav.accounts", icon: UsersRound },
  { href: "/notifications", labelKey: "shell.nav.notifications", icon: Bell, count: "unread" },
  { href: "/profile", labelKey: "shell.nav.profile", icon: UserRoundCog },
];

export const NEW_STUDENT: NavItem = { href: "/students/new", labelKey: "shell.nav.newStudent", icon: UserRoundPlus };
export const NAV_FOOT: NavItem = { href: "/guide", labelKey: "shell.nav.guide", icon: Info };

const within = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** The nav entry a page belongs to: one student and one code batch live under Accounts, as in the screens. */
export function currentHref(path: string): string | null {
  if (path === "/") return "/";
  if (path === NEW_STUDENT.href) return NEW_STUDENT.href;
  if (within(path, "/students") || within(path, "/codes")) return "/accounts";
  if (within(path, NAV_FOOT.href)) return NAV_FOOT.href;
  return NAV.find((i) => i.href !== "/" && within(path, i.href))?.href ?? null;
}

/** Message key of the top bar's h1 (each screen's h1). */
export function titleKeyOf(path: string): string {
  const href = currentHref(path);
  if (href === "/") return "titles.dashboard";
  if (href === NAV_FOOT.href) return "titles.guide";
  if (href === NEW_STUDENT.href) return NEW_STUDENT.labelKey;
  return NAV.find((i) => i.href === href)?.labelKey ?? "shell.dashboard";
}

/** The side nav's collapsed state is kept in this cookie so the first paint is already right. */
export const SIDE_COOKIE = "itqan_side";
export const isCollapsed = (value: string | undefined) => value === "mini";
