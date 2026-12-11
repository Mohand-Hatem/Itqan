"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT } from "@itqan/shared";
import { BookOpen, CheckCircle2, Clock3, MailX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { reasonOf } from "@/lib/sign-in";
import { FieldError, PasswordField } from "./auth-fields";

export type StudentJoinProblem =
  | "notFound"
  | "expired"
  | "revoked"
  | "used"
  | "member"
  | "staff"
  | "notAvailable";

export type StudentJoinInvite = {
  token: string;
  email: string;
  academy: string;
  userExists: boolean;
  courses: { id: string; title: string }[];
};

const newStudentSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    password: z.string().min(PASSWORD_MIN_LENGTH.student).max(128),
    repeat: z.string(),
    phone: z.string().trim().max(40).optional(),
  })
  .refine((v) => v.password === v.repeat, { path: ["repeat"] });

const existingStudentSchema = z.object({
  password: z.string().min(1).max(256),
});

export function JoinProblemCard({ problem }: { problem: StudentJoinProblem }) {
  const t = useTranslations("join");
  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const canSignIn = problem === "used" || problem === "member";

  return (
    <div className="space-y-5">
      <div className="flex size-12 items-center justify-center rounded-xl bg-warning-bg text-warning-text">
        {problem === "expired" ? <Clock3 className="size-6" aria-hidden="true" /> : <MailX className="size-6" aria-hidden="true" />}
      </div>
      <div className="space-y-2">
        <h1 className="font-display text-[24px] font-bold text-primary">
          {t(`problem.${problem}Title`)}
        </h1>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {t(`problem.${problem}Body`)}
        </p>
      </div>
      <Button asChild variant={canSignIn ? "primary" : "outline"} className="w-full">
        <Link href="/login">{canSignIn ? tCommon("signIn") : tAuth("backToSignIn")}</Link>
      </Button>
    </div>
  );
}

