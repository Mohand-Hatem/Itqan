"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  KeyRound,
  MoreHorizontal,
  Search,
  ShieldBan,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
  UserSearch,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import type { AdminMember } from "@itqan/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  mapMemberError,
  useAdminMembers,
  useRemoveAdminMember,
  useUpdateAdminMember,
  useUpdateAdminUserStatus,
  type MemberRoleFilter,
  type MemberStatusFilter,
} from "@/lib/admin-tenant-detail";
import { cn } from "@/lib/utils";
import { AddMemberDialog, InviteStaffDialog } from "./add-member-dialog";
import { SetPasswordDialog } from "./set-password-dialog";
import { StudentRescueDialog } from "./student-rescue-dialog";

const ROLE_FILTERS: readonly MemberRoleFilter[] = ["staff", "teacher", "assistant", "student", "all"];
const STATUS_FILTERS: readonly MemberStatusFilter[] = ["all", "active", "suspended"];

type PendingAction =
  | { kind: "role"; member: AdminMember; targetRole: "teacher" | "assistant" }
  | { kind: "membershipStatus"; member: AdminMember; targetStatus: "active" | "suspended" }
  | { kind: "userStatus"; member: AdminMember; targetStatus: "active" | "suspended" }
  | { kind: "remove"; member: AdminMember };

const initialOf = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "?";

