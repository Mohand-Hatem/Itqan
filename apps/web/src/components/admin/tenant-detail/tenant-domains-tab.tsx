"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Globe, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { TenantDomainHostSchema, type AdminDomain } from "@itqan/shared";
import { FieldError } from "@/components/auth/fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
  mapDomainError,
  useAddAdminDomain,
  useAdminDomains,
  useRemoveAdminDomain,
  useSetPrimaryAdminDomain,
} from "@/lib/admin-tenant-detail";

const addDomainSchema = z.object({
  host: TenantDomainHostSchema,
});

/** Custom domain management tab (Step 10S.10 — list, add, promote primary, remove). */
export function TenantDomainsTab({ tenantId }: { tenantId: string }) {
  const t = useTranslations("admin.detail.domains");
  const tDetail = useTranslations("admin.detail");
  const format = useFormatter();

  const domainsQuery = useAdminDomains(tenantId);
  const addDomain = useAddAdminDomain(tenantId);
  const setPrimary = useSetPrimaryAdminDomain(tenantId);
  const removeDomain = useRemoveAdminDomain(tenantId);

  const [makePrimaryOnAdd, setMakePrimaryOnAdd] = useState(false);
  const [domainToRemove, setDomainToRemove] = useState<AdminDomain | null>(null);

  const form = useForm({
    resolver: zodResolver(addDomainSchema),
    defaultValues: { host: "" },
  });

  const onAdd = form.handleSubmit(async ({ host }) => {
    try {
      const created = await addDomain.mutateAsync({
        host: host.trim().toLowerCase(),
        ...(makePrimaryOnAdd ? { isPrimary: true } : {}),
      });
      toast.success(t("toastAdded", { host: created.host }));
      form.reset();
      setMakePrimaryOnAdd(false);
    } catch (err) {
      const key = mapDomainError(err);
      const msg = t(`errors.${key}`);
      if (key === "generic") toast.error(msg);
      else form.setError("host", { type: "server", message: msg }, { shouldFocus: true });
    }
  });

  const handleSetPrimary = async (domain: AdminDomain) => {
    try {
      await setPrimary.mutateAsync(domain.id);
      toast.success(t("toastPrimary", { host: domain.host }));
    } catch (err) {
      toast.error(t(`errors.${mapDomainError(err)}`));
    }
  };

  const handleConfirmRemove = async () => {
    if (!domainToRemove) return;
    const target = domainToRemove;
    try {
      await removeDomain.mutateAsync(target.id);
      toast.success(t("toastRemoved", { host: target.host }));
      setDomainToRemove(null);
    } catch (err) {
      toast.error(t(`errors.${mapDomainError(err)}`));
    }
  };

  const { errors, isSubmitting } = form.formState;
  const items = domainsQuery.data?.items ?? [];

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("desc")}</CardDescription>
        </CardHeader>

        <form noValidate onSubmit={onAdd} className="grid gap-3">
          <div className="flex flex-wrap items-start gap-3">
            <div className="grid min-w-[240px] flex-1 gap-1.5">
              <Label htmlFor="admin-domain-host">{t("hostLabel")}</Label>
              <Input
                id="admin-domain-host"
                dir="ltr"
                placeholder={t("hostPlaceholder")}
                aria-invalid={errors.host ? true : undefined}
                aria-describedby="admin-err-domain-host"
                {...form.register("host")}
              />
              <p className="text-[12.5px] text-ink-2">{t("hostHint")}</p>
              <FieldError id="admin-err-domain-host">
                {errors.host && (errors.host.type === "server" ? errors.host.message : t("errors.invalidHost"))}
              </FieldError>
            </div>

            <div className="pt-[29px] max-tablet:pt-0">
              <Button type="submit" busy={isSubmitting}>
                <Plus aria-hidden className="size-4" />
                {t("addButton")}
              </Button>
            </div>
          </div>

          <label className="inline-flex w-fit cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
            <Checkbox
              checked={makePrimaryOnAdd}
              onCheckedChange={(checked) => setMakePrimaryOnAdd(checked === true)}
            />
            <span>{t("setPrimaryOnAdd")}</span>
          </label>
        </form>
      </Card>

      {domainsQuery.isPending ? (
        <Card className="h-32 animate-pulse bg-[#F4EFE4]" />
      ) : domainsQuery.isError ? (
        <Alert variant="danger">
          <AlertTitle>{tDetail("errorTitle")}</AlertTitle>
          <AlertDescription>
            <p>{tDetail("errorBody")}</p>
            <Button type="button" size="sm" variant="light" onClick={() => domainsQuery.refetch()}>
              {tDetail("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center gap-2.5 py-10 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-sun-tint text-ink">
            <Globe aria-hidden className="size-6" />
          </div>
          <h3 className="font-display text-lg font-extrabold">{t("emptyTitle")}</h3>
          <p className="max-w-md text-sm text-ink-2">{t("emptyBody")}</p>
        </Card>
      ) : (
        <div className="grid gap-3">
          {items.map((domain) => (
            <Card key={domain.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span dir="ltr" className="truncate font-mono text-base font-bold text-ink">
                    {domain.host}
                  </span>
                  <Badge variant={domain.isPrimary ? "ok" : "off"}>
                    {domain.isPrimary ? t("primaryBadge") : t("secondaryBadge")}
                  </Badge>
                </div>
                <p className="mt-1 text-[12.5px] text-ink-2">
                  {t("addedAt", { date: format.dateTime(new Date(domain.createdAt), { dateStyle: "medium" }) })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!domain.isPrimary && (
                  <Button
                    type="button"
                    size="sm"
                    variant="light"
                    busy={setPrimary.isPending && setPrimary.variables === domain.id}
                    onClick={() => void handleSetPrimary(domain)}
                  >
                    <Star aria-hidden className="size-3.5" />
                    {t("makePrimary")}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => setDomainToRemove(domain)}
                >
                  <Trash2 aria-hidden className="size-3.5" />
                  {t("remove")}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={domainToRemove !== null} onOpenChange={(open) => !open && setDomainToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {domainToRemove ? t("removeConfirmTitle", { host: domainToRemove.host }) : ""}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {domainToRemove ? t("removeConfirmBody", { host: domainToRemove.host }) : ""}
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogCancel asChild>
              <Button type="button" variant="light" disabled={removeDomain.isPending}>
                {tDetail("overview.cancel")}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant="danger"
                busy={removeDomain.isPending}
                onClick={(e) => {
                  e.preventDefault();
                  void handleConfirmRemove();
                }}
              >
                {t("removeConfirmAction")}
              </Button>
            </AlertDialogAction>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
