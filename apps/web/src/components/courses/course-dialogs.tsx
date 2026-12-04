"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError } from "@/components/auth/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusDot } from "@/components/ui/filter";
import { ApiError } from "@/lib/browser-api";
import { type Course, type CourseStatus, useCourseChange } from "@/lib/courses";
import { Check, Trash2 } from "lucide-react";

/** courses.html STATUS: chip and dot colours of each course status. */
export const STATUS: Record<CourseStatus, { variant: "ok" | "warn" | "off"; dot: string }> = {
  published: { variant: "ok", dot: "bg-mint" },
  draft: { variant: "warn", dot: "bg-sun" },
  archived: { variant: "off", dot: "bg-[#EFE8DA]" },
};

export function StatusChip({ status }: { status: CourseStatus }) {
  const t = useTranslations("courses.status");
  return <Badge variant={STATUS[status].variant}>{t(status)}</Badge>;
}

export { StatusDot };

/** A toast for a finished change, or "didn't go through" (401/403 are handled by the query client). */
export function useCourseToast() {
  const t = useTranslations("courses.toast");
  return {
    done: (key: "created" | "saved" | "deleted" | CourseStatus) => toast(t(key), { icon: <Check /> }),
    failed: (e: unknown) => {
      if (!(e instanceof ApiError && (e.status === 401 || e.status === 403))) toast(t("failed"));
    },
  };
}

// The screen asks for 3 letters (the API accepts 1); the API's own limits stay the upper bounds.
const formSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(5000),
});

/** courses.html `#new-course`: new course, or (with `course`) edit its name and description. */
export function CourseFormDialog({
  open,
  onOpenChange,
  course,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course?: Course;
}) {
  const t = useTranslations("courses.form");
  const change = useCourseChange();
  const note = useCourseToast();
  const { register, handleSubmit, formState, reset } = useForm({
    resolver: zodResolver(formSchema),
    values: { title: course?.title ?? "", description: course?.description ?? "" },
  });
  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const submit = handleSubmit(({ title, description }) =>
    change.mutate(
      course
        ? { kind: "edit", id: course.id, title, description: description || null }
        : { kind: "create", title, description: description || undefined },
      {
        onSuccess: () => {
          note.done(course ? "saved" : "created");
          close(false);
        },
        onError: note.failed,
      },
    ),
  );

  const titleError = Boolean(formState.errors.title);
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent aria-describedby={course ? undefined : "c-hint"}>
        <form noValidate onSubmit={submit} className="grid gap-4">
          <DialogTitle>{t(course ? "editTitle" : "newTitle")}</DialogTitle>
          <div className="grid gap-2">
            <Label htmlFor="c-title">{t("name")}</Label>
            <Input
              id="c-title"
              placeholder={t("namePlaceholder")}
              aria-invalid={titleError || undefined}
              aria-describedby="err-title"
              maxLength={200}
              {...register("title")}
            />
            <FieldError id="err-title">{titleError && t("nameError")}</FieldError>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="c-desc">
              {t("desc")}
              <span className="text-[13.5px] font-normal text-ink-3">{t("optional")}</span>
            </Label>
            <textarea
              id="c-desc"
              placeholder={t("descPlaceholder")}
              maxLength={5000}
              className="min-h-24 w-full resize-y rounded-ctl border-2 border-line bg-paper px-4.5 py-3 text-base leading-[1.6] text-ink caret-coral transition-[border-color,box-shadow,background-color] duration-180 outline-none placeholder:text-ink-3 hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)]"
              {...register("description")}
            />
          </div>
          {!course && (
            <DialogDescription id="c-hint" className="text-[13.5px] text-ink-3">
              {t("draftHint")}
            </DialogDescription>
          )}
          <DialogActions>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {t("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" busy={change.isPending}>
              {t(course ? "save" : "create")}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Design §5: a destructive action asks first. Teacher only (the API refuses an assistant). */
export function DeleteCourseDialog({
  course,
  onOpenChange,
  onDeleted,
}: {
  course: Course | null;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const t = useTranslations("courses.remove");
  const change = useCourseChange();
  const note = useCourseToast();
  return (
    <AlertDialog open={course !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>{t("title")}</AlertDialogTitle>
        <AlertDialogDescription>{course && t.rich("body", { name: course.title, b: (c) => <b className="text-ink">{c}</b> })}</AlertDialogDescription>
        <AlertDialogActions>
          <AlertDialogCancel asChild>
            <Button variant="ghost">{t("cancel")}</Button>
          </AlertDialogCancel>
          <Button
            variant="danger"
            busy={change.isPending}
            onClick={() =>
              course &&
              change.mutate(
                { kind: "delete", id: course.id },
                {
                  onSuccess: () => {
                    note.done("deleted");
                    onOpenChange(false);
                    onDeleted?.();
                  },
                  onError: note.failed,
                },
              )
            }
          >
            <Trash2 aria-hidden />
            {t("confirm")}
          </Button>
        </AlertDialogActions>
      </AlertDialogContent>
    </AlertDialog>
  );
}
