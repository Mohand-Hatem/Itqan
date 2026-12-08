"use client";

import { UPLOAD_LIMITS } from "@itqan/shared";
import { Check, CloudUpload, RefreshCw, TriangleAlert, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { accept, checkFile, fileMime, type Upload, type useUploads } from "@/lib/uploads";
import { cn } from "@/lib/utils";
import { KindIcon, useSize } from "./tree-parts";

// courses.html (step 7.3): the drop zone under the tree, the upload bar and the side panel of a file on its way up.

/** courses.html `.prog`: the blue bar of an upload. */
export function UploadBar({ value, label, className }: { value: number; label?: string; className?: string }) {
  const pct = Math.round(value * 100);
  return (
    <span
      {...(label ? { role: "progressbar", "aria-label": label, "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 } : { "aria-hidden": true })}
      className={cn("mt-1 block h-[5px] max-w-[220px] overflow-hidden rounded-full bg-line", className)}
    >
      <i className="block h-full rounded-[inherit] bg-blue transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
    </span>
  );
}

/** "Uploading 64%" or "Upload failed". On phones only "Upload failed" stays: the bar already shows the progress, and the title needs the room. */
export function UploadChip({ upload }: { upload: Upload }) {
  const t = useTranslations("content.upload");
  const format = useFormatter();
  return upload.failed ? (
    <Badge variant="bad" data-keep="">{t("failedChip")}</Badge>
  ) : (
    <Badge variant="info" className="tabular-nums">
      {t("uploadingChip", { pct: format.number(upload.progress, { style: "percent" }) })}
    </Badge>
  );
}

/** Checks each file before anything is sent; refused ones get a toast, the rest start uploading. */
export function useUploadIntake(uploads: ReturnType<typeof useUploads>, onStarted: (first: Upload) => void) {
  const t = useTranslations("content.upload");
  const size = useSize();
  return (files: File[], parentId: string | null) => {
    const ok = files.filter((f) => {
      const refused = checkFile(f);
      if (refused) toast(t(`refused.${refused}`, { name: f.name, limit: size(UPLOAD_LIMITS[fileMime(f)] ?? 0) }));
      return !refused;
    });
    const [first] = ok.length ? uploads.start(ok, parentId) : [];
    if (first) onStarted(first);
  };
}

/** A finished upload's toast. */
export function useUploadedToast() {
  const t = useTranslations("content.upload");
  return (name: string) => toast(t("done", { name }), { icon: <Check /> });
}

/** courses.html `.drop`: click or drop files to upload them into the picked chapter or lecture. */
export function UploadDrop({ target, onFiles }: { target: { id: string; title: string } | null; onFiles: (files: File[], parentId: string) => void }) {
  const t = useTranslations("content.upload");
  const size = useSize();
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const lim = (mime: string) => size(UPLOAD_LIMITS[mime]!);
  return (
    <>
      <button
        type="button"
        aria-disabled={!target}
        aria-describedby="drop-limits"
        onClick={() => target && input.current?.click()}
        onDragOver={(e) => {
          if (!target) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (target) onFiles([...e.dataTransfer.files], target.id);
        }}
        className={cn(
          "mt-3 flex w-full items-center gap-3.5 rounded-[14px] border-2 border-dashed border-[#D9C69A] bg-[#FFFBF2] p-4 text-start outline-none transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue",
          target ? "cursor-pointer hover:border-ink hover:bg-sun-tint" : "cursor-default",
          over && "border-ink bg-sun-tint",
        )}
      >
        <span className="grid size-[46px] flex-none place-items-center rounded-full border-2 border-ink bg-paper">
          <CloudUpload aria-hidden className="size-[22px]" />
        </span>
        <span className="grid min-w-0">
          {/* Isolated (FSI…PDI): an Arabic name keeps its order inside the English quotes, and the other way round. */}
          <b className="text-[14.5px]">{target ? t("into", { name: isolate(target.title) }) : t("pick")}</b>
          <small id="drop-limits" className="text-[12.5px] text-ink-2">
            {t("limits", { doc: lim("application/pdf"), image: lim("image/png"), video: lim("video/mp4") })}
          </small>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={accept()}
        onChange={(e) => {
          if (target) onFiles([...(e.target.files ?? [])], target.id);
          e.target.value = "";
        }}
      />
    </>
  );
}

const isolate = (s: string) => String.fromCodePoint(0x2068) + s + String.fromCodePoint(0x2069);

const block = "grid min-w-0 grid-cols-1 gap-2 border-t border-line pt-3.5";
const label = "text-[13px] font-semibold text-ink-2";
const note = "text-[13px] text-ink-2";

/** courses.html `#details` for a file still on its way up: progress, Cancel upload, or why it failed and Upload again. */
export function UploadDetails({ upload, onRetry, onCancel }: { upload: Upload; onRetry: () => void; onCancel: () => void }) {
  const t = useTranslations("content");
  const size = useSize();
  const asset = { name: upload.file.name };
  return (
    <Card aria-label={t("details.label")} className="sticky top-4 grid grid-cols-1 gap-4 max-[1100px]:static">
      <div className="flex min-w-0 items-center gap-2.5">
        <KindIcon node={{ kind: upload.kind, asset }} className="size-[42px] rounded-xl" />
        <span className="grid min-w-0 flex-1 grid-cols-1">
          <small className="text-[12.5px] text-ink-2">{t(`kind.${upload.kind}`)}</small>
          <b className="font-display text-lg leading-snug [overflow-wrap:anywhere]"><bdi>{upload.title}</bdi></b>
        </span>
      </div>

      <div className={block}>
        <span className={label}>{t("details.visible")}</span>
        <Switch checked={false} disabled className="justify-self-start">
          {t("details.notPublished")}
        </Switch>
        <p className={note}>{t("details.notReady")}</p>
      </div>

      <div className={block}>
        <span className={label}>{t("details.file")}</span>
        <div className="flex min-w-0 items-center gap-3 rounded-xl bg-[#FBF5E8] p-3">
          <KindIcon node={{ kind: upload.kind, asset }} className="bg-paper" />
          <div className="grid min-w-0 flex-1 grid-cols-1">
            <b dir="ltr" className="truncate text-start text-sm">{upload.file.name}</b>
            <small className="truncate text-[12.5px] text-ink-2">{size(upload.file.size)}</small>
          </div>
          <Badge variant={upload.failed ? "bad" : "info"}>{upload.failed ? t("upload.failedChip") : t("tree.uploading")}</Badge>
        </div>
        {upload.failed ? (
          <div role="alert" className="flex gap-2.5 rounded-xl bg-coral-tint p-3 text-[13.5px] text-[#8E2A14]">
            <TriangleAlert aria-hidden className="mt-0.5 size-[18px] flex-none" />
            <span>{t(`upload.reason.${upload.failed}`)}</span>
          </div>
        ) : (
          <>
            <UploadBar value={upload.progress} label={t("upload.progress", { name: upload.file.name })} className="max-w-none" />
            <p className={note}>{t("upload.keepOpen")}</p>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {upload.failed && (
            <Button size="sm" className="min-h-10" onClick={onRetry}>
              <RefreshCw aria-hidden />
              {t("upload.again")}
            </Button>
          )}
          <Button variant="light" size="sm" className="min-h-10" onClick={onCancel}>
            <X aria-hidden />
            {t("upload.cancel")}
          </Button>
        </div>
      </div>
    </Card>
  );
}
