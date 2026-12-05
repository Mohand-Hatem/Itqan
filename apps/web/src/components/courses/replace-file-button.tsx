"use client";

import { Check, CloudUpload, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { type ReplaceError, useReplaceItemFile } from "@/lib/review";
import { accept } from "@/lib/uploads";
import { cn } from "@/lib/utils";

/** Picks a new file matching `kind`, uploads it to R2, and patches the item's `assetId` in place. */
export function ReplaceFileButton({
  courseId,
  itemId,
  kind,
  className,
  onReplaced,
}: {
  courseId: string;
  itemId: string;
  kind: "file" | "video";
  className?: string;
  onReplaced?: () => void;
}) {
  const t = useTranslations("review.replace");
  const format = useFormatter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { replace, cancel, replacing, progress, error, clearError } = useReplaceItemFile(courseId, itemId, kind);

  const errorMessage = (err: ReplaceError) => {
    if (err === "WRONG_KIND") return t(kind === "video" ? "wrongVideo" : "wrongFile");
    if (err === "UPLOAD_TOO_LARGE") return t(kind === "video" ? "tooLargeVideo" : "tooLargeFile");
    if (err === "UPLOAD_TYPE_NOT_ALLOWED") return t("typeNotAllowed");
    if (err === "UPLOAD_EMPTY") return t("empty");
    if (err === "mismatch") return t("mismatch");
    if (err === "stopped") return t("stopped");
    return t("failed");
  };

  const handlePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const updated = await replace(file);
    if (updated) {
      toast(t("done"), { icon: <Check /> });
      onReplaced?.();
    }
  };

  return (
    <div className={cn("grid gap-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept(kind)}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(e) => void handlePick(e)}
      />

      {replacing ? (
        <div className="grid gap-1.5 rounded-xl border-2 border-ink bg-[#FFFBF0] px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-sm font-semibold">
            <span className="tabular-nums">
              {t("uploading", { pct: format.number(Math.round(progress * 100) / 100, { style: "percent" }) })}
            </span>
            <button
              type="button"
              onClick={cancel}
              aria-label={t("cancel")}
              className="grid size-7 cursor-pointer place-items-center rounded-lg text-ink-2 hover:bg-sun-tint hover:text-ink"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-sun transition-[width] duration-150"
              style={{ width: `${Math.max(6, Math.round(progress * 100))}%` }}
            />
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="light"
          size="sm"
          onClick={() => {
            clearError();
            inputRef.current?.click();
          }}
          className="min-h-[46px] w-full text-[15px]"
        >
          <CloudUpload aria-hidden />
          {t("button")}
        </Button>
      )}

      {error && (
        <p role="alert" className="text-[13px] font-medium text-[#B8341A]">
          {errorMessage(error)}
        </p>
      )}
    </div>
  );
}
