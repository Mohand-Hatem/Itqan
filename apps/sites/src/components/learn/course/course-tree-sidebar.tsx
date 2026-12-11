"use client";

import Link from "next/link";
import type { StudentTreeNode } from "@itqan/shared";
import {
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileText,
  FolderOpen,
  PlayCircle,
  X,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { isLeafKind } from "@/lib/course-viewer";
import { cn } from "@/lib/utils";

type CourseTreeSidebarProps = {
  courseId: string;
  courseTitle?: string;
  nodes: readonly StudentTreeNode[];
  activeItemId: string | null;
  completedIds: ReadonlySet<string>;
  completedCount: number;
  totalTrackable: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
};

export function CourseTreeSidebar({
  courseId,
  courseTitle,
  nodes,
  activeItemId,
  completedIds,
  completedCount,
  totalTrackable,
  mobileOpen,
  onCloseMobile,
}: CourseTreeSidebarProps) {
  const t = useTranslations("courseViewer");
  const format = useFormatter();

  const percent = totalTrackable > 0 ? Math.round((completedCount / totalTrackable) * 100) : 0;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const treeContent = (
    <div className="flex h-full flex-col">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
              {t("contentsHeading")}
            </p>
            {courseTitle ? (
              <h2 className="mt-0.5 truncate font-display text-[17px] font-semibold text-primary">
                <bdi>{courseTitle}</bdi>
              </h2>
            ) : null}
          </div>
          {mobileOpen ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={onCloseMobile}
              aria-label={t("closeTree")}
              className="lg:hidden"
            >
              <X className="size-5" aria-hidden="true" />
            </Button>
          ) : null}
        </div>

        {totalTrackable > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[13px] text-muted-foreground nums">
              <span>
                {t("progressLabel", {
                  done: format.number(completedCount),
                  total: format.number(totalTrackable),
                })}
              </span>
              <span className="font-semibold text-foreground">{format.number(percent)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-high">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      <nav
        aria-label={t("contentsHeading")}
        className="flex-1 overflow-y-auto p-3"
      >
        <ul className="space-y-1">
          {nodes.map((node) => (
            <TreeNodeRow
              key={node.id}
              courseId={courseId}
              node={node}
              depth={0}
              activeItemId={activeItemId}
              completedIds={completedIds}
              onSelect={onCloseMobile}
            />
          ))}
        </ul>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:col-span-4 xl:col-span-3">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          {treeContent}
        </div>
      </aside>

      {/* Mobile full-screen drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t("contentsHeading")}
        >
          <button
            type="button"
            className="fixed inset-0 bg-foreground/45 backdrop-blur-[1px]"
            aria-label={t("closeTree")}
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full w-full max-w-sm flex-col bg-surface shadow-xl">
            {treeContent}
          </div>
        </div>
      ) : null}
    </>
  );
}

function TreeNodeRow({
  courseId,
  node,
  depth,
  activeItemId,
  completedIds,
  onSelect,
}: {
  courseId: string;
  node: StudentTreeNode;
  depth: number;
  activeItemId: string | null;
  completedIds: ReadonlySet<string>;
  onSelect: () => void;
}) {
  const [expanded, setExpanded] = useState(true);

  if (isLeafKind(node.kind)) {
    const active = node.id === activeItemId;
    const done = completedIds.has(node.id);

    const Icon =
      node.kind === "video"
        ? PlayCircle
        : node.kind === "quiz"
          ? ClipboardCheck
          : FileText;

    return (
      <li>
        <Link
          href={`/learn/courses/${courseId}/${node.id}`}
          onClick={onSelect}
          aria-current={active ? "page" : undefined}
          style={{ paddingInlineStart: `${12 + depth * 14}px` }}
          className={cn(
            "flex min-h-11 items-center gap-2.5 rounded-lg pe-3 py-2 text-[14px] leading-snug transition-colors",
            active
              ? "bg-primary text-on-primary font-semibold shadow-xs"
              : "text-foreground hover:bg-surface-low",
          )}
        >
          <Icon
            className={cn(
              "size-4 shrink-0",
              active ? "text-accent-on-board" : "text-muted-foreground",
            )}
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate">
            <bdi>{node.title}</bdi>
          </span>
          {done ? (
            <CheckCircle2
              className={cn(
                "size-4 shrink-0",
                active ? "text-accent-on-board" : "text-success",
              )}
              aria-hidden="true"
            />
          ) : null}
        </Link>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        style={{ paddingInlineStart: `${10 + depth * 14}px` }}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg pe-3 py-2 text-start font-display text-[14px] font-semibold text-primary transition-colors hover:bg-surface-low"
      >
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-150",
            !expanded && "-rotate-90 rtl:rotate-90",
          )}
          aria-hidden="true"
        />
        <FolderOpen className="size-4 shrink-0 text-primary/80" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">
          <bdi>{node.title}</bdi>
        </span>
      </button>

      {expanded && node.children.length > 0 ? (
        <ul className="mt-0.5 space-y-0.5">
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.id}
              courseId={courseId}
              node={child}
              depth={depth + 1}
              activeItemId={activeItemId}
              completedIds={completedIds}
              onSelect={onSelect}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
