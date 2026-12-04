"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { ChevronRight, Clock3, Mail } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callApi } from "@/lib/browser-api";
import { AUTH_TITLE } from "./auth-ids";
import { AuthFoot, BigIcon, FieldError, Lead, linkButton, STAFF_MIN, StepHeading } from "./fields";

const schema = z.object({ email: z.string().trim().pipe(z.email()) });

/**
 * forgot-password.html, steps 1 and 2: ask for a reset link (POST /api/auth/request-password-reset).
 * The API answers the same for any email, so the page never says whether an account exists.
 * The emailed link opens /reset-password (Better Auth adds ?token= or ?error=).
 */
export function ForgotForm() {
  const t = useTranslations();
  const format = useFormatter();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [limited, setLimited] = useState(false);
  const [resent, setResent] = useState(false);
  // Focus the heading only after the person moved between steps, not on first load.
  const [moved, setMoved] = useState(false);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  /**
   * true when the link was asked for; on "too many", back to step 1 with its banner. The address is
   * absolute: Better Auth resolves a relative one against its single BETTER_AUTH_URL, not this host.
   */
  async function ask(email: string) {
    try {
      const res = await callApi("/auth/request-password-reset", { email, redirectTo: `${location.origin}/reset-password` });
      if (res.status === 429) {
        setLimited(true);
        setSentTo(null);
        return false;
      }
      if (res.status >= 300) {
        toast.error(t("auth.failed"));
        return false;
      }
      setLimited(false);
      return true;
    } catch {
      toast.error(t("auth.failed"));
      return false;
    }
  }

  const onSubmit = form.handleSubmit(async ({ email }) => {
    if (!(await ask(email))) return;
    setResent(false);
    setMoved(true);
    setSentTo(email);
  });

  if (sentTo) {
    const steps = [t("forgot.sent.step1"), t("forgot.sent.step2"), t("forgot.sent.step3", { min: STAFF_MIN })];
    return (
      <div className="animate-[enter_.6s_var(--ease-out)_both]">
        <BigIcon>
          <Mail />
        </BigIcon>
        <StepHeading id={AUTH_TITLE} focus={moved}>
          {t("forgot.sent.heading")}
        </StepHeading>
        <Lead>
          {t.rich("forgot.sent.lead", {
            email: sentTo,
            mail: (chunks) => (
              <b dir="ltr" className="inline-flex rounded-lg bg-sun-tint px-2.5 py-0.5 font-semibold">
                {chunks}
              </b>
            ),
          })}
        </Lead>
        <ol className="mt-[22px] mb-[26px] grid list-none gap-3 p-0">
          {steps.map((step, i) => (
            <li key={step} className="flex items-center gap-3 text-ink-2">
              <span
                aria-hidden
                className="grid size-[30px] shrink-0 place-items-center rounded-full border-2 border-ink bg-sun text-sm font-bold text-ink"
              >
                {format.number(i + 1)}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <p className="flex flex-wrap items-center gap-2.5 text-[15px] text-ink-2">
          <span>{t("forgot.sent.noMail")}</span>
          <Button
            type="button"
            size="sm"
            variant="light"
            disabled={resent}
            onClick={async () => setResent(await ask(sentTo))}
          >
            {t(resent ? "forgot.sent.resent" : "forgot.sent.resend")}
          </Button>
        </p>
        <AuthFoot>
          <button type="button" className={linkButton} onClick={() => setSentTo(null)}>
            {t("forgot.sent.otherEmail")}
          </button>
        </AuthFoot>
      </div>
    );
  }

  const { errors, isSubmitting } = form.formState;
  return (
    <div className={moved ? "animate-[enter_.6s_var(--ease-out)_both]" : undefined}>
      <Link
        href="/login"
        className="-mt-2.5 mb-2 inline-flex min-h-10 items-center gap-1.5 text-[14.5px] font-semibold text-ink-2 no-underline hover:text-ink hover:underline"
      >
        {/* Points back along the reading direction. */}
        <ChevronRight aria-hidden className="size-[18px] ltr:-scale-x-100" />
        {t("auth.backToSignIn")}
      </Link>
      <StepHeading id={AUTH_TITLE} focus={moved}>
        {t("forgot.heading")}
      </StepHeading>
      <Lead>{t("forgot.lead")}</Lead>
      {limited && (
        <Alert className="mb-[22px]">
          <Clock3 aria-hidden className="mt-0.5 size-[26px]" />
          <AlertTitle>{t("forgot.limited.title")}</AlertTitle>
          <AlertDescription>
            <p>{t("forgot.limited.body")}</p>
          </AlertDescription>
        </Alert>
      )}
      <form noValidate onSubmit={onSubmit} className="grid">
        <div className="grid gap-2">
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            type="email"
            dir="ltr"
            autoComplete="username"
            required
            placeholder="name@example.com"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby="err-email"
            {...form.register("email")}
          />
          <FieldError id="err-email">{errors.email && t("auth.emailError")}</FieldError>
        </div>
        <div className="mt-[26px] grid gap-3">
          <Button type="submit" busy={isSubmitting} className="w-full">
            {t("forgot.submit")}
          </Button>
        </div>
      </form>
      <AuthFoot>{t("forgot.foot")}</AuthFoot>
    </div>
  );
}
