"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PauseCircle, PlayCircle, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import {
  AdminTenantSlugSchema,
  SITE_TEMPLATE_DEFAULT,
  TenantAudienceSchema,
  type AdminTenantListItem,
} from "@itqan/shared";
import { FieldError } from "@/components/auth/fields";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  togglePausedRole,
  useDeleteAdminTenant,
  useUpdateAdminTenant,
  type PausedRole,
} from "@/lib/admin-tenant-detail";
import { ADMIN_SITE_TEMPLATES, academySiteUrl, mapCreateTenantError } from "@/lib/admin-tenants";
import { cn } from "@/lib/utils";

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: AdminTenantSlugSchema,
  audience: TenantAudienceSchema,
  template: z.enum(ADMIN_SITE_TEMPLATES),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

const ROLE_ORDER: readonly PausedRole[] = ["teacher", "assistant", "student"];

const templateOf = (raw: string): (typeof ADMIN_SITE_TEMPLATES)[number] =>
  ADMIN_SITE_TEMPLATES.includes(raw as (typeof ADMIN_SITE_TEMPLATES)[number])
    ? (raw as (typeof ADMIN_SITE_TEMPLATES)[number])
    : SITE_TEMPLATE_DEFAULT;

/** Overview, metadata editor, role pause/resume toggles (6.12b), and soft-delete confirmation. */
export function TenantOverviewTab({
  tenant,
  rootHost,
  protocol,
}: {
  tenant: AdminTenantListItem;
  rootHost: string;
  protocol: "http" | "https";
}) {
  const t = useTranslations("admin");
  const router = useRouter();
  const updateTenant = useUpdateAdminTenant(tenant.id);
  const deleteTenant = useDeleteAdminTenant(tenant.id);

  const [pendingRole, setPendingRole] = useState<PausedRole | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState("");

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      name: tenant.name,
      slug: tenant.slug,
      audience: tenant.audience,
      template: templateOf(tenant.template),
    },
  });

  useEffect(() => {
    form.reset({
      name: tenant.name,
      slug: tenant.slug,
      audience: tenant.audience,
      template: templateOf(tenant.template),
    });
  }, [tenant.name, tenant.slug, tenant.audience, tenant.template, form]);

  const slugValue = form.watch("slug");
  const audienceValue = form.watch("audience");
  const templateValue = form.watch("template");

  const onSaveSettings = form.handleSubmit(async (values) => {
    const patch: Record<string, unknown> = {};
    if (values.name !== tenant.name) patch.name = values.name;
    if (values.slug !== tenant.slug) patch.slug = values.slug;
    if (values.audience !== tenant.audience) patch.audience = values.audience;
    if (values.template !== templateOf(tenant.template)) patch.template = values.template;

    if (Object.keys(patch).length === 0) {
      toast.info(t("detail.overview.noChanges"));
      return;
    }

    try {
      await updateTenant.mutateAsync(patch);
      toast.success(t("detail.overview.saved"));
    } catch (err) {
      const key = mapCreateTenantError(err);
      const message = t(`create.errors.${key}`);
      if (key === "slugTaken") {
        form.setError("slug", { type: "server", message }, { shouldFocus: true });
      } else {
        toast.error(message);
      }
    }
  });

  const pendingIsPaused = pendingRole ? tenant.pausedRoles.includes(pendingRole) : false;

  const confirmToggleRole = async () => {
    if (!pendingRole) return;
    const role = pendingRole;
    const wasPaused = tenant.pausedRoles.includes(role);
    const nextPaused = togglePausedRole(tenant.pausedRoles, role);
    try {
      await updateTenant.mutateAsync({ pausedRoles: nextPaused });
      const roleLabel = t(`detail.overview.roles.${role}.title`);
      toast.success(
        wasPaused
          ? t("detail.overview.resumeSuccess", { role: roleLabel })
          : t("detail.overview.pauseSuccess", { role: roleLabel }),
      );
      setPendingRole(null);
    } catch {
      toast.error(t("detail.members.errors.generic"));
    }
  };

  const confirmSoftDelete = async () => {
    if (confirmSlug.trim().toLowerCase() !== tenant.slug) return;
    try {
      const res = await deleteTenant.mutateAsync();
      toast.success(t("detail.overview.deleteSuccess", { academy: tenant.name, sessions: res.sessionsEvicted }));
      setDeleteOpen(false);
      router.replace("/");
      router.refresh();
    } catch {
      toast.error(t("detail.members.errors.generic"));
    }
  };

  const { errors, isDirty, isSubmitting } = form.formState;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("detail.overview.settingsTitle")}</CardTitle>
          <CardDescription>{t("detail.overview.settingsDesc")}</CardDescription>
        </CardHeader>

        <form noValidate onSubmit={onSaveSettings} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4 max-desk:grid-cols-1">
            <div className="grid gap-1.5">
              <Label htmlFor="detail-name">{t("create.nameLabel")}</Label>
              <Input
                id="detail-name"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby="detail-err-name"
                {...form.register("name")}
              />
              <FieldError id="detail-err-name">{errors.name && t("create.errors.nameMin")}</FieldError>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="detail-slug">{t("create.slugLabel")}</Label>
              <Input
                id="detail-slug"
                dir="ltr"
                aria-invalid={errors.slug ? true : undefined}
                aria-describedby="detail-err-slug"
                {...form.register("slug", {
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                    const lowered = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
                    if (lowered !== e.target.value) form.setValue("slug", lowered, { shouldDirty: true });
                  },
                })}
              />
              <p className="text-[12.5px] text-ink-2">
                {t("create.slugPreview")}{" "}
                <code dir="ltr" className="rounded bg-[#F3ECE0] px-1.5 py-0.5 font-mono text-[12px] text-ink">
                  {academySiteUrl(slugValue || tenant.slug, rootHost, protocol)}
                </code>
              </p>
              <FieldError id="detail-err-slug">
                {errors.slug && (errors.slug.type === "server" ? errors.slug.message : t("create.errors.slugInvalid"))}
              </FieldError>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 max-desk:grid-cols-1">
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

          <div className="flex justify-end pt-2">
            <Button type="submit" busy={isSubmitting} disabled={!isDirty}>
              <Save aria-hidden className="size-4" />
              {t("detail.overview.save")}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("detail.overview.lifecycleTitle")}</CardTitle>
          <CardDescription>{t("detail.overview.lifecycleDesc")}</CardDescription>
        </CardHeader>

        <div className="grid gap-3">
          {ROLE_ORDER.map((role) => {
            const isPaused = tenant.pausedRoles.includes(role);
            return (
              <div
                key={role}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line bg-[#FAF6ED] px-4 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-extrabold text-ink">
                      {t(`detail.overview.roles.${role}.title`)}
                    </span>
                    <Badge variant={isPaused ? "warn" : "ok"}>
                      {t(isPaused ? "detail.overview.paused" : "detail.overview.active")}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[13.5px] text-ink-2">{t(`detail.overview.roles.${role}.desc`)}</p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={isPaused ? "primary" : "light"}
                  onClick={() => setPendingRole(role)}
                >
                  {isPaused ? (
                    <>
                      <PlayCircle aria-hidden className="size-4" />
                      {t("detail.overview.resumeAction")}
                    </>
                  ) : (
                    <>
                      <PauseCircle aria-hidden className="size-4" />
                      {t("detail.overview.pauseAction")}
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="border-2 border-coral/50 bg-[#FFF8F6]">
        <CardHeader>
          <CardTitle className="text-coral-strong">{t("detail.overview.dangerTitle")}</CardTitle>
          <CardDescription>{t("detail.overview.dangerDesc")}</CardDescription>
        </CardHeader>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              setConfirmSlug("");
              setDeleteOpen(true);
            }}
          >
            <Trash2 aria-hidden className="size-4" />
            {t("detail.overview.deleteButton")}
          </Button>
        </div>
      </Card>

      <AlertDialog open={pendingRole !== null} onOpenChange={(open) => !open && setPendingRole(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {pendingRole
              ? t(pendingIsPaused ? "detail.overview.resumeConfirmTitle" : "detail.overview.pauseConfirmTitle", {
                  role: t(`detail.overview.roles.${pendingRole}.title`),
                })
              : ""}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {pendingRole
              ? t(pendingIsPaused ? "detail.overview.resumeConfirmBody" : "detail.overview.pauseConfirmBody", {
                  role: t(`detail.overview.roles.${pendingRole}.title`),
                  academy: tenant.name,
                })
              : ""}
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogCancel asChild>
              <Button type="button" variant="light" disabled={updateTenant.isPending}>
                {t("detail.overview.cancel")}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant={pendingIsPaused ? "primary" : "danger"}
                busy={updateTenant.isPending}
                onClick={(e) => {
                  e.preventDefault();
                  void confirmToggleRole();
                }}
              >
                {pendingIsPaused ? t("detail.overview.resumeAction") : t("detail.overview.pauseAction")}
              </Button>
            </AlertDialogAction>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogTitle>{t("detail.overview.deleteConfirmTitle", { academy: tenant.name })}</AlertDialogTitle>
          <AlertDialogDescription>{t("detail.overview.deleteConfirmBody")}</AlertDialogDescription>
          <div className="grid gap-1.5">
            <Label htmlFor="confirm-delete-slug">{t("detail.overview.deleteSlugLabel", { slug: tenant.slug })}</Label>
            <Input
              id="confirm-delete-slug"
              dir="ltr"
              value={confirmSlug}
              onChange={(e) => setConfirmSlug(e.target.value)}
              placeholder={tenant.slug}
              autoComplete="off"
            />
          </div>
          <AlertDialogActions>
            <AlertDialogCancel asChild>
              <Button type="button" variant="light" disabled={deleteTenant.isPending}>
                {t("detail.overview.cancel")}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant="danger"
                busy={deleteTenant.isPending}
                disabled={confirmSlug.trim().toLowerCase() !== tenant.slug}
                onClick={(e) => {
                  e.preventDefault();
                  void confirmSoftDelete();
                }}
              >
                {t("detail.overview.deleteConfirmAction")}
              </Button>
            </AlertDialogAction>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
