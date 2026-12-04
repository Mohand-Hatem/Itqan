import { notFound } from "next/navigation";
import { titled } from "@/components/shell/page-title";

// Any dashboard URL no page claims (step 3.7): the 404 inside the shell (../not-found.tsx), after the
// layout has checked the session. Without this catch-all, Next's root 404 would show without the shell.
export const generateMetadata = titled("states.titles.404");

export default function UnknownPage() {
  notFound();
}
