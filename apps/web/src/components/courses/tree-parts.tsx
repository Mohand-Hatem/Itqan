"use client";

import {
  BookMarked,
  Check,
  FileQuestionMark,
  FileText,
  Folder,
  Image,
  type LucideIcon,
  NotebookText,
  Presentation,
  RotateCcw,
  SquarePlay,
} from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogActions, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApiError } from "@/lib/browser-api";
import {
  type DeletedItem,
  type Kind,
  questionCount,
  type TreeNode,
  useContentChange,
  useCourseQuizzes,
  useDeleted,
} from "@/lib/content";
import { accept } from "@/lib/uploads";
import { cn } from "@/lib/utils";

// courses.html view 2 (step 7.5): the pieces the tree, the side panel and Deleted items share.

const KIND: Record<Kind, { icon: LucideIcon; tint: string }> = {
  chapter: { icon: BookMarked, tint: "bg-ink text-sun" },
  folder: { icon: Folder, tint: "bg-sun-tint text-[#7A5200]" },
  lecture: { icon: NotebookText, tint: "bg-[#F3EBDA] text-ink" },
  video: { icon: SquarePlay, tint: "bg-blue-tint text-[#1F47B0]" },
  file: { icon: FileText, tint: "bg-mint-tint text-[#22694F]" },
  quiz: { icon: FileQuestionMark, tint: "bg-coral-tint text-[#A5341B]" },
};

/** "PDF", "PPTX", "JPG": the file's extension, as the screen writes the type. */
const fileType = (name: string) => (name.includes(".") ? name.split(".").pop()!.toUpperCase() : "");

/** courses.html kindIcon: slides and images get their own icon. */
export function KindIcon({ node, className }: { node: Pick<TreeNode, "kind"> & { asset?: { name: string } | null }; className?: string }) {
  const type = node.asset ? fileType(node.asset.name) : "";
  const Icon =
    node.kind === "file" && type === "PPTX" ? Presentation : node.kind === "file" && /^(JPG|JPEG|PNG|WEBP)$/.test(type) ? Image : KIND[node.kind].icon;
  return (
    <span className={cn("grid size-[34px] flex-none place-items-center rounded-[10px]", KIND[node.kind].tint, className)}>
      <Icon aria-hidden className="size-[18px]" />
    </span>
  );
}

const KB = 1024;

/** "1.4 GB", "١٠٠ م.ب": counted in 1024s, as the upload limits are and as Windows shows sizes. */
export function useSize() {
  const format = useFormatter();
  return (bytes: number) => {
    const [n, unit] = bytes >= KB ** 3 ? [bytes / KB ** 3, "gigabyte"] : bytes >= KB ** 2 ? [bytes / KB ** 2, "megabyte"] : [bytes / KB, "kilobyte"];
    return format.number(n, { style: "unit", unit, maximumFractionDigits: 1 });
  };
}

/** The short line under a row's title: what is inside, or the file's type and size, or the quiz. */
export function useMetaLine() {
  const t = useTranslations("content.tree");
  const size = useSize();
  return (n: TreeNode) => {
    if (n.kind === "quiz") return n.quiz ? n.quiz.title : t("quizGone");
    if (n.kind === "file" || n.kind === "video") {
      if (!n.asset) return "";
      const head = n.kind === "video" ? t("video") : fileType(n.asset.name);
      return `${head} · ${size(n.asset.size)}`;
    }
    return t("items", { count: n.children.length });
  };
}

/** Upload state first; else a file's download policy. */
export function FileChip({ node }: { node: TreeNode }) {
  const t = useTranslations("content.tree");
  if (!node.asset) return null;
  if (node.asset.status === "pending") return <Badge variant="info" data-keep="">{t("uploading")}</Badge>;
  if (node.asset.status === "failed") return <Badge variant="bad" data-keep="">{t("failed")}</Badge>;
  if (node.kind !== "file") return null;
  return node.asset.downloadPolicy === "downloadable" ? (
    <Badge variant="ok">{t("downloadable")}</Badge>
  ) : (
    <Badge variant="off">{t("viewOnly")}</Badge>
  );
}

const REASONS = ["TREE_TOO_DEEP", "TREE_CYCLE", "PARENT_DELETED", "INVALID_PARENT"] as const;

/** Toasts for tree changes; a refusal names its reason (401/403 are handled by the query client). */
export function useContentToast() {
  const t = useTranslations("content.toast");
  return {
    done: (key: "published" | "hidden" | "deleted" | "restored" | "moved", name: string) =>
      toast(t(key, { name }), { icon: <Check /> }),
    failed: (e: unknown) => {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return;
      const reason = e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined;
      toast(REASONS.find((r) => r === reason) ? t(`reason.${reason}`) : t("failed"));
    },
  };
}

const ADDABLE: Kind[] = ["chapter", "lecture", "folder"];

/**
 * courses.html `#add`: chapter, lecture, folder, then video, file and "Quiz link".
 * `where` names the place the new item goes; video and file open the file picker and hand the files to `onFiles`.
 */
