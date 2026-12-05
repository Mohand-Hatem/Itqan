import type { ContentTreeNode } from "@itqan/shared";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ItemReviewPage } from "@/components/courses/item-review-page";
import { pageTitle } from "@/components/shell/page-title";
import { getFromApi } from "@/lib/api";
import type { Course } from "@/lib/courses";

// file-review.html & video-review.html (docs/11-design.md §13).
export const generateMetadata = pageTitle("/courses");

function findItem(tree: readonly ContentTreeNode[], id: string): ContentTreeNode | null {
  for (const node of tree) {
    if (node.id === id) return node;
    const hit = findItem(node.children, id);
    if (hit) return hit;
  }
  return null;
}

export default async function CourseItemReviewPage({
  params,
}: {
  params: Promise<{ id: string; itemId: string }>;
}) {
  const { id, itemId } = await params;
  const h = await headers();
  const opts = { host: h.get("host"), cookie: h.get("cookie") };
  const [courseRes, treeRes] = await Promise.all([
    getFromApi(`/courses/${encodeURIComponent(id)}`, opts),
    getFromApi(`/courses/${encodeURIComponent(id)}/tree`, opts),
  ]);

  if (courseRes.status === 400 || courseRes.status === 404 || treeRes.status === 400 || treeRes.status === 404) {
    notFound();
  }
  if (courseRes.status !== 200) throw new Error(`GET /courses/:id answered ${courseRes.status}`);
  if (treeRes.status !== 200) throw new Error(`GET /courses/:id/tree answered ${treeRes.status}`);

  const tree = treeRes.body as ContentTreeNode[];
  const hit = findItem(tree, itemId);
  if (!hit || (hit.kind !== "file" && hit.kind !== "video") || !hit.asset) {
    notFound();
  }

  return (
    <ItemReviewPage
      initialCourse={courseRes.body as Course}
      initialTree={tree}
      itemId={itemId}
    />
  );
}
