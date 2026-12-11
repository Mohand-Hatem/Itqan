"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { AdminTenantSlugSchema, SITE_TEMPLATE_DEFAULT, TenantAudienceSchema } from "@itqan/shared";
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
  ADMIN_SITE_TEMPLATES,
  academySiteUrl,
  generateTempPassword,
  mapCreateTenantError,
  slugifyAcademy,
  useCreateAdminTenant,
} from "@/lib/admin-tenants";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: AdminTenantSlugSchema,
  audience: TenantAudienceSchema,
  template: z.enum(ADMIN_SITE_TEMPLATES),
  teacherEmail: z.string().trim().toLowerCase().pipe(z.email()),
  teacherName: z
    .string()
    .trim()
    .refine((v) => v === "" || (v.length >= 2 && v.length <= 100), "name"),
  temporaryPassword: z
    .string()
    .refine((v) => v === "" || (v.length >= 12 && v.length <= 128), "password"),
});

type FormValues = z.infer<typeof formSchema>;

/** Modal dialog to provision a new academy and its first teacher (POST /api/admin/tenants). */
export function CreateAcademyDialog({
  rootHost,
  protocol,
}: {
  rootHost: string;
  protocol: "http" | "https";
}) {
  const t = useTranslations("admin");
  const [open, setOpen] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const createTenant = useCreateAdminTenant();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      slug: "",
      audience: "school",
      template: SITE_TEMPLATE_DEFAULT,
      teacherEmail: "",
      teacherName: "",
      temporaryPassword: "",
    },
  });

  const slugValue = form.watch("slug");
  const audienceValue = form.watch("audience");
  const templateValue = form.watch("template");
  const tempPasswordValue = form.watch("temporaryPassword");

  const resetDialog = () => {
    form.reset();
    setSlugTouched(false);
    setServerError(null);
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) resetDialog();
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      const created = await createTenant.mutateAsync({
        name: values.name,
        slug: values.slug.trim().toLowerCase(),
        audience: values.audience,
        template: values.template,
        teacherEmail: values.teacherEmail.trim().toLowerCase(),
        ...(values.teacherName.trim() ? { teacherName: values.teacherName.trim() } : {}),
        ...(values.temporaryPassword ? { temporaryPassword: values.temporaryPassword } : {}),
      });
      toast.success(
        created.existingUserLinked
          ? t("create.toastLinked", { name: created.name })
          : t("create.toastCreated", { name: created.name }),
      );
      handleOpenChange(false);
    } catch (err) {
      const key = mapCreateTenantError(err);
      const message = t(`create.errors.${key}`);
      if (key === "slugTaken") {
        form.setError("slug", { type: "server", message }, { shouldFocus: true });
      } else if (key === "emailNotAvailable") {
        form.setError("teacherEmail", { type: "server", message }, { shouldFocus: true });
      } else if (key === "passwordRequired" || key === "passwordTooShort") {
        form.setError("temporaryPassword", { type: "server", message }, { shouldFocus: true });
      } else if (key === "nameRequired") {
        form.setError("teacherName", { type: "server", message }, { shouldFocus: true });
      } else {
        setServerError(message);
      }
    }
  });

  const handleGeneratePassword = () => {
    const pw = generateTempPassword();
    form.setValue("temporaryPassword", pw, { shouldValidate: true, shouldDirty: true });
    form.clearErrors("temporaryPassword");
  };

  const handleCopyPassword = async () => {
    if (!tempPasswordValue) return;
    try {
      await navigator.clipboard.writeText(tempPasswordValue);
      toast.success(t("create.copiedPassword"));
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  };

  const { errors, isSubmitting } = form.formState;
  const previewSlug = slugValue.trim().toLowerCase() || "academy";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button">
          <Plus aria-hidden className="size-4.5" />
          {t("academies.createCta")}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[min(580px,calc(100vw-32px))]">
        <div>
          <DialogTitle>{t("create.title")}</DialogTitle>
          <DialogDescription className="mt-1">{t("create.description")}</DialogDescription>
        </div>

        {serverError && (
          <Alert variant="danger">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="create-name">{t("create.nameLabel")}</Label>
            <Input
              id="create-name"
              placeholder={t("create.namePlaceholder")}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby="create-err-name"
              {...form.register("name", {
                onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                  if (!slugTouched) {
                    const suggested = slugifyAcademy(e.target.value);
                    if (suggested) form.setValue("slug", suggested, { shouldValidate: false });
                  }
                },
              })}
            />
            <FieldError id="create-err-name">{errors.name && t("create.errors.nameMin")}</FieldError>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="create-slug">{t("create.slugLabel")}</Label>
            <Input
              id="create-slug"
              dir="ltr"
              placeholder={t("create.slugPlaceholder")}
              aria-invalid={errors.slug ? true : undefined}
              aria-describedby="create-err-slug"
              {...form.register("slug", {
                onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                  setSlugTouched(true);
                  const lowered = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
                  if (lowered !== e.target.value) {
                    form.setValue("slug", lowered, { shouldDirty: true });
                  }
                },
              })}
            />
            <p className="text-[12.5px] text-ink-2">
              {t("create.slugPreview")}{" "}
              <code dir="ltr" className="rounded bg-[#F3ECE0] px-1.5 py-0.5 font-mono text-[12px] text-ink">
                {academySiteUrl(previewSlug, rootHost, protocol)}
              </code>
            </p>
            <FieldError id="create-err-slug">
              {errors.slug && (errors.slug.type === "server" ? errors.slug.message : t("create.errors.slugInvalid"))}
            </FieldError>
          </div>

          <div className="grid grid-cols-2 gap-3 max-tablet:grid-cols-1">
            <fieldset className="grid gap-1.5">
              <legend className="text-sm font-semibold text-ink">{t("create.audienceLabel")}</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["school", "college"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={audienceValue === option}
                    onClick={() => form.setValue("audience", option, { shouldDirty: true })}
                    className={cn(
                      "min-h-11 rounded-ctl border-2 px-3 text-sm font-semibold transition-colors",
                      audienceValue === option
                        ? "border-ink bg-sun-tint text-ink"
                        : "border-line bg-paper text-ink-2 hover:border-ink/40",
                    )}
                  >
                    {t(`academies.audience.${option}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="grid gap-1.5">
              <legend className="text-sm font-semibold text-ink">{t("create.templateLabel")}</legend>
              <div className="grid grid-cols-2 gap-2">
                {ADMIN_SITE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    aria-pressed={templateValue === tpl}
                    onClick={() => form.setValue("template", tpl, { shouldDirty: true })}
                    className={cn(
                      "min-h-11 rounded-ctl border-2 px-3 text-sm font-semibold transition-colors",
                      templateValue === tpl
                        ? "border-ink bg-sun-tint text-ink"
                        : "border-line bg-paper text-ink-2 hover:border-ink/40",
                    )}
                  >
                    {t(`academies.templates.${tpl}`)}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="grid gap-3.5 border-t border-line pt-4">
            <h4 className="text-sm font-bold text-ink">{t("create.teacherSection")}</h4>

            <div className="grid gap-1.5">
              <Label htmlFor="create-teacher-email">{t("create.teacherEmailLabel")}</Label>
              <Input
                id="create-teacher-email"
                type="email"
                dir="ltr"
                placeholder={t("create.teacherEmailPlaceholder")}
                aria-invalid={errors.teacherEmail ? true : undefined}
                aria-describedby="create-err-teacher-email"
                {...form.register("teacherEmail")}
              />
              <FieldError id="create-err-teacher-email">
                {errors.teacherEmail &&
                  (errors.teacherEmail.type === "server" ? errors.teacherEmail.message : t("create.errors.emailInvalid"))}
              </FieldError>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="create-teacher-name">{t("create.teacherNameLabel")}</Label>
              <Input
                id="create-teacher-name"
                placeholder={t("create.teacherNamePlaceholder")}
                aria-invalid={errors.teacherName ? true : undefined}
                aria-describedby="create-err-teacher-name"
                {...form.register("teacherName")}
              />
              <p className="text-[12.5px] text-ink-2">{t("create.teacherNameHint")}</p>
              <FieldError id="create-err-teacher-name">
                {errors.teacherName &&
                  (errors.teacherName.type === "server" ? errors.teacherName.message : t("create.errors.nameMin"))}
              </FieldError>
            </div>

            <div className="grid gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="create-temp-password">{t("create.tempPasswordLabel")}</Label>
                <div className="flex items-center gap-1.5">
                  <Button type="button" size="sm" variant="light" onClick={handleGeneratePassword}>
                    <KeyRound aria-hidden className="size-3.5" />
                    {t("create.generatePassword")}
                  </Button>
                  {tempPasswordValue ? (
                    <Button type="button" size="sm" variant="light" onClick={handleCopyPassword}>
                      <Copy aria-hidden className="size-3.5" />
                      {t("create.copyPassword")}
                    </Button>
                  ) : null}
                </div>
              </div>
              <PasswordInput
                id="create-temp-password"
                autoComplete="new-password"
                placeholder={t("create.tempPasswordPlaceholder")}
                aria-invalid={errors.temporaryPassword ? true : undefined}
                aria-describedby="create-err-temp-password"
                {...form.register("temporaryPassword")}
              />
              <p className="text-[12.5px] text-ink-2">{t("create.tempPasswordHint")}</p>
              <FieldError id="create-err-temp-password">
                {errors.temporaryPassword &&
                  (errors.temporaryPassword.type === "server"
                    ? errors.temporaryPassword.message
                    : t("create.errors.passwordMin"))}
              </FieldError>
            </div>
          </div>

          <DialogActions className="pt-2">
            <DialogClose asChild>
              <Button type="button" variant="light" disabled={isSubmitting}>
                {t("create.cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" busy={isSubmitting}>
              {t("create.submit")}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
