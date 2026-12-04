"use client";

import type { GradeRelease, QuizNavigation, ReviewMode } from "@itqan/shared";
import { Clock3, Info, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { FieldError } from "@/components/auth/fields";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { FilterTrigger } from "@/components/ui/filter";
import { Input } from "@/components/ui/input";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import type { QuizDraft, QuizField } from "@/lib/quizzes";
import { cn } from "@/lib/utils";

// quizzes.html `.side-set`: timing, limits, shuffling, navigation, grade release and review (FR-X03, X07, X08).

const RELEASES: GradeRelease[] = ["on_submit", "all_submitted", "on_close", "manual"];
const REVIEWS: ReviewMode[] = ["grade", "grade_answers", "full"];
const set = "grid gap-2 border-t border-line py-3.5 first-of-type:border-t-0 first-of-type:pt-1";
const lbl = "flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 [&_svg]:size-[15px]";
const small = "grid min-w-0 gap-1 text-[12.5px] text-ink-2";
const input = "min-h-11 px-2.5 text-[14.5px]";
const note = "text-[12.5px] text-ink-2";
const guard = "flex gap-2.5 rounded-xl bg-blue-tint p-3 text-[13px] text-[#183A8C] [&_svg]:mt-0.5 [&_svg]:size-[18px] [&_svg]:flex-none";

export type FieldProps = (f: QuizField) => { "aria-invalid"?: true; "aria-describedby"?: string };

export function QuizSettings({
  draft: d,
  edit,
  errors,
  field,
  locked,
}: {
  draft: QuizDraft;
  edit: (patch: Partial<QuizDraft>) => void;
  errors: Set<QuizField>;
  field: FieldProps;
  /** Published: only the times can change (the API locks the rest). */
  locked: boolean;
}) {
  const t = useTranslations("quizzes.settings");
  const te = useTranslations("quizzes.errors");
  const num = (id: string, f: "durationMin" | "graceSec" | "maxAttempts" | "passMark", min: number, max: number) => (
    <label className={small}>
      <span>{t(f)}</span>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={d[f]}
        disabled={locked}
        onChange={(e) => edit({ [f]: e.target.value })}
        className={cn(input, "tabular-nums")}
        {...field(f)}
      />
    </label>
  );

  return (
    <aside aria-labelledby="t-set" className="sticky top-4 grid min-w-0 gap-1 rounded-card bg-paper px-5.5 py-5 text-ink shadow-card max-[1150px]:static">
      <h3 id="t-set" className="mb-1 text-lg font-bold">
        {t("title")}
      </h3>
      {locked && (
        <p className={cn(guard, "mb-2 bg-sun-tint text-ink")}>
          <Lock aria-hidden />
          {t("locked")}
        </p>
      )}

      <div className={set}>
        <span className={lbl}>
          <Clock3 aria-hidden />
          {t("when")}
        </span>
        <div className="grid grid-cols-1 gap-2.5 max-[1150px]:grid-cols-2 max-[760px]:grid-cols-1">
          <label className={small}>
            <span>{t("opens")}</span>
            <Input id="qz-opens" type="datetime-local" value={d.opensAt} onChange={(e) => edit({ opensAt: e.target.value })} className={input} {...field("opensAt")} />
          </label>
          <label className={small}>
            <span>{t("closes")}</span>
            <Input id="qz-closes" type="datetime-local" value={d.closesAt} onChange={(e) => edit({ closesAt: e.target.value })} className={input} {...field("closesAt")} />
          </label>
        </div>
        <FieldError id="err-qz-opensAt">{errors.has("opensAt") && te("opensAt")}</FieldError>
        <FieldError id="err-qz-closesAt">{errors.has("closesAt") && te("closesAt", { minutes: Number(d.durationMin) || 0 })}</FieldError>
      </div>

      <div className={set}>
        <div className="grid grid-cols-2 gap-2.5">
          {num("qz-dur", "durationMin", 1, 300)}
          {num("qz-grace", "graceSec", 0, 300)}
          {num("qz-att", "maxAttempts", 1, 10)}
          {num("qz-pass", "passMark", 0, 100)}
        </div>
        {(["durationMin", "graceSec", "maxAttempts", "passMark"] as const).map((f) => (
          <FieldError key={f} id={`err-qz-${f}`}>
            {errors.has(f) && te(f)}
          </FieldError>
        ))}
        <p className={note}>{t("serverClock")}</p>
      </div>

      <div className={set}>
        <Switch checked={d.shuffleQuestions} disabled={locked} onCheckedChange={(v) => edit({ shuffleQuestions: v })} className="flex-row-reverse justify-between">
          {t("shuffleQuestions")}
        </Switch>
        <Switch checked={d.shuffleOptions} disabled={locked} onCheckedChange={(v) => edit({ shuffleOptions: v })} className="flex-row-reverse justify-between">
          {t("shuffleOptions")}
        </Switch>
        <span id="qz-nav" className={cn(lbl, "mt-1.5")}>
          {t("navigation")}
        </span>
        <Segmented value={d.navigation} onValueChange={(v) => edit({ navigation: v as QuizNavigation })} aria-labelledby="qz-nav" disabled={locked} className="flex">
          {(["free", "linear"] as const).map((n) => (
            <SegmentedItem key={n} value={n} className="flex-1 justify-center">
              {t(`nav.${n}`)}
            </SegmentedItem>
          ))}
        </Segmented>
      </div>

      <div className={set}>
        <span id="qz-release" className={lbl}>
          {t("release")}
        </span>
        <DropdownMenu>
          <FilterTrigger id="qz-release-btn" label="" value={t(`releases.${d.gradeRelease}`)} set={false} className="w-full justify-between disabled:cursor-not-allowed disabled:opacity-60" />
          <DropdownMenuContent align="start" aria-labelledby="qz-release">
            <DropdownMenuRadioGroup value={d.gradeRelease} onValueChange={(v) => edit({ gradeRelease: v as GradeRelease })}>
              {RELEASES.map((r) => (
                <DropdownMenuRadioItem key={r} value={r} disabled={locked}>
                  {t(`releases.${r}`)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {d.gradeRelease === "all_submitted" && <p className={note}>{t("allSubmittedNote")}</p>}
      </div>

      <div className={set}>
        <span id="qz-review" className={lbl}>
          {t("review")}
        </span>
        <DropdownMenu>
          <FilterTrigger label="" value={t(`reviews.${d.reviewMode}`)} set={false} className="w-full justify-between" />
          <DropdownMenuContent align="start" aria-labelledby="qz-review">
            <DropdownMenuRadioGroup value={d.reviewMode} onValueChange={(v) => edit({ reviewMode: v as ReviewMode })}>
              {REVIEWS.map((r) => (
                <DropdownMenuRadioItem key={r} value={r} disabled={locked}>
                  {t(`reviews.${r}`)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <label className={small}>
          <span>{t("reviewOpens")}</span>
          <Input type="datetime-local" value={d.reviewReleaseAt} disabled={locked} onChange={(e) => edit({ reviewReleaseAt: e.target.value })} className={input} />
        </label>
        <p className={guard}>
          <Lock aria-hidden />
          {t("answersGuard")}
        </p>
      </div>

      <div className={set}>
        <p className={cn(guard, "bg-[#F3EBDA] text-ink")}>
          <Info aria-hidden />
          {t("snapshot")}
        </p>
      </div>
    </aside>
  );
}
