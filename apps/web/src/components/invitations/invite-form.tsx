"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { z } from "zod";
import { FieldError } from "@/components/auth/fields";
import { useShellData } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { ApiError, fetchApi } from "@/lib/browser-api";
import type { Course } from "@/lib/courses";
import { useInviteChange } from "@/lib/invitations";

const schema = z
  .object({
    email: z.string().trim().pipe(z.email()),
    role: z.enum(["student", "assistant"]),
    courseIds: z.array(z.string()),
  })
  .refine((v) => v.role === "assistant" || v.courseIds.length > 0, { path: ["courseIds"] });

const reasonOf = (e: unknown) => (e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined);

/** accounts.html `#inv-form`: email, role (assistant for the teacher only) and the courses a student gets. */
export function InviteForm({ startRole = "student", onClose }: { startRole?: "student" | "assistant"; onClose: () => void }) {
  const t = useTranslations("invites");
  const canInviteStaff = useShellData()?.permissions.canManageAssistants ?? false;
  const change = useInviteChange();
  // Archived courses take no new students; 100 is the API's page limit.
  const courses = useQuery({
    queryKey: ["courses", "for-invites"],
    queryFn: () => fetchApi<{ items: Course[] }>("/courses?limit=100").then((r) => r.items.filter((c) => c.status !== "archived")),
  });
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", role: canInviteStaff ? startRole : "student", courseIds: [] } });
  const { errors, isSubmitting } = form.formState;
  const role = form.watch("role");
  const picked = form.watch("courseIds");

  const submit = form.handleSubmit(async ({ email, role, courseIds }) => {
    try {
      await change.mutateAsync({ kind: "create", email, role, courseIds: role === "student" ? courseIds : [] });
      toast(t("toast.sent", { email }), { icon: <Check /> });
      form.reset();
      onClose();
    } catch (e) {
      const reason = reasonOf(e);
      if (reason === "INVITATION_ALREADY_EXISTS") form.setError("email", { type: "exists" }, { shouldFocus: true });
      else if (reason === "MEMBERSHIP_ALREADY_EXISTS") form.setError("email", { type: "member" }, { shouldFocus: true });
      else if (!(e instanceof ApiError && (e.status === 401 || e.status === 403))) toast(t("toast.failed"));
    }
  });

  const emailError = errors.email && (errors.email.type === "exists" ? t("toast.exists") : errors.email.type === "member" ? t("toast.member") : t("form.emailError"));
  return (
    <Card className="mb-[18px] border-2 border-ink">
      <form noValidate onSubmit={submit} aria-label={t("form.label")} className="grid gap-3.5">
        <div className="grid grid-cols-3 items-start gap-3.5 max-[760px]:grid-cols-1">
          <div className="grid gap-2">
            <Label htmlFor="inv-email">{t("form.email")}</Label>
            <Input
              id="inv-email"
              type="email"
              dir="ltr"
              placeholder="name@example.com"
              autoComplete="off"
              aria-invalid={emailError ? true : undefined}
              aria-describedby="err-inv"
              {...form.register("email")}
            />
            <FieldError id="err-inv">{emailError}</FieldError>
          </div>
          <div className="grid gap-2">
            <span className="text-[15px] font-semibold">{t("form.joinsAs")}</span>
            <Segmented
              value={role}
              onValueChange={(v) => form.setValue("role", v as "student" | "assistant")}
              aria-label={t("form.role")}
            >
              <SegmentedItem value="student">{t("roles.student")}</SegmentedItem>
              {canInviteStaff && <SegmentedItem value="assistant">{t("roles.assistant")}</SegmentedItem>}
            </Segmented>
          </div>
          {role === "student" && (
            <fieldset className="grid gap-2" aria-describedby="err-inv-c">
              <legend className="mb-2 text-[15px] font-semibold">{t("form.courses")}</legend>
              {courses.data?.length === 0 ? (
                <p className="text-sm text-ink-2">{t("form.noCourses")}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {courses.data?.map((c) => {
                    const on = picked.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        data-on={on}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border-2 border-line px-3 text-sm data-[on=true]:border-ink data-[on=true]:bg-[#FFFBF0]"
                      >
                        <Checkbox
                          checked={on}
                          onCheckedChange={(v) =>
                            form.setValue("courseIds", v ? [...picked, c.id] : picked.filter((id) => id !== c.id), {
                              shouldValidate: form.formState.isSubmitted,
                            })
                          }
                          className="size-[18px] rounded-[5px] [&_svg]:size-3"
                        />
                        <bdi>{c.title}</bdi>
                      </label>
                    );
                  })}
                </div>
              )}
              <FieldError id="err-inv-c">{errors.courseIds && t("form.coursesError")}</FieldError>
            </fieldset>
          )}
        </div>
        <p className="text-[13.5px] text-ink-3">{t(role === "student" ? "form.studentHint" : "form.assistantHint")}</p>
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("form.cancel")}
          </Button>
          <Button type="submit" busy={isSubmitting} className="min-h-11 text-[15.5px]">
            {t("form.send")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
