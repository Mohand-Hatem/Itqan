"use client";

import { useTranslations } from "next-intl";
import { useShellData } from "@/components/shell/shell-context";
import { ErrorState } from "@/components/states/error-state";

// A dashboard page that failed (step 3.7): the 500 inside the shell. "Try again" is Next's retry(),
// which fetches the page again. The tab title uses React's <title>: error boundaries can't export metadata.
export default function DashboardError({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations();
  const data = useShellData();
  return (
    <>
      <title>{`${t("states.titles.500")} · ${data?.academy.name ?? t("shell.dashboard")}`}</title>
      <ErrorState kind={500} onRetry={retry} />
    </>
  );
}
