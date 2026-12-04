"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Clock3, LogIn, MailX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { PASSWORD_TOO_SHORT } from "@itqan/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { AUTH_TITLE } from "./auth-ids";
import { BigIcon, FieldError, Lead, linkButton, PasswordInput, PasswordRules, STAFF_MIN, StepHeading } from "./fields";

export type JoinProblem = "notFound" | "expired" | "revoked" | "used" | "member" | "student" | "notAvailable";
export type JoinInvite = { token: string; email: string; role: "teacher" | "assistant"; academy: string; userExists: boolean };

const newSchema = z
  .object({ name: z.string().trim().min(2).max(100), password: z.string().min(STAFF_MIN).max(128), repeat: z.string() })
  .refine((v) => v.repeat === v.password, { path: ["repeat"] });
const existingSchema = z.object({ password: z.string().min(1).max(256) });

const reasonOf = (body: unknown) => (body as { reason?: string } | null)?.reason;

/**
 * Step 6.4, staff side: the dashboard's /join, on the sign-in page's frame (docs/11-design.md §13).
 * A new person picks a name and password (POST /api/register); someone with an account types its
 * password (POST /api/invitations/accept-with-password). Either way they then sign in.
 */
export function JoinForm({ invite }: { invite: JoinInvite }) {
  const [state, setState] = useState<"form" | "done" | JoinProblem>("form");
  if (state === "done") return <JoinDone academy={invite.academy} />;
  if (state !== "form") return <JoinProblemCard problem={state} moved />;
  return invite.userExists ? <ExistingForm invite={invite} onDone={setState} /> : <NewForm invite={invite} onDone={setState} />;
}

type FormProps = { invite: JoinInvite; onDone: (s: "done" | JoinProblem) => void };

/** The academy, the role and the invited email (read only: the link is for that mailbox). */
function Intro({ invite }: { invite: JoinInvite }) {
  const t = useTranslations();
  return (
    <>
      <StepHeading id={AUTH_TITLE}>
        <bdi>{t("join.heading", { academy: invite.academy })}</bdi>
      </StepHeading>
      <Lead>
        {t("join.invitedAs", { role: invite.role })} {t(invite.userExists ? "join.existingLead" : "join.newLead")}
      </Lead>
      <div className="mb-[18px] grid gap-2">
        <Label htmlFor="j-email">{t("auth.email")}</Label>
        <Input id="j-email" type="email" dir="ltr" value={invite.email} readOnly className="bg-[#fbf5e8]" />
      </div>
    </>
  );
}

function NewForm({ invite, onDone }: FormProps) {
  const t = useTranslations();
  const router = useRouter();
  const form = useForm({ resolver: zodResolver(newSchema), defaultValues: { name: "", password: "", repeat: "" } });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async ({ name, password }) => {
    try {
      const res = await callApi("/register", { token: invite.token, name, password });
      const reason = reasonOf(res.body);
      if (res.status < 300) onDone("done");
      else if (reason === PASSWORD_TOO_SHORT) form.setError("password", { type: "min" }, { shouldFocus: true });
      // The link changed since it was checked (used, cancelled, an account made meanwhile): check it again.
      else if (reason === "INVITATION_NOT_AVAILABLE" || reason === "USER_ALREADY_EXISTS") router.refresh();
            else toast.error(t("auth.failed"));
    } catch {
      toast.error(t("auth.failed"));
    }
  });
  return (
    <div>
      <Intro invite={invite} />
      <form noValidate onSubmit={submit} className="grid">
        <div className="grid gap-2">
          <Label htmlFor="j-name">{t("join.name")}</Label>
          <Input
            id="j-name"
            autoComplete="name"
            required
            maxLength={100}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby="j-name-hint err-j-name"
            {...form.register("name")}
          />
          <span id="j-name-hint" className="text-[13.5px] text-ink-3">
            {t("join.nameHint")}
          </span>
          <FieldError id="err-j-name">{errors.name && t("join.nameError")}</FieldError>
        </div>
        <div className="mt-[18px] grid gap-2">
          <Label htmlFor="j-pass">{t("join.password")}</Label>
          <PasswordInput
            id="j-pass"
            autoComplete="new-password"
            required
            minLength={STAFF_MIN}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="j-rules err-j-pass"
            {...form.register("password")}
          />
          <PasswordRules id="j-rules" value={form.watch("password")} />
          <FieldError id="err-j-pass">{errors.password && t("auth.newPasswordError", { min: STAFF_MIN })}</FieldError>
        </div>
        <div className="mt-[18px] grid gap-2">
          <Label htmlFor="j-repeat">{t("auth.repeat")}</Label>
          <Input
            id="j-repeat"
            type="password"
            autoComplete="new-password"
            required
            aria-invalid={errors.repeat ? true : undefined}
            aria-describedby="err-j-repeat"
            {...form.register("repeat")}
          />
          <FieldError id="err-j-repeat">{errors.repeat && t("auth.mismatch")}</FieldError>
        </div>
        <div className="mt-[26px] grid gap-3">
          <Button type="submit" busy={isSubmitting} className="w-full">
            {t("join.create")}
          </Button>
        </div>
      </form>
    </div>
  );
}

