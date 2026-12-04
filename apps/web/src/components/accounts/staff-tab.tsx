"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, UserRoundMinus, UserRoundPlus, X } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError } from "@/components/auth/fields";
import { useShellData } from "@/components/shell/shell-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { type StaffMember, staffState, useStaff, useStaffChange } from "@/lib/assistants";
import { ApiError } from "@/lib/browser-api";

const th = "border-b-2 border-line px-2 pb-2.5 text-start text-[13px] font-semibold whitespace-nowrap text-ink-2";
const td = "border-b border-line px-2 py-3 align-middle group-last:border-b-0";
const STATE = { active: "ok", mustChange: "warn", suspended: "bad" } as const;
const reasonOf = (e: unknown) => (e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined);
const quiet = (e: unknown) => e instanceof ApiError && (e.status === 401 || e.status === 403);

/** accounts.html `.v-staff` (teacher only): the academy's teachers and assistants, add and remove assistants. */
export function StaffTab({ onInvite }: { onInvite: () => void }) {
  const t = useTranslations("staff");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<StaffMember | null>(null);
  const list = useStaff();
  const teachers = list.data?.pages[0]?.teachers ?? [];
  const assistants = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section aria-labelledby="t-staff">
      <div className="mt-[26px] mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="t-staff" tabIndex={-1} className="text-2xl font-extrabold outline-none max-tablet:text-[19px]">
            {t("title")}
          </h2>
          <p className="text-sm text-ink-2">{t("lead")}</p>
        </div>
        <Button onClick={() => setAdding(true)} className="min-h-11 px-[18px] text-base">
          <UserRoundPlus aria-hidden />
          {t("add")}
        </Button>
      </div>

      {list.isError ? (
        <Alert variant="danger">
          <AlertTitle>{t("loadError")}</AlertTitle>
          <AlertDescription>
            <Button variant="light" size="sm" onClick={() => void list.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <Card>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-[14.5px]">
              <caption className="sr-only">{t("title")}</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>{t("table.person")}</th>
                  <th scope="col" className={th}>{t("table.role")}</th>
                  <th scope="col" className={th}>{t("table.account")}</th>
                  <th scope="col" className={th}>{t("table.lastSignIn")}</th>
                  <th scope="col" className={th}>
                    <span className="sr-only">{t("table.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.isPending
                  ? [0, 1, 2].map((i) => (
                      <tr key={i}>
                        <td colSpan={5} className="px-2 py-3">
                          <Skeleton className="h-6" />
                        </td>
                      </tr>
                    ))
                  : [...teachers, ...assistants].map((m) => <StaffRow key={m.id} member={m} onRemove={() => setRemoving(m)} />)}
              </tbody>
            </table>
          </div>
          {list.isSuccess && assistants.length === 0 && <p className="mt-3 text-sm text-ink-2">{t("none")}</p>}
          {list.hasNextPage && (
            <div className="mt-3.5 flex justify-center">
              <Button variant="light" size="sm" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
                {t("more")}
              </Button>
            </div>
          )}
        </Card>
      )}

      <div className="mt-[18px] grid grid-cols-2 gap-3.5 max-[760px]:grid-cols-1">
        <Rights title={t("can.title")} items={["content", "students", "requests", "time"].map((k) => t(`can.${k}`))} yes />
        <Rights title={t("only.title")} items={["assistants", "codes", "courses", "settings"].map((k) => t(`only.${k}`))} />
      </div>

      <AddAssistantDialog
        open={adding}
        onOpenChange={setAdding}
        onInvite={() => {
          setAdding(false);
          onInvite();
        }}
      />
      <RemoveDialog member={removing} onOpenChange={(open) => !open && setRemoving(null)} />
    </section>
  );
}

function StaffRow({ member: m, onRemove }: { member: StaffMember; onRemove: () => void }) {
  const t = useTranslations("staff");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const me = useShellData()?.person.email === m.email;
  const state = staffState(m);
  const last = m.lastSignInAt && new Date(m.lastSignInAt);
  return (
    <tr className="group">
      <td className={td}>
        <span className="flex items-center gap-2.5">
          <Avatar kind={m.role} initial={m.name.slice(0, 1)} className="size-[38px] bg-paper text-[15px]" />
          <span className="min-w-0">
            <b className="block font-semibold">
              <bdi>{m.name}</bdi>
            </b>
            <small dir="ltr" className="block text-start text-[12.5px] text-ink-2">
              {m.email}
            </small>
          </span>
        </span>
      </td>
      <td className={td}>
        <Badge variant={m.role === "teacher" ? "warn" : "info"} className="text-xs">
          {t(`roles.${m.role}`)}
        </Badge>
      </td>
      <td className={td}>
        <Badge variant={STATE[state]} className="text-xs">
          {t(`state.${state}`)}
        </Badge>
      </td>
      <td className={`${td} text-ink-2`}>
        {/* A recent sign-in reads "2 hours ago", an older one a date. */}
        {!last
          ? t("never")
          : now.getTime() - last.getTime() < 7 * 86_400_000
            ? format.relativeTime(last, now)
            : format.dateTime(last, { day: "numeric", month: "short", year: "numeric" })}
      </td>
      <td className={`${td} text-end`}>
        {me ? (
          <span className="text-[12.5px] text-ink-2">{t("you")}</span>
        ) : (
          m.role === "assistant" && (
            <Button variant="light" size="sm" onClick={onRemove} aria-label={t("removeFor", { name: m.name })}>
              {t("remove")}
            </Button>
          )
        )}
      </td>
    </tr>
  );
}

/** accounts.html `.perm`: what an assistant can do, and what only the teacher can. */
function Rights({ title, items, yes = false }: { title: string; items: string[]; yes?: boolean }) {
  const Icon = yes ? Check : X;
  return (
    <Card>
      <h3 className="text-[17px] font-bold">{title}</h3>
      <ul className="mt-2 grid gap-1.5 text-sm">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <Icon aria-hidden className={`mt-[3px] size-[17px] flex-none ${yes ? "text-[#22694F]" : "text-[#B8341A]"}`} />
            {item}
          </li>
        ))}
      </ul>
    </Card>
  );
}

