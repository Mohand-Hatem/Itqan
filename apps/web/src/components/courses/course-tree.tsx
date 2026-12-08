"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, EyeOff, GripVertical } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import {
  findNode,
  type FlatRow,
  flatten,
  hiddenAbove,
  isContainer,
  projectDrop,
  type TreeNode,
  useContentChange,
} from "@/lib/content";
import { localeOf } from "@/i18n/locales";
import { placeUploads, type Upload } from "@/lib/uploads";
import { cn } from "@/lib/utils";
import { FileChip, KindIcon, useContentToast, useMetaLine, useSize } from "./tree-parts";
import { UploadBar, UploadChip } from "./uploads";

/** One level of indent on the screen (courses.html `.row`: `--d * 28px`). */
const INDENT = 28;

const ROW =
  "group relative flex min-h-[52px] items-center gap-1.5 rounded-xl py-1 ps-[calc(var(--d)*28px)] pe-1.5 transition-colors duration-150 hover:bg-[#FFF8E8] max-[760px]:ps-[calc(var(--d)*14px)]";
const PICKED = "bg-sun-tint hover:bg-sun-tint";
const NAME =
  "grid min-w-0 flex-1 cursor-pointer gap-px rounded-lg px-1.5 py-1 text-start outline-none focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-blue";
const CHIPS =
  "flex flex-none items-center gap-1.5 [&_[data-slot=badge]]:min-h-6 [&_[data-slot=badge]]:text-xs max-[760px]:[&_[data-slot=badge]:not([data-keep])]:hidden";

/** The vertical guide lines of the levels above a row. */
const Guides = ({ depth }: { depth: number }) =>
  Array.from({ length: depth - 1 }, (_, c) => (
    <span
      key={c}
      aria-hidden
      style={{ "--c": c } as React.CSSProperties}
      className="pointer-events-none absolute inset-y-0 start-[calc(var(--c)*28px+50px)] w-0.5 bg-line max-[760px]:start-[calc(var(--c)*14px+28px)]"
    />
  ));

type DragState = { id: string; over: string; dx: number };

/**
 * courses.html `#tree`: the rows of the course, in one sortable list (dnd-kit's sortable tree pattern).
 * Drag up and down to reorder; drag sideways to go in or out a level. From the keyboard, the arrows on a
 * focused grip move the item one place among its siblings, and "Move to…" in the side panel changes its parent.
 */
