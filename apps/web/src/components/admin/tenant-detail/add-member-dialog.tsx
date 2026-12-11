"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, KeyRound, MailPlus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError, PasswordInput } from "@/components/auth/fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  mapMemberError,
  minPasswordForRole,
  useCreateAdminMember,
  useInviteAdminMember,
} from "@/lib/admin-tenant-detail";
import { generateTempPassword } from "@/lib/admin-tenants";
import { cn } from "@/lib/utils";

const addMemberSchema = z
  .object({
    role: z.enum(["teacher", "assistant", "student"]),
    email: z.string().trim().toLowerCase().pipe(z.email()),
    name: z
      .string()
      .trim()
      .refine((v) => v === "" || (v.length >= 2 && v.length <= 100), "name"),
    password: z.string(),
  })
  .superRefine((val, ctx) => {
    if (val.password !== "") {
      const min = minPasswordForRole(val.role);
      if (val.password.length < min || val.password.length > 128) {
        ctx.addIssue({ code: "custom", path: ["password"], message: "password" });
      }
    }
  });

type AddMemberValues = z.infer<typeof addMemberSchema>;

const inviteStaffSchema = z.object({
  role: z.enum(["teacher", "assistant"]),
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

type InviteStaffValues = z.infer<typeof inviteStaffSchema>;

/** Modal to directly provision or link a teacher, assistant, or student (POST /admin/tenants/:id/members). */
export function AddMemberDialog({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin");
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const createMember = useCreateAdminMember(tenantId);

  const form = useForm<AddMemberValues>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: { role: "teacher", email: "", name: "", password: "" },
  });

  const roleValue = form.watch("role");
  const passwordValue = form.watch("password");
  const minLength = minPasswordForRole(roleValue);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      form.reset();
      setServerError(null);
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      const res = await createMember.mutateAsync({
        role: values.role,
        email: values.email.trim().toLowerCase(),
        ...(values.name.trim() ? { name: values.name.trim() } : {}),
        ...(values.password ? { password: values.password } : {}),
      });
      const roleLabel = t(`detail.members.roles.${res.role}`);
      toast.success(
        res.existingUserLinked
          ? t("detail.members.toast.memberLinked", { role: roleLabel })
          : t("detail.members.toast.memberAdded", { name: values.name.trim() || values.email, role: roleLabel }),
      );
      handleOpenChange(false);
    } catch (err) {
      const key = mapMemberError(err);
      const message = t(`detail.members.errors.${key}`);
      if (key === "emailNotAvailable" || key === "alreadyMember") {
        form.setError("email", { type: "server", message }, { shouldFocus: true });
      } else if (key === "passwordRequired" || key === "passwordTooShort") {
        form.setError("password", { type: "server", message }, { shouldFocus: true });
      } else if (key === "nameRequired") {
        form.setError("name", { type: "server", message }, { shouldFocus: true });
      } else {
        setServerError(message);
      }
    }
  });

  const handleGenerate = () => {
    const pw = generateTempPassword(Math.max(14, minLength));
    form.setValue("password", pw, { shouldValidate: true, shouldDirty: true });
    form.clearErrors("password");
  };

  const handleCopy = async () => {
    if (!passwordValue) return;
    try {
      await navigator.clipboard.writeText(passwordValue);
      toast.success(t("create.copiedPassword"));
    } catch {
      // Clipboard may be unavailable
    }
  };

  const { errors, isSubmitting } = form.formState;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" size="sm">
          <UserPlus aria-hidden className="size-4" />
          {t("detail.members.addMember")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <div>
          <DialogTitle>{t("detail.members.addDialog.title")}</DialogTitle>
          <DialogDescription className="mt-1">{t("detail.members.addDialog.desc")}</DialogDescription>
        </div>

        {serverError && (
          <Alert variant="danger">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <fieldset className="grid gap-1.5">
            <legend className="text-sm font-semibold text-ink">{t("detail.members.addDialog.roleLabel")}</legend>
            <div className="grid grid-cols-3 gap-2">
              {(["teacher", "assistant", "student"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  aria-pressed={roleValue === role}
                  onClick={() => form.setValue("role", role, { shouldDirty: true })}
                  className={cn(
                    "min-h-10 rounded-ctl border-2 px-2.5 text-sm font-semibold transition-colors",
                    roleValue === role
                      ? "border-ink bg-sun-tint text-ink"
                      : "border-line bg-paper text-ink-2 hover:border-ink/40",
                  )}
                >
                  {t(`detail.members.roles.${role}`)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-1.5">
            <Label htmlFor="add-member-email">{t("detail.members.addDialog.emailLabel")}</Label>
            <Input
              id="add-member-email"
              type="email"
              dir="ltr"
              placeholder={t("detail.members.addDialog.emailPlaceholder")}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby="add-member-err-email"
              {...form.register("email")}
            />
            <FieldError id="add-member-err-email">
              {errors.email &&
                (errors.email.type === "server" ? errors.email.message : t("create.errors.emailInvalid"))}
            </FieldError>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="add-member-name">{t("detail.members.addDialog.nameLabel")}</Label>
            <Input
              id="add-member-name"
              placeholder={t("detail.members.addDialog.namePlaceholder")}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby="add-member-err-name"
              {...form.register("name")}
            />
            <FieldError id="add-member-err-name">
              {errors.name && (errors.name.type === "server" ? errors.name.message : t("create.errors.nameMin"))}
            </FieldError>
          </div>

          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="add-member-pass">{t("detail.members.addDialog.passwordLabel")}</Label>
              <div className="flex items-center gap-1.5">
                <Button type="button" size="sm" variant="light" onClick={handleGenerate}>
                  <KeyRound aria-hidden className="size-3.5" />
                  {t("create.generatePassword")}
                </Button>
                {passwordValue ? (
                  <Button type="button" size="sm" variant="light" onClick={handleCopy}>
                    <Copy aria-hidden className="size-3.5" />
                    {t("create.copyPassword")}
                  </Button>
                ) : null}
              </div>
            </div>
            <PasswordInput
              id="add-member-pass"
              autoComplete="new-password"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby="add-member-err-pass"
              {...form.register("password")}
            />
            <p className="text-[12.5px] text-ink-2">
              {t("detail.members.addDialog.passwordHint", { min: minLength })}
            </p>
            <FieldError id="add-member-err-pass">
              {errors.password &&
                (errors.password.type === "server"
                  ? errors.password.message
                  : t("detail.members.errors.passwordTooShort"))}
            </FieldError>
          </div>

          <DialogActions className="pt-1">
            <DialogClose asChild>
              <Button type="button" variant="light" disabled={isSubmitting}>
                {t("detail.overview.cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" busy={isSubmitting}>
              {t("detail.members.addDialog.submit")}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Modal to send a staff invitation email (POST /admin/tenants/:id/invitations). */
export function InviteStaffDialog({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin");
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const inviteMember = useInviteAdminMember(tenantId);

  const form = useForm<InviteStaffValues>({
    resolver: zodResolver(inviteStaffSchema),
    defaultValues: { role: "assistant", email: "" },
  });

  const roleValue = form.watch("role");

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      form.reset();
      setServerError(null);
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await inviteMember.mutateAsync({
        role: values.role,
        email: values.email.trim().toLowerCase(),
      });
      toast.success(t("detail.members.toast.inviteSent", { email: values.email.trim().toLowerCase() }));
      handleOpenChange(false);
    } catch (err) {
      const key = mapMemberError(err);
      const message = t(`detail.members.errors.${key}`);
      if (key === "emailNotAvailable" || key === "alreadyMember") {
        form.setError("email", { type: "server", message }, { shouldFocus: true });
      } else {
        setServerError(message);
      }
    }
  });

  const { errors, isSubmitting } = form.formState;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="light">
          <MailPlus aria-hidden className="size-4" />
          {t("detail.members.inviteStaff")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <div>
          <DialogTitle>{t("detail.members.inviteDialog.title")}</DialogTitle>
          <DialogDescription className="mt-1">{t("detail.members.inviteDialog.desc")}</DialogDescription>
        </div>

        {serverError && (
          <Alert variant="danger">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <fieldset className="grid gap-1.5">
            <legend className="text-sm font-semibold text-ink">{t("detail.members.inviteDialog.roleLabel")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["teacher", "assistant"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  aria-pressed={roleValue === role}
                  onClick={() => form.setValue("role", role, { shouldDirty: true })}
                  className={cn(
                    "min-h-10 rounded-ctl border-2 px-3 text-sm font-semibold transition-colors",
                    roleValue === role
                      ? "border-ink bg-sun-tint text-ink"
                      : "border-line bg-paper text-ink-2 hover:border-ink/40",
                  )}
                >
                  {t(`detail.members.roles.${role}`)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-1.5">
            <Label htmlFor="invite-staff-email">{t("detail.members.inviteDialog.emailLabel")}</Label>
            <Input
              id="invite-staff-email"
              type="email"
              dir="ltr"
              placeholder={t("detail.members.inviteDialog.emailPlaceholder")}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby="invite-staff-err-email"
              {...form.register("email")}
            />
            <FieldError id="invite-staff-err-email">
              {errors.email &&
                (errors.email.type === "server" ? errors.email.message : t("create.errors.emailInvalid"))}
            </FieldError>
          </div>

          <DialogActions className="pt-1">
            <DialogClose asChild>
              <Button type="button" variant="light" disabled={isSubmitting}>
                {t("detail.overview.cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" busy={isSubmitting}>
              {t("detail.members.inviteDialog.submit")}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
