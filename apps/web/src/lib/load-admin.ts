import { headers } from "next/headers";
import { cache } from "react";
import { adminFrom, adminSignInPath } from "./admin-auth";
import { getFromApi } from "./api";
import { hasSessionCookie } from "./sign-in";

/** GET /api/me on admin.<root> with this request's Host and Cookie; one call per request. */
const loadAdminMe = cache(async () => {
  const h = await headers();
  const cookie = h.get("cookie");
  return { me: await getFromApi("/me", { host: h.get("host"), cookie }), cookie };
});

/** The signed-in Super Admin's shell data, or null when they must sign in. */
export const loadAdmin = cache(async () => adminFrom((await loadAdminMe()).me));

/** Where to redirect someone the Admin Console cannot admit. */
export const adminSignInPathNow = async () => {
  const { me, cookie } = await loadAdminMe();
  return adminSignInPath(me, hasSessionCookie(cookie));
};

/**
 * Derives the public root host + optional dev port strictly from PLATFORM_ROOT_DOMAIN (never
 * trusting an unvalidated X-Forwarded-Host header for the domain, step 11.8).
 */
export async function adminPublicHostBase(): Promise<{ rootHost: string; protocol: "http" | "https" }> {
  const h = await headers();
  const configuredRoot = (process.env["PLATFORM_ROOT_DOMAIN"] || "localhost").trim().toLowerCase();
  const isProd = process.env["NODE_ENV"] === "production";
  const rawHost = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0]?.trim() ?? "";
  const portMatch = !isProd ? rawHost.match(/:(\d{1,5})$/) : null;
  const portSuffix = portMatch ? `:${portMatch[1]}` : "";
  const protoHeader = (h.get("x-forwarded-proto") ?? "").split(",")[0]?.trim().toLowerCase();
  const isLocal = configuredRoot === "localhost";

  return {
    rootHost: `${configuredRoot}${portSuffix}`,
    protocol: protoHeader === "https" || (!protoHeader && !isLocal) ? "https" : "http",
  };
}
