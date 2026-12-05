import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CodeBatchPage } from "@/components/codes/code-batch-page";
import { pageTitle } from "@/components/shell/page-title";
import { getFromApi } from "@/lib/api";
import type { BatchCodesPage } from "@/lib/codes";

// code-batch.html (docs/11-design.md §13, step 6.6b).
export const generateMetadata = pageTitle("/codes/[id]");

export default async function CodesItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  const res = await getFromApi(`/code-batches/${encodeURIComponent(id)}/codes?limit=50`, {
    host: h.get("host"),
    cookie: h.get("cookie"),
  });
  if (res.status === 400 || res.status === 404) notFound();
  if (res.status !== 200) throw new Error(`GET /code-batches/:id/codes answered ${res.status}`);
  return <CodeBatchPage initial={res.body as BatchCodesPage} />;
}
