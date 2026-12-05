"use client";

import { Check, TriangleAlert, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/** code-batch.html `#dlg`: confirms revoking every unused code in a batch while reassuring used ones stay active. */
export function RevokeBatchDialog({
  open,
  onOpenChange,
  unusedCount,
  usedCount,
  busy,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unusedCount: number;
  usedCount: number;
  busy: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations("codes.revokeDialog");
  const format = useFormatter();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogTitle>{t("title", { count: unusedCount, formatted: format.number(unusedCount) })}</AlertDialogTitle>
        <AlertDialogDescription className="sr-only">
          {t("srSummary", { unused: unusedCount, used: usedCount })}
        </AlertDialogDescription>
        <ul className="m-0 grid list-none gap-2.5 p-0">
          <li className="flex items-start gap-2.5 text-[15px] leading-relaxed">
            <X aria-hidden className="mt-1 size-[18px] shrink-0 text-[#B8341A]" />
            <span>{t("stopUnused")}</span>
          </li>
          <li className="flex items-start gap-2.5 text-[15px] leading-relaxed">
            <Check aria-hidden className="mt-1 size-[18px] shrink-0 text-[#22694F]" />
            <span>{t("keepUsed", { count: usedCount, formatted: format.number(usedCount) })}</span>
          </li>
          <li className="flex items-start gap-2.5 text-[15px] leading-relaxed">
            <TriangleAlert aria-hidden className="mt-1 size-[18px] shrink-0 text-[#B8341A]" />
            <span>{t("cannotUndo")}</span>
          </li>
        </ul>
        <AlertDialogActions>
          <AlertDialogCancel asChild>
            <Button type="button" variant="ghost" disabled={busy}>
              {t("keep")}
            </Button>
          </AlertDialogCancel>
          <Button type="button" variant="danger" busy={busy} onClick={onConfirm} className="min-h-11 px-5 text-[15.5px]">
            {t("confirm")}
          </Button>
        </AlertDialogActions>
      </AlertDialogContent>
    </AlertDialog>
  );
}