// The API's own rules (AssistantCreateSchema): a name of 2+, a valid email, a password of 12+.
const addSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().pipe(z.email()),
  temporaryPassword: z.string().min(12).max(128),
});

/** accounts.html `#staff-dlg`: a new assistant account with a first password they change at first sign-in. */
function AddAssistantDialog({ open, onOpenChange, onInvite }: { open: boolean; onOpenChange: (open: boolean) => void; onInvite: () => void }) {
  const t = useTranslations("staff.form");
  const change = useStaffChange();
  const form = useForm({ resolver: zodResolver(addSchema), defaultValues: { name: "", email: "", temporaryPassword: "" } });
  const { errors } = form.formState;
  const close = (next: boolean) => {
    if (!next) form.reset();
    onOpenChange(next);
  };

  const submit = form.handleSubmit((v) =>
    change.mutate(
      { kind: "create", ...v },
      {
        onSuccess: () => {
          toast(t("added"), { icon: <Check /> });
          close(false);
        },
        onError: (e) => {
          const reason = reasonOf(e);
          if (reason === "USE_INVITATION") form.setError("email", { type: "invite" }, { shouldFocus: true });
          else if (reason === "MEMBERSHIP_ALREADY_EXISTS") form.setError("email", { type: "member" }, { shouldFocus: true });
          else if (!quiet(e)) toast(t("failed"));
        },
      },
    ),
  );

  const emailError = errors.email && (errors.email.type === "invite" ? t("useInvitation") : errors.email.type === "member" ? t("member") : t("emailError"));
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent aria-describedby={undefined}>
        <form noValidate onSubmit={submit} className="grid gap-4">
          <DialogTitle>{t("title")}</DialogTitle>
          <div className="grid gap-2">
            <Label htmlFor="sd-name">{t("name")}</Label>
            <Input id="sd-name" autoComplete="off" aria-invalid={errors.name ? true : undefined} aria-describedby="err-sdn" {...form.register("name")} />
            <FieldError id="err-sdn">{errors.name && t("nameError")}</FieldError>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sd-email">{t("email")}</Label>
            <Input
              id="sd-email"
              type="email"
              dir="ltr"
              autoComplete="off"
              aria-invalid={emailError ? true : undefined}
              aria-describedby="err-sde"
              {...form.register("email")}
            />
            <FieldError id="err-sde">{emailError}</FieldError>
            {errors.email?.type === "invite" && (
              <Button type="button" variant="light" size="sm" className="justify-self-start" onClick={onInvite}>
                {t("inviteInstead")}
              </Button>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sd-pass">{t("password")}</Label>
            <Input
              id="sd-pass"
              type="text"
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errors.temporaryPassword ? true : undefined}
              aria-describedby="hint-sdp err-sdp"
              {...form.register("temporaryPassword")}
            />
            <span id="hint-sdp" className="text-[13.5px] text-ink-3">
              {t("passwordHint")}
            </span>
            <FieldError id="err-sdp">{errors.temporaryPassword && t("passwordError")}</FieldError>
          </div>
          <DialogActions>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {t("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" busy={change.isPending}>
              {t("submit")}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Design §5: removing an assistant asks first; their access here ends at once. */
function RemoveDialog({ member, onOpenChange }: { member: StaffMember | null; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("staff.removeDialog");
  const change = useStaffChange();
  const removed = useRef(false);
  return (
    <AlertDialog open={member !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(e) => {
          // The row and its button are gone, so focus goes to the tab's heading instead of the page top.
          if (!removed.current) return;
          removed.current = false;
          e.preventDefault();
          document.getElementById("t-staff")?.focus();
        }}
      >
        <AlertDialogTitle>{member && t("title", { name: member.name })}</AlertDialogTitle>
        <AlertDialogDescription>{t("body")}</AlertDialogDescription>
        <AlertDialogActions>
          <AlertDialogCancel asChild>
            <Button variant="ghost">{t("cancel")}</Button>
          </AlertDialogCancel>
          <Button
            variant="danger"
            busy={change.isPending}
            onClick={() =>
              member &&
              change.mutate(
                { kind: "remove", id: member.id },
                {
                  onSuccess: () => {
                    removed.current = true;
                    toast(t("done"), { icon: <Check /> });
                    onOpenChange(false);
                  },
                  onError: (e) => {
                    // Already removed by someone else: the list is refreshed either way.
                    if (!quiet(e)) toast(t(e instanceof ApiError && e.status === 404 ? "gone" : "failed"));
                    onOpenChange(false);
                  },
                },
              )
            }
          >
            <UserRoundMinus aria-hidden />
            {t("confirm")}
          </Button>
        </AlertDialogActions>
      </AlertDialogContent>
    </AlertDialog>
  );
}