export function AddMenu({
  courseId,
  where,
  parentOf,
  onAdded,
  onFiles,
  children,
}: {
  courseId: string;
  where: string;
  /** The parent the new item gets, by kind. */
  parentOf: (kind: Kind) => string | null;
  onAdded: (item: { id: string; parentId: string | null }) => void;
  onFiles: (files: File[], parentId: string | null) => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("content");
  const change = useContentChange(courseId);
  const note = useContentToast();
  const [quizFor, setQuizFor] = useState<string | null | undefined>(undefined);
  const picker = useRef<HTMLInputElement>(null);
  const pick = (kind: "video" | "file") => {
    picker.current!.accept = accept(kind);
    picker.current!.dataset.parent = parentOf(kind) ?? "";
    picker.current!.click();
  };
  const add = (kind: Kind, extra: { title?: string; quizId?: string } = {}) =>
    change.mutate(
      { kind: "add", courseId, parentId: parentOf(kind), itemKind: kind, title: extra.title ?? t(`newTitle.${kind}`), quizId: extra.quizId },
      { onSuccess: (item) => onAdded(item), onError: note.failed },
    );
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
        <DropdownMenuContent aria-label={t("add.menu")} className="min-w-[250px]">
          <DropdownMenuLabel>{where}</DropdownMenuLabel>
          {ADDABLE.map((k) => (
            <DropdownMenuItem key={k} disabled={change.isPending} onSelect={() => add(k)}>
              <KindGlyph kind={k} />
              {t(`kind.${k}`)}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {(["video", "file"] as const).map((k) => (
            <DropdownMenuItem key={k} onSelect={() => pick(k)}>
              <KindGlyph kind={k} />
              {t(`add.${k}`)}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem disabled={change.isPending} onSelect={() => setQuizFor(parentOf("quiz"))}>
            <KindGlyph kind="quiz" />
            {t("kind.quiz")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])], e.target.dataset.parent || null);
          e.target.value = "";
        }}
      />
      <QuizPicker
        courseId={courseId}
        open={quizFor !== undefined}
        onOpenChange={(o) => !o && setQuizFor(undefined)}
        busy={change.isPending}
        onPick={(q) =>
          change.mutate(
            { kind: "add", courseId, parentId: quizFor ?? null, itemKind: "quiz", title: q.title, quizId: q.id },
            { onSuccess: (item) => (setQuizFor(undefined), onAdded(item)), onError: note.failed },
          )
        }
      />
    </>
  );
}

function KindGlyph({ kind }: { kind: Kind }) {
  const Icon = KIND[kind].icon;
  return <Icon aria-hidden />;
}

/** "Quiz link": a short list of this course's quizzes (GET /quizzes?courseId=). */
function QuizPicker({
  courseId,
  open,
  onOpenChange,
  busy,
  onPick,
}: {
  courseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  onPick: (quiz: { id: string; title: string }) => void;
}) {
  const t = useTranslations("content.quiz");
  const quizzes = useCourseQuizzes(courseId, open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("body")}</DialogDescription>
        {quizzes.isPending ? (
          <p className="text-sm text-ink-2">{t("loading")}</p>
        ) : quizzes.isError ? (
          <p className="text-sm text-[#B8341A]">{t("loadError")}</p>
        ) : quizzes.data.length === 0 ? (
          <p className="text-sm text-ink-2">{t("none")}</p>
        ) : (
          <ul className="grid gap-1.5">
            {quizzes.data.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPick(q)}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-start outline-none hover:bg-[#FFF8E8] focus-visible:outline-3 focus-visible:outline-blue disabled:cursor-progress"
                >
                  <KindIcon node={{ kind: "quiz" }} />
                  <span className="grid min-w-0">
                    <b className="truncate text-[14.5px] font-semibold"><bdi>{q.title}</bdi></b>
                    <small className="text-[12.5px] text-ink-2">
                      {t("meta", { count: questionCount(q), min: q.durationMin })}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <DialogActions>
          <DialogClose asChild>
            <Button variant="light" size="sm">{t("cancel")}</Button>
          </DialogClose>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** courses.html `#deleted`: what was deleted as a group, newest last as the API lists them, with Restore. */
export function DeletedPanel({ courseId, onRestored }: { courseId: string; onRestored: (id: string) => void }) {
  const t = useTranslations("content.deleted");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const deleted = useDeleted(courseId);
  const change = useContentChange(courseId);
  const note = useContentToast();
  const restore = (d: DeletedItem) =>
    change.mutate({ kind: "restore", id: d.id }, { onSuccess: () => (note.done("restored", d.title), onRestored(d.id)), onError: note.failed });
  const items = deleted.data ?? [];
  return (
    <Card id="deleted" aria-labelledby="t-del" className="mt-[18px]">
      <CardHeader>
        <CardTitle id="t-del">{t("title")}</CardTitle>
        <CardDescription>{t("sub")}</CardDescription>
      </CardHeader>
      {items.length === 0 ? (
        <p className="py-2 text-sm text-ink-2">{deleted.isPending ? t("loading") : t("none")}</p>
      ) : (
        <ul>
          {items.map((d) => (
            <li key={d.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
              <KindIcon node={d} />
              <div className="grid min-w-0 flex-1">
                <b className="truncate text-[14.5px] font-semibold"><bdi>{d.title}</bdi></b>
                <small className="text-[12.5px] text-ink-2">{t("when", { when: format.relativeTime(new Date(d.deletedAt!), now) })}</small>
              </div>
              <Button variant="light" size="sm" className="min-h-10" busy={change.isPending && change.variables?.kind === "restore" && change.variables.id === d.id} onClick={() => restore(d)}>
                <RotateCcw aria-hidden />
                {t("restore")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

