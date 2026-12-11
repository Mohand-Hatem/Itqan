"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import type { AdminMember } from "@itqan/shared";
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
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { mapMemberError, minPasswordForRole, useSetAdminUserPassword } from "@/lib/admin-tenant-detail";
import { generateTempPassword } from "@/lib/admin-tenants";

/** Super Admin temporary password reset modal (POST /api/admin/users/:userId/password). */
export function SetPasswordDialog({
  tenantId,
  member,
  onClose,
}: {
  tenantId: string;
  member: AdminMember | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin");
  const setPassword = useSetAdminUserPassword(tenantId);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const minLen = member ? minPasswordForRole(member.role) : 12;

  useEffect(() => {
    if (member) {
      setValue("");
      setError(null);
    }
  }, [member]);

  const handleGenerate = () => {
    setValue(generateTempPassword(Math.max(14, minLen)));
    setError(null);
  };

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("create.copiedPassword"));
    } catch {
      // Clipboard may be unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) return;
    if (value.length < minLen || value.length > 128) {
      setError(t("detail.members.errors.passwordTooShort"));
      return;
    }
    setError(null);
    try {
      const res = await setPassword.mutateAsync({ userId: member.userId, newPassword: value });
      toast.success(
        t("detail.members.passwordDialog.toastSuccess", {
          name: member.name,
          sessions: res.sessionsEnded,
        }),
      );
      onClose();
    } catch (err) {
      setError(t(`detail.members.errors.${mapMemberError(err)}`));
    }
  };

  return (
    <Dialog open={member !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <div>
          <DialogTitle>{t("detail.members.passwordDialog.title")}</DialogTitle>
          <DialogDescription className="mt-1">
            {member ? t("detail.members.passwordDialog.desc", { name: member.name }) : ""}
          </DialogDescription>
        </div>

        <form noValidate onSubmit={handleSubmit} className="grid gap-4">
          {error && (
            <Alert variant="danger">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="admin-set-pass">{t("detail.members.passwordDialog.passwordLabel")}</Label>
              <div className="flex items-center gap-1.5">
                <Button type="button" size="sm" variant="light" onClick={handleGenerate}>
                  <KeyRound aria-hidden className="size-3.5" />
                  {t("create.generatePassword")}
                </Button>
                {value ? (
                  <Button type="button" size="sm" variant="light" onClick={handleCopy}>
                    <Copy aria-hidden className="size-3.5" />
                    {t("create.copyPassword")}
                  </Button>
                ) : null}
              </div>
            </div>
            <PasswordInput
              id="admin-set-pass"
              autoComplete="new-password"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby="admin-set-pass-err"
            />
            {member && (
              <p className="text-[12.5px] text-ink-2">
                {t("detail.members.passwordDialog.passwordHint", {
                  min: minLen,
                  role: t(`detail.members.roles.${member.role}`),
                })}
              </p>
            )}
            <FieldError id="admin-set-pass-err">{error ?? undefined}</FieldError>
          </div>

          <DialogActions className="pt-1">
            <DialogClose asChild>
              <Button type="button" variant="light" disabled={setPassword.isPending}>
                {t("detail.overview.cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" busy={setPassword.isPending} disabled={value.length < minLen}>
              {t("detail.members.passwordDialog.submit")}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
