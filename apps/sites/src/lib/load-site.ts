// Server-only: one cached GET /api/public/settings call per request (layout + generateMetadata + page).
import { cache } from "react";
import { headers } from "next/headers";
import type { PublicSettingsResponse } from "@itqan/shared";
import { getFromApi } from "./api";

export type LoadedSite =
  | { status: "ok"; site: PublicSettingsResponse }
  | { status: "not_found" };

export const loadSite = cache(async (): Promise<LoadedSite> => {
  const hdrs = await headers();
  const host = hdrs.get("host");
  if (!host) return { status: "not_found" };

  const res = await getFromApi("/public/settings", { host });
  if (res.status === 404) return { status: "not_found" };
  if (res.status !== 200 || !res.body || typeof res.body !== "object") {
    throw new Error(`Failed to load site settings: HTTP ${res.status}`);
  }
  return { status: "ok", site: res.body as PublicSettingsResponse };
});

export function siteTitle(pageTitle: string | null | undefined, academyName: string): string {
  return pageTitle ? `${pageTitle} · ${academyName}` : academyName;
}
