"use client";

import { Archive, BookMarked, Ellipsis, FileText, ListTree, Pencil, SquarePlay, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useShellData } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Course } from "@/lib/courses";
import { StatusChip } from "./course-dialogs";

/** courses.html `.cc`: one course card with its numbers and actions. */
export function CourseCard({
  course,
  onEdit,
  onArchive,
  onDelete,
}: {
  course: Course;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("courses.card");
  const shell = useTranslations("shell");
  const format = useFormatter();
  const canDelete = useShellData()?.permissions.canDeleteCourse ?? false;
  const href = `/courses/${course.id}`;
  const { stats } = course;
  const numbers = [
    { icon: BookMarked, n: stats.chapters, label: t("chapters") },
    { icon: SquarePlay, n: stats.videos, label: t("videos") },
    { icon: FileText, n: stats.files, label: t("files") },
    { icon: Users, n: stats.students, label: t("students") },
  ];
  const share = stats.items ? Math.round((stats.published / stats.items) * 100) : 0;

  return (
    <Card className="flex flex-col gap-3 transition-[transform,box-shadow] duration-200 ease-brand hover:-translate-y-0.5 hover:shadow-raised">
      <div className="-mt-1.5 -mb-1 flex items-center justify-between [margin-inline:0_-8px]">
        <StatusChip status={course.status} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="icon" aria-label={t("options", { name: course.title })}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem asChild>
              <Link href={href}>
                <ListTree />
                {t("open")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil />
              {t("edit")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onArchive}>
              <Archive />
              {t(course.status === "archived" ? "republish" : "archive")}
            </DropdownMenuItem>
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="danger" onSelect={onDelete}>
                  <Trash2 />
                  {t("delete")}
                  <span className="ms-auto rounded-full bg-sun-tint px-2 py-0.5 text-[11.5px] font-semibold text-[#7A5200]">
                    {shell("teacherOnly")}
                  </span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <h3 className="text-[19px] leading-[1.35] font-bold">
        <Link
          href={href}
          className="rounded-md no-underline hover:underline hover:decoration-2 hover:underline-offset-5 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-blue"
        >
          <bdi>{course.title}</bdi>
        </Link>
      </h3>
      <p className="line-clamp-2 min-h-[3.1em] text-sm text-ink-2"><bdi>{course.description}</bdi></p>
      <ul className="grid grid-cols-[repeat(4,auto)] justify-between gap-2 border-y border-line py-3">
        {numbers.map(({ icon: Icon, n, label }) => (
          <li key={label} className="grid justify-items-center gap-0.5 text-[12.5px] text-ink-2">
            <Icon aria-hidden className="size-[18px]" />
            <b className="text-base font-semibold text-ink tabular-nums">{format.number(n)}</b>
            {label}
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2.5 text-[13px] text-ink-2">
        {t("published")}
        <span
          role="img"
          aria-label={t("publishedOf", { published: stats.published, items: stats.items })}
          className="h-2 flex-1 overflow-hidden rounded-full bg-line"
        >
          <i className="block h-full rounded-full bg-ink" style={{ width: `${share}%` }} />
        </span>
        <b className="font-semibold text-ink tabular-nums">
          {format.number(stats.published)} / {format.number(stats.items)}
        </b>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2.5">
        <span className="text-[13px] text-ink-2">
          {t("edited", { when: format.dateTime(new Date(course.updatedAt), { day: "numeric", month: "short" }) })}
        </span>
        <Button asChild variant="light" size="sm" className="min-h-[42px] px-4 text-[15px]">
          <Link href={href}>{t("open")}</Link>
        </Button>
      </div>
    </Card>
  );
}