function InviteSummary({ invite }: { invite: StudentJoinInvite }) {
  const t = useTranslations("join");
  const tAuth = useTranslations("auth");
  return (
    <div className="mb-6 space-y-4">
      <div className="space-y-1.5">
        <h1 className="font-display text-[26px] leading-[36px] font-bold text-primary sm:text-[30px]">
          <bdi>{t("title", { academy: invite.academy })}</bdi>
        </h1>
        <p className="text-[15px] leading-[25px] text-muted-foreground">
          {invite.userExists ? t("existingLead") : t("newLead")}
        </p>
      </div>

      {invite.courses.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-border bg-surface-low p-4">
          <div className="flex items-center gap-2 text-[13.5px] font-medium text-muted-foreground">
            <BookOpen className="size-4 text-primary" aria-hidden="true" />
            <span>{t("coursesLabel")}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {invite.courses.map((course) => (
              <Badge key={course.id} variant="primary">
                <bdi>{course.title}</bdi>
              </Badge>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="join-email">{tAuth("email")}</Label>
        <Input id="join-email" type="email" dir="ltr" value={invite.email} readOnly className="bg-surface-low" />
      </div>
    </div>
  );
}

export function StudentJoinForm({ invite }: { invite: StudentJoinInvite }) {
  const t = useTranslations("join");
  const tCommon = useTranslations("common");
  const [state, setState] = useState<"form" | "done" | StudentJoinProblem>("form");

  if (state === "done") {
    return (
      <div className="space-y-5">
        <div className="flex size-12 items-center justify-center rounded-xl bg-success/10 text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-[24px] font-bold text-primary">
            <bdi>{t("doneTitle", { academy: invite.academy })}</bdi>
          </h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{t("doneBody")}</p>
        </div>
        <Button asChild variant="primary" className="w-full">
          <Link href="/login">{tCommon("signIn")}</Link>
        </Button>
      </div>
    );
  }

  if (state !== "form") {
    return <JoinProblemCard problem={state} />;
  }

  return invite.userExists ? (
    <ExistingStudentJoinForm invite={invite} onState={setState} />
  ) : (
    <NewStudentJoinForm invite={invite} onState={setState} />
  );
}

function NewStudentJoinForm({
  invite,
  onState,
}: {
  invite: StudentJoinInvite;
  onState: (s: "done" | StudentJoinProblem) => void;
}) {
  const t = useTranslations("join");
  const tAuth = useTranslations("auth");
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(newStudentSchema),
    defaultValues: { name: "", password: "", repeat: "", phone: "" },
  });

  const onSubmit = form.handleSubmit(async ({ name, password, phone }) => {
    try {
      const res = await callApi("/register", {
        token: invite.token,
        name: name.trim(),
        password,
        ...(phone?.trim() ? { phone: phone.trim() } : {}),
      });
      if (res.status < 300) {
        onState("done");
        return;
      }
      const reason = reasonOf(res.body);
      if (reason === PASSWORD_TOO_SHORT) {
        form.setError("password", { type: "min" }, { shouldFocus: true });
      } else if (reason === "EMAIL_NOT_AVAILABLE") {
        onState("notAvailable");
      } else if (reason === "MEMBERSHIP_ALREADY_EXISTS") {
        onState("member");
      } else if (reason === "INVITATION_NOT_AVAILABLE" || reason === "USER_ALREADY_EXISTS") {
        router.refresh();
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

  const { errors, isSubmitting } = form.formState;

  return (
    <div>
      <InviteSummary invite={invite} />
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="join-name">{tAuth("fullName")}</Label>
          <Input
            id="join-name"
            autoComplete="name"
            maxLength={100}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby="join-name-hint err-join-name"
            {...form.register("name")}
          />
          <p id="join-name-hint" className="text-[13px] text-muted-foreground">
            {tAuth("nameHint")}
          </p>
          <FieldError id="err-join-name">{errors.name && tAuth("nameError")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="join-phone">{tAuth("phoneOptional")}</Label>
          <Input id="join-phone" type="tel" dir="ltr" autoComplete="tel" maxLength={40} {...form.register("phone")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="join-pass">{tAuth("password")}</Label>
          <PasswordField
            id="join-pass"
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="err-join-pass"
            {...form.register("password")}
          />
          <FieldError id="err-join-pass">{errors.password && tAuth("passwordMin")}</FieldError>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="join-repeat">{tAuth("confirmPassword")}</Label>
          <PasswordField
            id="join-repeat"
            autoComplete="new-password"
            aria-invalid={errors.repeat ? true : undefined}
            aria-describedby="err-join-repeat"
            {...form.register("repeat")}
          />
          <FieldError id="err-join-repeat">{errors.repeat && tAuth("passwordMismatch")}</FieldError>
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" busy={isSubmitting} className="w-full">
            {t("createSubmit")}
          </Button>
        </div>
      </form>
    </div>
  );
}

function ExistingStudentJoinForm({
  invite,
  onState,
}: {
  invite: StudentJoinInvite;
  onState: (s: "done" | StudentJoinProblem) => void;
}) {
  const t = useTranslations("join");
  const tAuth = useTranslations("auth");
  const router = useRouter();

  const form = useForm({
    resolver: zodResolver(existingStudentSchema),
    defaultValues: { password: "" },
  });

  const onSubmit = form.handleSubmit(async ({ password }) => {
    try {
      const res = await callApi("/invitations/accept-with-password", { token: invite.token, password });
      if (res.status < 300) {
        onState("done");
        return;
      }
      const reason = reasonOf(res.body);
      if (res.status === 401) {
        form.setError("password", { type: "wrong" }, { shouldFocus: true });
      } else if (reason === "EMAIL_NOT_AVAILABLE") {
        onState("notAvailable");
      } else if (reason === "MEMBERSHIP_ALREADY_EXISTS") {
        onState("member");
      } else if (reason === "INVITATION_NOT_AVAILABLE") {
        router.refresh();
      } else {
        toast.error(tAuth("failed"));
      }
    } catch {
      toast.error(tAuth("failed"));
    }
  });

  const { errors, isSubmitting } = form.formState;

  return (
    <div>
      <InviteSummary invite={invite} />
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="join-existing-pass">{tAuth("password")}</Label>
          <PasswordField
            id="join-existing-pass"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="err-join-existing-pass"
            {...form.register("password")}
          />
          <FieldError id="err-join-existing-pass">
            {errors.password && (errors.password.type === "wrong" ? t("wrongPassword") : tAuth("passwordRequired"))}
          </FieldError>
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" busy={isSubmitting} className="w-full">
            {t("acceptSubmit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
