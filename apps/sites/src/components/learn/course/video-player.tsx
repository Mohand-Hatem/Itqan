"use client";

import type { ContentAccessResponse } from "@itqan/shared";
import {
  AlertCircle,
  Maximize,
  Minimize,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { msUntilRefresh } from "@/lib/course-viewer";
import { formatPosition } from "@/lib/student-courses";
import { cn } from "@/lib/utils";

const SPEEDS = [1, 1.25, 1.5, 2] as const;
const SAVE_INTERVAL_SEC = 15;
const MIN_DELTA_SEC = 5;
const HIDE_CONTROLS_MS = 2800;

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};
type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type VideoPlayerProps = {
  itemId: string;
  title: string;
  access: ContentAccessResponse;
  initialPositionSec: number;
  isRefreshing: boolean;
  onRefreshAccess: () => Promise<unknown>;
  onSaveProgress: (input: { completed?: boolean; videoPositionSec?: number }) => void;
};

export function VideoPlayer({
  itemId,
  title,
  access,
  initialPositionSec,
  isRefreshing,
  onRefreshAccess,
  onSaveProgress,
}: VideoPlayerProps) {
  const t = useTranslations("courseViewer.video");
  const tCommon = useTranslations("common");

  const playerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [seeking, setSeeking] = useState(false);
  const [resumedBanner, setResumedBanner] = useState<string | null>(null);
  const [playError, setPlayError] = useState(false);

  // Refs to coordinate silent signed URL swaps without losing playback position.
  const appliedInitialItemRef = useRef<string | null>(null);
  const pendingSwapRef = useRef<{ time: number; play: boolean } | null>(null);
  const lastSavedSecRef = useRef<number>(Math.floor(initialPositionSec));
  const lastUrlRef = useRef<string | null>(access.viewUrl);
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;
  const onRefreshRef = useRef(onRefreshAccess);
  onRefreshRef.current = onRefreshAccess;

  // Reset state when switching to a different video lesson.
  useEffect(() => {
    appliedInitialItemRef.current = null;
    pendingSwapRef.current = null;
    lastSavedSecRef.current = Math.floor(initialPositionSec);
    lastUrlRef.current = access.viewUrl;
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
    setPlayError(false);
    setResumedBanner(null);
    setControlsVisible(true);
  }, [itemId]);

  // Sync React state with browser fullscreen changes (including Esc key).
  useEffect(() => {
    const sync = () => {
      const doc = document as FullscreenDoc;
      const fsEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      if (fsEl && playerRef.current && fsEl === playerRef.current) {
        setIsFullscreen(true);
      } else if (!fsEl) {
        setIsFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        const doc = document as FullscreenDoc;
        if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
          setIsFullscreen(false);
        }
      }
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  // Detect signed URL swap for the same video item and capture playback state.
  useEffect(() => {
    if (!access.viewUrl || access.viewUrl === lastUrlRef.current) return;
    lastUrlRef.current = access.viewUrl;
    const el = videoRef.current;
    if (el && el.readyState >= 1) {
      pendingSwapRef.current = { time: el.currentTime, play: !el.paused };
      el.load();
    }
  }, [access.viewUrl]);

  // Schedule silent signed URL refresh ahead of expiry (FR-C06 / step 7.9).
  useEffect(() => {
    if (!access.expiresAt) return;
    const delay = msUntilRefresh(access.expiresAt);
    const timer = window.setTimeout(() => {
      void onRefreshRef.current();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [access.expiresAt]);

  // Flush final position on unmount if the student watched further.
  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      const el = videoRef.current;
      if (!el) return;
      const pos = Math.floor(el.currentTime);
      if (pos > 0 && Math.abs(pos - lastSavedSecRef.current) >= MIN_DELTA_SEC) {
        onSaveRef.current({ videoPositionSec: pos });
      }
    };
  }, [itemId]);

  const scheduleHideControls = useCallback(() => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    setControlsVisible(true);
    hideTimerRef.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
      }
    }, HIDE_CONTROLS_MS);
  }, []);

  const flushPosition = useCallback((force = false) => {
    const el = videoRef.current;
    if (!el || !Number.isFinite(el.currentTime)) return;
    const pos = Math.floor(el.currentTime);
    if (pos <= 0) return;
    if (force || Math.abs(pos - lastSavedSecRef.current) >= SAVE_INTERVAL_SEC) {
      lastSavedSecRef.current = pos;
      onSaveRef.current({ videoPositionSec: pos });
    }
  }, []);

  const updateBuffered = useCallback(() => {
    const el = videoRef.current;
    if (!el || !el.buffered.length) return;
    setBufferedEnd(el.buffered.end(el.buffered.length - 1));
  }, []);

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = speed;
    el.volume = volume;
    el.muted = muted;
    if (Number.isFinite(el.duration)) setDuration(el.duration);
    updateBuffered();

    if (pendingSwapRef.current) {
      const { time, play } = pendingSwapRef.current;
      pendingSwapRef.current = null;
      if (Number.isFinite(time) && time > 0) {
        el.currentTime = Math.min(time, el.duration || time);
        setCurrentTime(el.currentTime);
      }
      if (play) {
        void el.play().catch(() => {
          // Autoplay after reload may be blocked if user interacted elsewhere
        });
      }
      return;
    }

    if (appliedInitialItemRef.current !== itemId) {
      appliedInitialItemRef.current = itemId;
      if (initialPositionSec > 2 && (!el.duration || initialPositionSec < el.duration - 2)) {
        el.currentTime = initialPositionSec;
        setCurrentTime(initialPositionSec);
        setResumedBanner(t("resumedAt", { time: formatPosition(initialPositionSec) }));
      }
    }
  };

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {
        setPlayError(true);
      });
    } else {
      el.pause();
    }
    scheduleHideControls();
  }, [scheduleHideControls]);

  const seekTo = useCallback(
    (seconds: number) => {
      const el = videoRef.current;
      if (!el) return;
      const max = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
      const clamped = Math.max(0, max > 0 ? Math.min(max, seconds) : seconds);
      el.currentTime = clamped;
      setCurrentTime(clamped);
      scheduleHideControls();
    },
    [duration, scheduleHideControls],
  );

  const handleRewind10 = () => seekTo((videoRef.current?.currentTime ?? currentTime) - 10);
  const handleForward10 = () => seekTo((videoRef.current?.currentTime ?? currentTime) + 10);

  const handleSpeed = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextSpeed;
    }
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed as (typeof SPEEDS)[number]);
    const next = SPEEDS[(idx + 1) % SPEEDS.length]!;
    handleSpeed(next);
  };

  const toggleMute = () => {
    const el = videoRef.current;
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (el) {
      el.muted = nextMuted;
      if (!nextMuted && el.volume === 0) {
        el.volume = 1;
        setVolume(1);
      }
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    setVolume(clamped);
    setMuted(clamped === 0);
    if (videoRef.current) {
      videoRef.current.volume = clamped;
      videoRef.current.muted = clamped === 0;
    }
  };

  /**
   * Fullscreens the outer player container (wrapping BOTH <video> and .video-wm) instead of the
   * bare <video> element so the moving student watermark remains visible in fullscreen (FR-C05).
   * Falls back to fixed full-viewport mode on iOS Safari / webviews where element fullscreen is unavailable.
   */
  const toggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDoc;
    const container = playerRef.current as FullscreenEl | null;
    if (!container) return;

    const activeFs = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    if (activeFs) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen().catch(() => undefined);
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      }
      setIsFullscreen(false);
      scheduleHideControls();
      return;
    }

    if (isFullscreen) {
      setIsFullscreen(false);
      scheduleHideControls();
      return;
    }

    let enteredNative = false;
    const nativeAllowed = doc.fullscreenEnabled ?? true;
    try {
      if (nativeAllowed && container.requestFullscreen) {
        await Promise.race([
          container.requestFullscreen(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 250)),
        ]);
        enteredNative = Boolean(doc.fullscreenElement);
      } else if (nativeAllowed && container.webkitRequestFullscreen) {
        await Promise.race([
          Promise.resolve(container.webkitRequestFullscreen()),
          new Promise<void>((resolve) => window.setTimeout(resolve, 250)),
        ]);
        enteredNative = Boolean(doc.webkitFullscreenElement);
      }
    } catch {
      enteredNative = false;
    }

    if (!enteredNative) {
      setIsFullscreen(true);
    }
    scheduleHideControls();
  }, [isFullscreen, scheduleHideControls]);

  const handleEnded = () => {
    setPlaying(false);
    setControlsVisible(true);
    const el = videoRef.current;
    const pos = el && Number.isFinite(el.duration) ? Math.floor(el.duration) : Math.floor(el?.currentTime ?? 0);
    lastSavedSecRef.current = pos;
    onSaveRef.current({ completed: true, videoPositionSec: pos });
  };

  const handleRefreshNow = async () => {
    setPlayError(false);
    await onRefreshAccess();
  };

  const seekFromClientX = (bar: HTMLDivElement, clientX: number) => {
    if (!duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekTo(ratio * duration);
  };

  if (!access.viewUrl) {
    return (
      <Alert variant="error">
        <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{t("playError")}</span>
          <Button size="sm" variant="outline" onClick={() => void handleRefreshNow()}>
            {tCommon("retry")}
          </Button>
        </div>
      </Alert>
    );
  }

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;
  const showOverlay = !playing || controlsVisible || seeking;

  return (
    <div className="space-y-3">
      {/* Dark chalkboard frame; playerRef enters fullscreen so the moving watermark stays visible */}
      <div
        ref={playerRef}
        tabIndex={0}
        aria-label={title}
        onMouseMove={scheduleHideControls}
        onMouseLeave={() => {
          if (playing && !seeking) setControlsVisible(false);
        }}
        onTouchStart={scheduleHideControls}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
          if (e.key === " " || e.key.toLowerCase() === "k") {
            e.preventDefault();
            togglePlay();
          } else if (e.key.toLowerCase() === "f") {
            e.preventDefault();
            void toggleFullscreen();
          } else if (e.key.toLowerCase() === "m") {
            e.preventDefault();
            toggleMute();
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            handleRewind10();
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            handleForward10();
          }
        }}
        className={cn(
          "overflow-hidden bg-black shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-accent",
          isFullscreen
            ? "fixed inset-0 z-50 flex h-dvh w-screen items-center justify-center rounded-none border-0"
            : "relative aspect-video w-full rounded-xl border border-board-border bg-board-deep",
        )}
      >
        <video
          ref={videoRef}
          key={itemId}
          src={access.viewUrl}
          disablePictureInPicture
          playsInline
          aria-label={title}
          onClick={togglePlay}
          onDoubleClick={() => void toggleFullscreen()}
          onContextMenu={(e) => e.preventDefault()}
          onLoadedMetadata={handleLoadedMetadata}
          onDurationChange={() => {
            const d = videoRef.current?.duration;
            if (d && Number.isFinite(d)) setDuration(d);
          }}
          onProgress={updateBuffered}
          onTimeUpdate={() => {
            const el = videoRef.current;
            if (el && !seeking) setCurrentTime(el.currentTime);
            flushPosition(false);
          }}
          onPlay={() => {
            setPlaying(true);
            setPlayError(false);
            scheduleHideControls();
          }}
          onPause={() => {
            setPlaying(false);
            setControlsVisible(true);
            flushPosition(true);
          }}
          onEnded={handleEnded}
          onError={() => setPlayError(true)}
          className="h-full w-full cursor-pointer object-contain"
        />

        {/* Moving deterrence watermark overlay — stays on top in both normal and fullscreen (FR-C05) */}
        {access.watermark ? (
          <div className="video-wm z-10" aria-hidden="true">
            <bdi>{access.watermark.name}</bdi> · <span dir="ltr">{access.watermark.email}</span>
          </div>
        ) : null}

        {/* Center play pill when paused */}
        {!playing ? (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={t("play")}
            className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-black/25 transition-colors hover:bg-black/35"
          >
            <span className="flex size-16 items-center justify-center rounded-full border-2 border-white/80 bg-board-deep/90 text-white shadow-lg transition-transform hover:scale-105">
              <Play className="ms-0.5 size-7 fill-current" aria-hidden="true" />
            </span>
          </button>
        ) : null}

        {resumedBanner ? (
          <div className="pointer-events-none absolute inset-x-4 bottom-20 z-15 flex justify-center">
            <span className="rounded-full bg-board-deep/90 px-3.5 py-1 text-[13px] font-medium text-accent-on-board shadow-sm ring-1 ring-board-border">
              {resumedBanner}
            </span>
          </div>
        ) : null}

        {/* Custom overlay controls bar (lives inside playerRef so it works seamlessly in fullscreen) */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3.5 pt-8 pb-3 text-white transition-opacity duration-200",
            showOverlay ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          {/* Always LTR media seek bar so playback timeline flows left -> right */}
          <div
            dir="ltr"
            role="slider"
            tabIndex={0}
            aria-label={t("seekLabel")}
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={formatPosition(Math.floor(currentTime))}
            onPointerDown={(e) => {
              setSeeking(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              seekFromClientX(e.currentTarget, e.clientX);
            }}
            onPointerMove={(e) => {
              if (!seeking) return;
              seekFromClientX(e.currentTarget, e.clientX);
            }}
            onPointerUp={(e) => {
              if (!seeking) return;
              setSeeking(false);
              e.currentTarget.releasePointerCapture(e.pointerId);
              flushPosition(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                handleRewind10();
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                handleForward10();
              } else if (e.key === "Home") {
                e.preventDefault();
                seekTo(0);
              } else if (e.key === "End") {
                e.preventDefault();
                seekTo(duration);
              }
            }}
            className="group/seek relative mb-2 flex h-5 cursor-pointer items-center outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="relative h-1.5 w-full rounded-full bg-white/25 transition-all group-hover/seek:h-2">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-white/40"
                style={{ width: `${bufferedPct}%` }}
              />
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-accent"
                style={{ width: `${progressPct}%` }}
              />
              <span
                className="absolute top-1/2 -ml-2 size-3.5 -translate-y-1/2 rounded-full bg-white shadow ring-2 ring-accent"
                style={{ left: `${progressPct}%` }}
              />
            </div>
          </div>

          <div dir="ltr" className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? t("pause") : t("play")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {playing ? <Pause className="size-4.5" aria-hidden="true" /> : <Play className="size-4.5 fill-current" aria-hidden="true" />}
              </button>

              <button
                type="button"
                onClick={handleRewind10}
                aria-label={t("rewind10")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleForward10}
                aria-label={t("forward10")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
              >
                <RotateCw className="size-4" aria-hidden="true" />
              </button>

              <span className="ms-1 font-code text-[12.5px] font-medium text-white/90 tabular-nums">
                {formatPosition(Math.floor(currentTime))} / {formatPosition(Math.floor(duration))}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted || volume === 0 ? t("unmute") : t("mute")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="size-4.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="size-4.5" aria-hidden="true" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                aria-label={t("volume")}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="hidden h-1.5 w-20 cursor-pointer accent-accent sm:block"
              />

              <button
                type="button"
                onClick={cycleSpeed}
                aria-label={t("speed")}
                className="min-h-9 cursor-pointer rounded-lg px-2.5 font-code text-[13px] font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {speed}×
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? t("exitFullscreen") : t("fullscreen")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {isFullscreen ? (
                  <Minimize className="size-4.5" aria-hidden="true" />
                ) : (
                  <Maximize className="size-4.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick study controls bar (-10s rewind + playback speed) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleRewind10}>
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>{t("rewind10")}</span>
          </Button>
          {isRefreshing ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <RefreshCw className="size-3.5 animate-spin" aria-hidden="true" />
              {t("refreshing")}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label={t("speed")}>
          <span className="me-1 text-[13px] font-medium text-muted-foreground">{t("speed")}</span>
          {SPEEDS.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleSpeed(rate)}
              aria-pressed={speed === rate}
              dir="ltr"
              className={cn(
                "min-h-9 min-w-11 cursor-pointer rounded-md px-2.5 font-code text-[13px] font-semibold transition-colors",
                speed === rate
                  ? "bg-primary text-on-primary"
                  : "border border-border bg-background text-foreground hover:bg-surface-low",
              )}
            >
              {rate}×
            </button>
          ))}
        </div>
      </div>

      {playError ? (
        <Alert variant="warning">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
            <span>{t("playError")}</span>
            <Button size="sm" variant="outline" onClick={() => void handleRefreshNow()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              {tCommon("retry")}
            </Button>
          </div>
        </Alert>
      ) : null}
    </div>
  );
}
