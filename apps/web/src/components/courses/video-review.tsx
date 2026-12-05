"use client";

import { Check, Image as ImageIcon, Monitor, Pause, Play, UserRound } from "lucide-react";
import { useFormatter, useLocale, useNow, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { directionOf, resolveLocale } from "@/i18n/locales";
import { type TreeNode, useContentChange } from "@/lib/content";
import {
  formatTimecode,
  frameTimestamps,
  lastMinuteStart,
  useContentAccess,
  VIDEO_SPEEDS,
} from "@/lib/review";
import { cn } from "@/lib/utils";
import {
  type ChecklistItem,
  type FactRow,
  FactsCard,
  PublishActionsCard,
  PublishChecklistCard,
  ReviewBanners,
  ReviewHeader,
  reviewStateOf,
} from "./review-parts";
import { useContentToast, useSize } from "./tree-parts";

const ctl =
  "grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] border-0 bg-transparent text-paper hover:bg-[rgba(255,253,248,.12)] aria-pressed:bg-sun aria-pressed:text-ink [&_svg]:size-5";

/** video-review.html: custom native <video> player with moving student watermark, frame jumps, and 5-point publish checklist. */
export function VideoReview({
  courseId,
  courseTitle,
  node,
  parents,
}: {
  courseId: string;
  courseTitle: string;
  node: TreeNode;
  parents: TreeNode[];
}) {
  const t = useTranslations("review");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const isRtl = directionOf(resolveLocale(useLocale())) === "rtl";
  const size = useSize();
  const change = useContentChange(courseId);
  const contentToast = useContentToast();

  const asset = node.asset!;
  const state = reviewStateOf(node);
  const access = useContentAccess(node.id, state === "ready" || state === "published");

  const playerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [showWm, setShowWm] = useState(false);
  const [wmPos, setWmPos] = useState({ top: 14, left: 10 });
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  // Reset playback and checklist when asset changes.
  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setBufferedPct(0);
    setSpeedIdx(0);
    setChecked({});
  }, [node.assetId]);

  // Move watermark randomly every 4 seconds while visible so it cannot be cropped out.
  useEffect(() => {
    if (!showWm) return;
    const move = () => setWmPos({ top: 8 + Math.random() * 76, left: 4 + Math.random() * 58 });
    move();
    const id = setInterval(move, 4_000);
    return () => clearInterval(id);
  }, [showWm]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v || state === "pending" || state === "failed") return;
    if (v.paused) {
      void v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [state]);

  const seekTo = useCallback(
    (target: number, autoPlay = false) => {
      const v = videoRef.current;
      if (!v) return;
      const max = v.duration && Number.isFinite(v.duration) ? v.duration : duration;
      const clamped = Math.max(0, Math.min(max || 0, target));
      v.currentTime = clamped;
      setCurrentTime(clamped);
      if (autoPlay && v.paused) void v.play().catch(() => {});
    },
    [duration],
  );

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % VIDEO_SPEEDS.length;
    setSpeedIdx(next);
    if (videoRef.current) videoRef.current.playbackRate = VIDEO_SPEEDS[next]!;
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void playerRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  const jumpBtn =
    "cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-semibold text-blue underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue";

  const checklistItems: ChecklistItem[] = [
    { id: "starts", label: t("video.check.starts") },
    { id: "sound", label: t("video.check.sound") },
    { id: "sharp", label: t("video.check.sharp") },
    {
      id: "lastMin",
      label: t("video.check.lastMinute"),
      sub: (
        <button
          type="button"
          className={jumpBtn}
          onClick={() => seekTo(lastMinuteStart(duration), true)}
        >
          {t("video.check.jumpLastMinute")}
        </button>
      ),
    },
    {
      id: "watermark",
      label: t("video.check.watermark"),
      sub: (
        <button type="button" className={jumpBtn} onClick={() => setShowWm(true)}>
          {t("video.check.showWatermark")}
        </button>
      ),
    },
  ];

  const allChecked = checklistItems.every((i) => Boolean(checked[i.id]));

  const publish = () => {
    videoRef.current?.pause();
    change.mutate(
      { kind: "publish", id: node.id, published: true },
      {
        onSuccess: () => {
          toast(t("toast.publishedVideo"), { icon: <Check /> });
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
        onError: contentToast.failed,
      },
    );
  };

  const uploadedDate = new Date(asset.uploadedAt);
  const uploadedWhen =
    now.getTime() - uploadedDate.getTime() < 7 * 86_400_000
      ? format.relativeTime(uploadedDate, now)
      : format.dateTime(uploadedDate, { day: "numeric", month: "short" });

  const facts: FactRow[] = [
    { label: t("facts.name"), value: asset.name, ltr: true },
    ...(duration > 0 ? [{ label: t("facts.length"), value: formatTimecode(duration), ltr: true, num: true }] : []),
    { label: t("facts.size"), value: size(asset.size), num: true },
    {
      label: t("facts.uploadedBy"),
      value: asset.uploadedBy ? (
        <>
          <bdi>{asset.uploadedBy.name}</bdi>
          {" · "}
          {uploadedWhen}
        </>
      ) : (
        uploadedWhen
      ),
    },
    { label: t("facts.studentsCan"), value: t("facts.watchOnly") },
    { label: t("facts.watchLink"), value: t("facts.signed4h") },
  ];

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const watermarkText = access.data?.watermark
    ? `${access.data.watermark.name} · ${access.data.watermark.email}`
    : "";
  const jumps = duration > 0 ? frameTimestamps(duration) : [];

  return (
    <section aria-labelledby="t-review" className="pb-6">
      <ReviewHeader
        courseId={courseId}
        courseTitle={courseTitle}
        node={node}
        parents={parents}
        kind="video"
        state={state}
      />

      <ReviewBanners
        courseId={courseId}
        itemId={node.id}
        kind="video"
        state={state}
        parentTitle={parents.at(-1)?.title}
        onReplaced={() => setChecked({})}
      />

      <div className="mt-[18px] grid grid-cols-[minmax(0,1.75fr)_minmax(310px,1fr)] items-start gap-[18px] max-[1150px]:grid-cols-1">
        {/* Player column */}
        {state !== "failed" && (
          <section aria-label={t("video.playerLabel")}>
            <div ref={playerRef} className="relative overflow-hidden rounded-card bg-ink shadow-raised">
              <div className="relative aspect-video overflow-hidden bg-[#1A1712]">
                {state === "pending" ? (
                  <div className="grid size-full place-items-center content-center gap-3 bg-[rgba(26,23,18,.88)] p-5 text-center text-paper">
                    <b className="font-display text-xl">{t("pending.title")}</b>
                    <p className="max-w-[46ch] text-sm text-[#E9E1CF]">{t("pending.body")}</p>
                  </div>
                ) : access.isError ? (
                  <div className="grid size-full place-items-center p-6">
                    <Alert variant="danger" className="max-w-md">
                      <AlertTitle>{t("loadError.title")}</AlertTitle>
                      <AlertDescription>
                        <Button variant="light" size="sm" onClick={() => void access.refetch()}>
                          {t("loadError.retry")}
                        </Button>
                      </AlertDescription>
                    </Alert>
                  </div>
                ) : access.isPending || !access.data?.viewUrl ? (
                  <div className="grid size-full place-items-center text-sm font-semibold text-[#E9E1CF]">
                    {t("video.loadingPlayer")}
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      src={access.data.viewUrl}
                      playsInline
                      preload="metadata"
                      controlsList="nodownload"
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={togglePlay}
                      onPlay={() => setPlaying(true)}
                      onPause={() => setPlaying(false)}
                      onEnded={() => setPlaying(false)}
                      onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
                      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
                      onProgress={(e) => {
                        const v = e.currentTarget;
                        if (v.duration > 0 && v.buffered.length > 0) {
                          setBufferedPct(Math.min(100, (v.buffered.end(v.buffered.length - 1) / v.duration) * 100));
                        }
                      }}
                      className="size-full cursor-pointer object-contain"
                    />

                    {showWm && watermarkText && (
                      <span
                        dir="ltr"
                        style={{ top: `${wmPos.top}%`, left: `${wmPos.left}%` }}
                        className="pointer-events-none absolute rounded-md bg-[rgba(255,253,248,.16)] px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap text-[rgba(255,253,248,.58)] transition-[top,left] duration-[1200ms] ease-linear select-none"
                      >
                        {watermarkText}
                      </span>
                    )}

                    {!playing && (
                      <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={t("video.playBig")}
                        className="absolute inset-0 m-auto grid size-[84px] cursor-pointer place-items-center rounded-full border-[3px] border-ink bg-sun text-ink shadow-[0_6px_0_var(--ink)] transition-transform duration-180 ease-brand hover:scale-105"
                      >
                        <Play aria-hidden className="ms-1 size-[34px] fill-current" />
                      </button>
                    )}
                  </>
                )}
              </div>

              {state !== "pending" && access.data?.viewUrl && (
                <div className="flex flex-wrap items-center gap-1.5 px-3 py-2.5 text-paper">
                  <button
                    type="button"
                    className={ctl}
                    onClick={togglePlay}
                    aria-label={playing ? t("video.pause") : t("video.play")}
                  >
                    {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
                  </button>

                  <button
                    type="button"
                    onClick={() => seekTo(currentTime - 10)}
                    aria-label={t("video.back10")}
                    className={cn(ctl, "w-auto px-2.5 text-[13.5px] font-semibold [unicode-bidi:isolate] max-[680px]:hidden")}
                    dir="ltr"
                  >
                    −10
                  </button>
                  <button
                    type="button"
                    onClick={() => seekTo(currentTime + 10)}
                    aria-label={t("video.forward10")}
                    className={cn(ctl, "w-auto px-2.5 text-[13.5px] font-semibold [unicode-bidi:isolate] max-[680px]:hidden")}
                    dir="ltr"
                  >
                    +10
                  </button>

                  <div
                    role="slider"
                    tabIndex={0}
                    aria-label={t("video.seekLabel")}
                    aria-valuemin={0}
                    aria-valuemax={Math.round(duration)}
                    aria-valuenow={Math.round(currentTime)}
                    aria-valuetext={formatTimecode(currentTime)}
                    onClick={(e) => {
                      if (!duration) return;
                      const r = e.currentTarget.getBoundingClientRect();
                      const ratio = (isRtl ? r.right - e.clientX : e.clientX - r.left) / r.width;
                      seekTo(ratio * duration);
                    }}
                    onKeyDown={(e) => {
                      const fwd = isRtl ? "ArrowLeft" : "ArrowRight";
                      const back = isRtl ? "ArrowRight" : "ArrowLeft";
                      if (e.key === fwd) {
                        e.preventDefault();
                        seekTo(currentTime + 10);
                      } else if (e.key === back) {
                        e.preventDefault();
                        seekTo(currentTime - 10);
                      } else if (e.key === "Home") {
                        e.preventDefault();
                        seekTo(0);
                      } else if (e.key === "End") {
                        e.preventDefault();
                        seekTo(duration);
                      } else if (e.key === " " || e.key === "k") {
                        e.preventDefault();
                        togglePlay();
                      }
                    }}
                    className="relative flex h-[30px] flex-[1_1_120px] cursor-pointer items-center rounded-md focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sun"
                  >
                    <div className="relative h-1.5 w-full rounded-full bg-[rgba(255,253,248,.22)]">
                      <span
                        className="absolute inset-y-0 start-0 block rounded-full bg-[rgba(255,253,248,.35)]"
                        style={{ width: `${bufferedPct}%` }}
                      />
                      <span
                        className="absolute inset-y-0 start-0 block rounded-full bg-sun"
                        style={{ width: `${progressPct}%` }}
                      />
                      <span
                        className="absolute top-1/2 -ms-2 block size-4 -translate-y-1/2 rounded-full border-2 border-ink bg-sun"
                        style={{ insetInlineStart: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <span dir="ltr" className="min-w-[106px] text-center text-[13.5px] tabular-nums max-[680px]:min-w-0">
                    {formatTimecode(currentTime)} / {formatTimecode(duration)}
                  </span>

                  <button
                    type="button"
                    onClick={cycleSpeed}
                    aria-label={t("video.speed")}
                    dir="ltr"
                    className={cn(ctl, "w-auto px-2.5 text-[13.5px] font-semibold [unicode-bidi:isolate]")}
                  >
                    {VIDEO_SPEEDS[speedIdx]}×
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowWm((w) => !w)}
                    aria-pressed={showWm}
                    aria-label={t("video.watermarkToggle")}
                    className={ctl}
                  >
                    <UserRound aria-hidden />
                  </button>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={t("video.fullscreen")}
                    className={ctl}
                  >
                    <Monitor aria-hidden />
                  </button>
                </div>
              )}
            </div>

            {state !== "pending" && jumps.length > 0 && (
              <>
                <p className="mt-4 flex items-center gap-2 text-[13.5px] text-ink-2">
                  <ImageIcon aria-hidden className="size-4 shrink-0" />
                  <span>{t("video.framesCaption")}</span>
                </p>
                <div className="mt-3 grid grid-cols-5 gap-2 max-[680px]:grid-cols-3">
                  {jumps.map((sec, i) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => seekTo(sec, true)}
                      aria-label={t("video.jumpTo", { time: formatTimecode(sec) })}
                      className={cn(
                        "cursor-pointer overflow-hidden rounded-xl border-2 border-line bg-paper px-3 py-2.5 text-start transition-colors hover:border-ink focus-visible:border-ink focus-visible:outline-none",
                        i >= 3 && "max-[680px]:hidden",
                      )}
                    >
                      <span className="block text-xs text-ink-2">{t(`video.jumpStep.${Math.min(i, 4)}`)}</span>
                      <b dir="ltr" className="mt-0.5 block font-display text-sm font-extrabold tabular-nums">
                        {formatTimecode(sec)}
                      </b>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* Right sidebar */}
        <aside className="sticky top-4 grid gap-[18px] max-[1150px]:static">
          {state === "ready" && (
            <PublishChecklistCard
              items={checklistItems}
              checked={checked}
              onToggle={(id, v) => setChecked((prev) => ({ ...prev, [id]: v }))}
            />
          )}

          {state === "ready" && (
            <PublishActionsCard
              courseId={courseId}
              node={node}
              parents={parents}
              kind="video"
              allChecked={allChecked}
              busy={change.isPending && change.variables?.kind === "publish"}
              onPublish={publish}
              onReplaced={() => setChecked({})}
            />
          )}

          <FactsCard rows={facts} />
        </aside>
      </div>
    </section>
  );
}