export function CourseTree({
  courseId,
  tree,
  uploads,
  closed,
  onToggle,
  selected,
  onSelect,
}: {
  courseId: string;
  tree: TreeNode[];
  /** Files on their way up: a row each, last inside their place, not draggable. */
  uploads: readonly Upload[];
  closed: ReadonlySet<string>;
  onToggle: (id: string, open: boolean) => void;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("content");
  const rtl = localeOf(useLocale()) === "ar";
  const change = useContentChange(courseId);
  const note = useContentToast();
  const [drag, setDrag] = useState<DragState | null>(null);
  const rows = useMemo(() => flatten(tree, closed, drag?.id), [tree, closed, drag?.id]);
  // In Arabic the indent grows to the left, so a drag to the left goes in.
  const levels = drag ? Math.round((rtl ? -drag.dx : drag.dx) / INDENT) : 0;
  const projected = drag ? projectDrop(rows, drag.id, drag.over, levels) : null;
  // Pointer only: dnd-kit's keyboard sensor loses its place when it scrolls the page, so the grip handles arrows itself.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const nameOf = (id: unknown) => findNode(tree, String(id))?.node.title ?? "";

  const move = (e: DragMoveEvent) =>
    setDrag({ id: String(e.active.id), over: String(e.over?.id ?? e.active.id), dx: e.delta.x });
  const end = ({ active }: DragEndEvent) => {
    const id = String(active.id);
    setDrag(null);
    if (!projected) return;
    if (projected.parentId) onToggle(projected.parentId, true);
    change.mutate(
      { kind: "move", id, parentId: projected.parentId, position: projected.position },
      { onSuccess: () => note.done("moved", nameOf(id)), onError: note.failed },
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }) => setDrag({ id: String(active.id), over: String(active.id), dx: 0 })}
      onDragMove={move}
      onDragOver={move}
      onDragEnd={end}
      onDragCancel={() => setDrag(null)}
      accessibility={{
        screenReaderInstructions: { draggable: t("dnd.instructions") },
        announcements: {
          onDragStart: ({ active }) => t("dnd.start", { name: nameOf(active.id) }),
          onDragOver: ({ active, over }) => (over ? t("dnd.over", { name: nameOf(active.id), over: nameOf(over.id) }) : undefined),
          onDragEnd: ({ active }) => t("dnd.end", { name: nameOf(active.id) }),
          onDragCancel: ({ active }) => t("dnd.cancel", { name: nameOf(active.id) }),
        },
      }}
    >
      <SortableContext items={rows.map((r) => r.node.id)} strategy={verticalListSortingStrategy}>
        <ul className="grid grid-cols-1">
          {placeUploads(rows, uploads).map((row) =>
            "upload" in row ? (
              <UploadRow
                key={row.upload.id}
                upload={row.upload}
                depth={row.depth}
                selected={row.upload.id === selected}
                onSelect={onSelect}
              />
            ) : (
            <Row
              key={row.node.id}
              courseId={courseId}
              tree={tree}
              row={row}
              depth={row.node.id === drag?.id && projected ? projected.depth : row.depth}
              open={!closed.has(row.node.id)}
              onToggle={onToggle}
              selected={row.node.id === selected}
              onSelect={onSelect}
            />
            ),
          )}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({
  courseId,
  tree,
  row,
  depth,
  open,
  onToggle,
  selected,
  onSelect,
}: {
  courseId: string;
  tree: TreeNode[];
  row: FlatRow;
  depth: number;
  open: boolean;
  onToggle: (id: string, open: boolean) => void;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("content.tree");
  const meta = useMetaLine();
  const change = useContentChange(courseId);
  const note = useContentToast();
  const { node } = row;
  const hit = findNode(tree, node.id);
  const parents = hit?.parents ?? [];
  const siblings = parents.at(-1)?.children.length ?? tree.length;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: node.id });
  const published = !!node.publishedAt;
  const notReady = !!node.asset && node.asset.status !== "ready";
  const container = isContainer(node);
  const publish = (on: boolean) =>
    change.mutate(
      { kind: "publish", id: node.id, published: on },
      { onSuccess: () => note.done(on ? "published" : "hidden", node.title), onError: note.failed },
    );
  /** ↑ / ↓ on the grip: one place among the siblings; the grip keeps focus as the row moves. */
  const step = (e: React.KeyboardEvent) => {
    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    const position = node.sortOrder + by;
    if (position < 0 || position >= siblings) return;
    change.mutate(
      { kind: "move", id: node.id, parentId: node.parentId, position },
      { onSuccess: () => note.done("moved", node.title), onError: note.failed },
    );
  };

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("relative", isDragging && "z-10")}
    >
      <div
        style={{ "--d": depth - 1 } as React.CSSProperties}
        className={cn(ROW, selected && PICKED, isDragging && "bg-paper shadow-raised")}
      >
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          onKeyDown={step}
          aria-label={t("drag", { name: node.title })}
          className={cn(
            "grid h-[30px] w-[22px] flex-none cursor-grab touch-none place-items-center rounded-md text-ink-3 opacity-0 outline-none transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-3 focus-visible:outline-blue max-[760px]:hidden",
            (selected || isDragging) && "opacity-100",
            isDragging && "cursor-grabbing",
          )}
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
        {container ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={t(open ? "closeRow" : "openRow", { name: node.title })}
            onClick={() => onToggle(node.id, !open)}
            className="grid size-[30px] flex-none cursor-pointer place-items-center rounded-lg text-ink-2 outline-none hover:bg-[rgba(26,23,18,.06)] hover:text-ink focus-visible:outline-3 focus-visible:outline-blue"
          >
            <ChevronRight
              aria-hidden
              className={cn("size-[17px] transition-[rotate] duration-200 ease-brand rtl:-scale-x-100", open && "rotate-90 rtl:-rotate-90")}
            />
          </button>
        ) : (
          <span className="w-[30px] flex-none" />
        )}
        <KindIcon node={node} className={cn(!published && "opacity-55")} />
        <button
          type="button"
          aria-current={selected || undefined}
          onClick={() => onSelect(node.id)}
          className={NAME}
        >
          <b
            dir="auto"
            className={cn(
              "truncate text-[14.5px] font-semibold [[dir='rtl']_&]:text-right [[dir='ltr']_&]:text-left",
              depth === 1 && "font-display text-[16.5px] font-bold",
              !published && "font-medium text-ink-2",
            )}
          >
            {node.title}
          </b>
          <small className="truncate text-[12.5px] text-ink-2">{meta(node)}</small>
        </button>
        <span className={CHIPS}>
          <FileChip node={node} />
          {hiddenAbove(node, parents) && (
            <span className="inline-flex text-ink-3" title={t("hidden")}>
              <EyeOff aria-hidden className="size-[17px]" />
              <span className="sr-only">{t("hidden")}</span>
            </span>
          )}
        </span>
        <Switch
          checked={published}
          disabled={notReady}
          onCheckedChange={publish}
          aria-label={t("published", { name: node.title })}
          className="min-h-9"
        />
      </div>
      <Guides depth={depth} />
    </li>
  );
}

/** courses.html: a file on its way up, with its bar and "Uploading 64%"; it can be published once it is an item. */
function UploadRow({ upload, depth, selected, onSelect }: { upload: Upload; depth: number; selected: boolean; onSelect: (id: string) => void }) {
  const t = useTranslations("content.tree");
  const size = useSize();
  return (
    <li className="relative">
      <div style={{ "--d": depth - 1 } as React.CSSProperties} className={cn(ROW, selected && PICKED)}>
        <span className="w-[22px] flex-none max-[760px]:hidden" />
        <span className="w-[30px] flex-none" />
        <KindIcon node={{ kind: upload.kind, asset: { name: upload.file.name } }} className="opacity-55" />
        <button type="button" aria-current={selected || undefined} onClick={() => onSelect(upload.id)} className={NAME}>
          <b dir="auto" className="truncate text-[14.5px] font-medium text-ink-2 [[dir='rtl']_&]:text-right [[dir='ltr']_&]:text-left">
            {upload.title}
          </b>
          <small className="truncate text-[12.5px] text-ink-2">
            {upload.kind === "video" ? t("video") : upload.file.name.split(".").pop()!.toUpperCase()} · {size(upload.file.size)}
          </small>
          {!upload.failed && <UploadBar value={upload.progress} />}
        </button>
        <span className={CHIPS}>
          <UploadChip upload={upload} />
        </span>
        <Switch checked={false} disabled aria-label={t("published", { name: upload.title })} className="min-h-9" />
      </div>
      <Guides depth={depth} />
    </li>
  );
}