/** Academy members, staff invitations, role switches, suspension, and password resets (10R.4–6, 6.12b). */
export function TenantMembersTab({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin.detail.members");
  const tDetail = useTranslations("admin.detail");

  const [roleFilter, setRoleFilter] = useState<MemberRoleFilter>("staff");
  const [statusFilter, setStatusFilter] = useState<MemberStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<AdminMember | null>(null);
  const [rescueMembershipId, setRescueMembershipId] = useState<string | null>(null);

  const membersQuery = useAdminMembers(tenantId, { role: roleFilter, status: statusFilter, q: search });
  const updateMember = useUpdateAdminMember(tenantId);
  const removeMember = useRemoveAdminMember(tenantId);
  const updateUserStatus = useUpdateAdminUserStatus(tenantId);

  const members = useMemo(
    () => membersQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [membersQuery.data],
  );

  const isMutating = updateMember.isPending || removeMember.isPending || updateUserStatus.isPending;

  const executePending = async () => {
    if (!pendingAction) return;
    const action = pendingAction;
    try {
      if (action.kind === "role") {
        await updateMember.mutateAsync({
          membershipId: action.member.membershipId,
          patch: { role: action.targetRole },
        });
        toast.success(t("toast.roleUpdated", { name: action.member.name }));
      } else if (action.kind === "membershipStatus") {
        await updateMember.mutateAsync({
          membershipId: action.member.membershipId,
          patch: { status: action.targetStatus },
        });
        toast.success(t("toast.membershipUpdated", { name: action.member.name }));
      } else if (action.kind === "userStatus") {
        const res = await updateUserStatus.mutateAsync({
          userId: action.member.userId,
          status: action.targetStatus,
        });
        toast.success(
          action.targetStatus === "suspended"
            ? t("toast.userSuspended", { name: action.member.name, sessions: res.sessionsEvicted })
            : t("toast.userActivated", { name: action.member.name }),
        );
      } else if (action.kind === "remove") {
        const res = await removeMember.mutateAsync(action.member.membershipId);
        toast.success(t("toast.removed", { name: action.member.name, sessions: res.sessionsEnded }));
      }
      setPendingAction(null);
    } catch (err) {
      toast.error(t(`errors.${mapMemberError(err)}`));
      setPendingAction(null);
    }
  };

  const confirmCopy = (action: PendingAction | null) => {
    if (!action) return { title: "", body: "", danger: false };
    if (action.kind === "role") {
      return {
        title: t("confirm.roleTitle", { name: action.member.name }),
        body: t("confirm.roleBody", {
          name: action.member.name,
          from: t(`roles.${action.member.role}`),
          to: t(`roles.${action.targetRole}`),
        }),
        danger: action.member.role === "teacher",
      };
    }
    if (action.kind === "membershipStatus") {
      const suspending = action.targetStatus === "suspended";
      return {
        title: t(suspending ? "confirm.membershipSuspendTitle" : "confirm.membershipActivateTitle", {
          name: action.member.name,
        }),
        body: t(suspending ? "confirm.membershipSuspendBody" : "confirm.membershipActivateBody"),
        danger: suspending,
      };
    }
    if (action.kind === "userStatus") {
      const suspending = action.targetStatus === "suspended";
      return {
        title: t(suspending ? "confirm.userSuspendTitle" : "confirm.userActivateTitle", {
          name: action.member.name,
        }),
        body: t(suspending ? "confirm.userSuspendBody" : "confirm.userActivateBody", {
          name: action.member.name,
        }),
        danger: suspending,
      };
    }
    return {
      title: t("confirm.removeTitle", { name: action.member.name }),
      body: t("confirm.removeBody"),
      danger: true,
    };
  };

  const modal = confirmCopy(pendingAction);

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader className="mb-0">
          <div className="me-auto min-w-0">
            <CardTitle>{t("title")}</CardTitle>
            <CardDescription className="mt-1">{t("desc")}</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <InviteStaffDialog tenantId={tenantId} />
            <AddMemberDialog tenantId={tenantId} />
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-ink-2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="ps-10"
            />
          </div>

          <div role="group" aria-label={t("statusFilter.all")} className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                onClick={() => setStatusFilter(s)}
                className={cn(
                  "min-h-10 rounded-full border-2 px-3 text-xs font-semibold transition-colors",
                  statusFilter === s
                    ? "border-ink bg-ink text-paper"
                    : "border-line bg-paper text-ink-2 hover:border-ink/40 hover:text-ink",
                )}
              >
                {t(`statusFilter.${s}`)}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label={t("roleFilter.all")} className="flex flex-wrap items-center gap-1.5">
          {ROLE_FILTERS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={roleFilter === r}
              onClick={() => setRoleFilter(r)}
              className={cn(
                "min-h-9 rounded-full border-2 px-3.5 text-sm font-semibold transition-colors",
                roleFilter === r
                  ? "border-ink bg-sun-tint text-ink"
                  : "border-line bg-paper text-ink-2 hover:border-ink/40 hover:text-ink",
              )}
            >
              {t(`roleFilter.${r}`)}
            </button>
          ))}
        </div>
      </div>

      {membersQuery.isPending ? (
        <div className="grid gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="h-24 animate-pulse bg-[#F4EFE4]" />
          ))}
        </div>
      ) : membersQuery.isError ? (
        <Alert variant="danger">
          <AlertTitle>{tDetail("errorTitle")}</AlertTitle>
          <AlertDescription>
            <p>{tDetail("errorBody")}</p>
            <Button type="button" size="sm" variant="light" onClick={() => membersQuery.refetch()}>
              {tDetail("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : members.length === 0 ? (
        <Card className="flex flex-col items-center gap-2.5 py-10 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-sun-tint text-ink">
            <Users aria-hidden className="size-6" />
          </div>
          <h3 className="font-display text-lg font-extrabold">{t("emptyTitle")}</h3>
          <p className="max-w-md text-sm text-ink-2">{t("emptyBody")}</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-3">
            {members.map((member) => {
              const isStaff = member.role === "teacher" || member.role === "assistant";
              return (
                <Card key={member.membershipId} className="flex flex-wrap items-center gap-3.5 py-4">
                  <Avatar kind={member.role} initial={initialOf(member.name)} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-display text-base font-extrabold text-ink">{member.name}</span>
                      <Badge variant={member.role === "teacher" ? "info" : "off"}>
                        {t(`roles.${member.role}`)}
                      </Badge>
                      <Badge variant={member.status === "active" ? "ok" : "warn"}>
                        {t(`membershipStatus.${member.status}`)}
                      </Badge>
                      {member.userStatus !== "active" && (
                        <Badge variant={member.userStatus === "suspended" ? "bad" : "warn"}>
                          {t(`userStatus.${member.userStatus}`)}
                        </Badge>
                      )}
                      {member.mustChangePassword && <Badge variant="warn">{t("mustChangePassword")}</Badge>}
                    </div>
                    <p dir="ltr" className="mt-0.5 truncate text-start text-[13.5px] text-ink-2">
                      {member.email}
                    </p>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" size="sm" variant="light" aria-label={t("actions.menu")}>
                        <MoreHorizontal aria-hidden className="size-4" />
                        <span className="max-tablet:sr-only">{t("actions.menu")}</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {isStaff && (
                        <DropdownMenuItem
                          onSelect={() =>
                            setPendingAction({
                              kind: "role",
                              member,
                              targetRole: member.role === "teacher" ? "assistant" : "teacher",
                            })
                          }
                        >
                          <ArrowLeftRight />
                          {member.role === "teacher" ? t("actions.makeAssistant") : t("actions.makeTeacher")}
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuItem
                        onSelect={() =>
                          setPendingAction({
                            kind: "membershipStatus",
                            member,
                            targetStatus: member.status === "active" ? "suspended" : "active",
                          })
                        }
                      >
                        {member.status === "active" ? <UserX /> : <UserCheck />}
                        {member.status === "active"
                          ? t("actions.suspendMembership")
                          : t("actions.activateMembership")}
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onSelect={() =>
                          setPendingAction({
                            kind: "userStatus",
                            member,
                            targetStatus: member.userStatus === "suspended" ? "active" : "suspended",
                          })
                        }
                      >
                        {member.userStatus === "suspended" ? <ShieldCheck /> : <ShieldBan />}
                        {member.userStatus === "suspended"
                          ? t("actions.activateAccount")
                          : t("actions.suspendAccount")}
                      </DropdownMenuItem>

                      <DropdownMenuItem onSelect={() => setPasswordTarget(member)}>
                        <KeyRound />
                        {t("actions.setPassword")}
                      </DropdownMenuItem>

                      {!isStaff && (
                        <DropdownMenuItem onSelect={() => setRescueMembershipId(member.membershipId)}>
                          <UserSearch />
                          {t("actions.rescueStudent")}
                        </DropdownMenuItem>
                      )}

                      {isStaff && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="danger"
                            onSelect={() => setPendingAction({ kind: "remove", member })}
                          >
                            <UserMinus />
                            {t("actions.removeStaff")}
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </Card>
              );
            })}
          </div>

          {membersQuery.hasNextPage && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="light"
                busy={membersQuery.isFetchingNextPage}
                onClick={() => membersQuery.fetchNextPage()}
              >
                {t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}

      <SetPasswordDialog
        tenantId={tenantId}
        member={passwordTarget}
        onClose={() => setPasswordTarget(null)}
      />

      <StudentRescueDialog
        tenantId={tenantId}
        membershipId={rescueMembershipId}
        onClose={() => setRescueMembershipId(null)}
      />

      <AlertDialog open={pendingAction !== null} onOpenChange={(open) => !open && setPendingAction(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>{modal.title}</AlertDialogTitle>
          <AlertDialogDescription>{modal.body}</AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogCancel asChild>
              <Button type="button" variant="light" disabled={isMutating}>
                {t("confirm.cancel")}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant={modal.danger ? "danger" : "primary"}
                busy={isMutating}
                onClick={(e) => {
                  e.preventDefault();
                  void executePending();
                }}
              >
                {t("confirm.confirmButton")}
              </Button>
            </AlertDialogAction>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
