"use client";

import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/states/error-state";

// When the shell itself can't load (for example the API is down while the dashboard layout reads
// GET /me), or any page outside it fails: the same 500 card, centred on cream, without the shell
// (step 3.7, owner's option A).
export default function RootError({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations();
  return (
    <main className="grid min-h-dvh place-items-center px-4 pb-12">
      <title>{`${t("states.titles.500")} · ${t("shell.dashboard")}`}</title>
      <ErrorState kind={500} onRetry={retry} />
    </main>
  );
}