function ExistingForm({ invite, onDone }: FormProps) {
  const t = useTranslations();
  const router = useRouter();
  const form = useForm({ resolver: zodResolver(existingSchema), defaultValues: { password: "" } });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async ({ password }) => {
    try {
      const res = await callApi("/invitations/accept-with-password", { token: invite.token, password });
      const reason = reasonOf(res.body);
      if (res.status < 300) onDone("done");
      else if (res.status === 401) form.setError("password", { type: "wrong" }, { shouldFocus: true });
      else if (reason === "EMAIL_NOT_AVAILABLE") onDone("notAvailable");
      else if (reason === "MEMBERSHIP_ALREADY_EXISTS") onDone("member");
      else if (reason === "INVITATION_NOT_AVAILABLE") router.refresh();
      else toast.error(t("auth.failed"));
    } catch {
      toast.error(t("auth.failed"));
    }
  });
  return (
    <div>
      <Intro invite={invite} />
      <form noValidate onSubmit={submit} className="grid">
        <div className="grid gap-2">
          <Label htmlFor="j-pass">
            {t("join.password")}
            <Link href="/forgot-password" className="-my-[11px] py-[11px] text-sm font-medium text-blue">
              {t("login.forgot")}
            </Link>
          </Label>
          <PasswordInput
            id="j-pass"
            autoComplete="current-password"
            required
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="err-j-pass"
            {...form.register("password")}
          />
          <FieldError id="err-j-pass">{errors.password && t(errors.password.type === "wrong" ? "join.wrongPassword" : "login.passwordError")}</FieldError>
        </div>
        <div className="mt-[26px] grid gap-3">
          <Button type="submit" busy={isSubmitting} className="w-full">
            {t("join.accept")}
          </Button>
        </div>
      </form>
    </div>
  );
}

function JoinDone({ academy }: { academy: string }) {
  const t = useTranslations();
  return (
    <div className="animate-[enter_.6s_var(--ease-out)_both]">
      <BigIcon tone="ok">
        <Check />
      </BigIcon>
      <StepHeading id={AUTH_TITLE} focus>
        <bdi>{t("join.done.heading", { academy })}</bdi>
      </StepHeading>
      <Lead>{t("join.done.lead")}</Lead>
      <Button asChild className="w-full">
        <Link href="/login">
          <LogIn aria-hidden />
          {t("auth.signIn")}
        </Link>
      </Button>
    </div>
  );
}

/** Why the link can't be used here, and the one thing to do next. */
export function JoinProblemCard({ problem, moved = false }: { problem: JoinProblem; moved?: boolean }) {
  const t = useTranslations();
  const signIn = problem === "used" || problem === "member";
  return (
    <div className={moved ? "animate-[enter_.6s_var(--ease-out)_both]" : undefined}>
      <BigIcon tone="warn">{problem === "expired" ? <Clock3 /> : <MailX />}</BigIcon>
      <StepHeading id={AUTH_TITLE} focus={moved}>
        {t(`join.problem.${problem}.heading`)}
      </StepHeading>
      <Lead>{t(`join.problem.${problem}.lead`)}</Lead>
      {signIn ? (
        <Button asChild className="w-full">
          <Link href="/login">
            <LogIn aria-hidden />
            {t("auth.signIn")}
          </Link>
        </Button>
      ) : (
        <Link href="/login" className={linkButton}>
          {t("auth.backToSignIn")}
        </Link>
      )}
    </div>
  );
}
