"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Check, Eye, EyeOff, TriangleAlert } from "lucide-react";
import { PASSWORD_MIN_LENGTH } from "@itqan/shared";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Staff passwords: 12 or more (FR-A09); the API checks it again. */
export const STAFF_MIN = PASSWORD_MIN_LENGTH.staff;

/** A new staff password and its repeat (first sign-in and reset). */
export const newPasswordSchema = z
  .object({ newPassword: z.string().min(STAFF_MIN), repeat: z.string() })
  .refine((v) => v.repeat === v.newPassword, { path: ["repeat"] });

/** itqan.css `.err`. Rendered only while it applies, so the field's aria-describedby never reads a stale error. */
export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <span id={id} className="flex items-center gap-1.5 text-sm font-medium text-[#B8341A]">
      <TriangleAlert aria-hidden className="size-4 shrink-0" />
      {children}
    </span>
  );
}

/** itqan.css `.input-wrap` with the `.peek` button that shows or hides the password. */
export function PasswordInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  const t = useTranslations("auth");
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? "text" : "password"} className={cn("pe-14", className)} />
      <button
        type="button"
        aria-label={t("showPassword")}
        aria-pressed={shown}
        aria-controls={props.id}
        onClick={() => setShown((s) => !s)}
        className="absolute end-[5px] top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-[10px] text-ink-2 hover:bg-sun-tint hover:text-ink [&>svg]:size-[22px]"
      >
        {shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </button>
    </div>
  );
}

/** login.html `.rules`: ticks as the person types. Only the length blocks the form, as on the screen. */
export function PasswordRules({ id, value }: { id: string; value: string }) {
  const t = useTranslations("auth");
  const rules = [
    { ok: value.length >= STAFF_MIN, text: t("ruleLength", { min: STAFF_MIN }) },
    { ok: /[A-Za-z؀-ۿ]/.test(value) && /\d/.test(value), text: t("ruleMix") },
  ];
  return (
    <ul id={id} className="mt-2.5 grid list-none gap-1.5 p-0 text-[13.5px] text-ink-2">
      {rules.map((r) => (
        <li key={r.text} data-ok={r.ok} className="flex items-center gap-2 data-[ok=true]:text-[#22694f]">
          <Check aria-hidden className="size-4 text-ink-3 in-data-[ok=true]:text-[#22694f]" />
          {r.text}
        </li>
      ))}
    </ul>
  );
}

/** The card's heading. With `focus`, it takes focus when it appears, so screen readers hear the new step. */
export function StepHeading({ id, focus = false, children }: { id?: string; focus?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <h1 id={id} ref={ref} tabIndex={-1} className="text-[clamp(30px,3.2vw,42px)] font-extrabold outline-none">
      {children}
    </h1>
  );
}

/** itqan.css `.auth-card .lead`. */
export function Lead({ children }: { children: React.ReactNode }) {
  return <p className="mt-2.5 mb-7 max-w-[46ch] text-ink-2">{children}</p>;
}

/** forgot-password.html `.big-ic`: the state's large icon (sun, or mint when done, coral tint when the link failed). */
export function BigIcon({ tone = "sun", children }: { tone?: "sun" | "ok" | "warn"; children: React.ReactNode }) {
  const bg = { sun: "bg-sun", ok: "bg-mint", warn: "bg-coral-tint" }[tone];
  return (
    <span
      aria-hidden
      className={cn(
        "mb-[18px] grid size-16 place-items-center rounded-[18px] border-[2.5px] border-ink shadow-[0_4px_0_var(--ink)] [&>svg]:size-[30px]",
        bg,
      )}
    >
      {children}
    </span>
  );
}

/** forgot-password.html `.link-btn`: a plain underlined action. */
export const linkButton =
  "inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4 focus-visible:rounded-md focus-visible:outline-offset-2";

/** itqan.css `.auth-foot`. */
export function AuthFoot({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 border-t-2 border-dashed border-line pt-5 text-[15px] text-ink-2">
      {children}
    </p>
  );
}
