"use client";

import { SiteErrorState } from "@/components/states/site-error-state";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <SiteErrorState kind={500} onRetry={reset} />;
}
