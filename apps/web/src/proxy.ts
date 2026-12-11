import { NextResponse, type NextRequest } from "next/server";
import { buildPageCsp, cspOptionsFromEnv, generateCspNonce, parseHost } from "@itqan/shared";

// Shared routes and public assets that live at the app root and are served on admin.<root> without
// an /admin prefix. Everything else on admin.<root> rewrites internally to /admin/* so the browser
// sees clean URLs (/, /login, /tenants/:id) while dashboard.<root> keeps its own route tree.
const ADMIN_PASSTHROUGH = ["/admin", "/forgot-password", "/reset-password", "/avatars", "/favicon.ico", "/icon.svg", "/robots.txt", "/firebase-messaging-sw.js"] as const;

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// Step 11.8: decode percent-encoding, collapse duplicate slashes, and lowercase so /%61dmin,
// //admin, or /ADMIN cannot bypass /admin host isolation on dashboard.<root>.
function normalizePathname(raw: string): string | null {
  try {
    return decodeURIComponent(raw).replace(/\/{2,}/g, "/").toLowerCase();
  } catch {
    return null;
  }
}

function notFoundResponse(): NextResponse {
  return new NextResponse("Not found", {
    status: 404,
    headers: {
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "X-Frame-Options": "DENY",
    },
  });
}

function buildRequestWithCsp(request: NextRequest) {
  const nonce = generateCspNonce();
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";
  const csp = buildPageCsp(cspOptionsFromEnv(process.env, { nonce, isHttps }));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js App Router reads Content-Security-Policy from the forwarded request headers
  // and attaches the nonce automatically to all hydration scripts.
  requestHeaders.set("Content-Security-Policy", csp);
  return { requestHeaders, csp };
}

function withSecurityHeaders(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

// Step 3.6 + 11.2 Part (2) + 11.3 + 11.8: apps/web serves both dashboard.<root> (staff) and
// admin.<root> (Super Admin), attaching a per-request nonce CSP. Teacher sites (<slug>.<root>
// and custom domains) are apps/sites (ADR-018). Every other host gets a plain 404 here.
export function proxy(request: NextRequest) {
  const target = parseHost(request.headers.get("host") ?? undefined, rootDomain());
  const { pathname } = request.nextUrl;
  const normalized = normalizePathname(pathname);
  if (normalized === null) {
    return notFoundResponse();
  }

  if (target.kind === "dashboard") {
    if (matchesPrefix(normalized, "/admin")) {
      return notFoundResponse();
    }
    const { requestHeaders, csp } = buildRequestWithCsp(request);
    return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
  }

  if (target.kind === "admin") {
    const { requestHeaders, csp } = buildRequestWithCsp(request);
    if (ADMIN_PASSTHROUGH.some((prefix) => matchesPrefix(normalized, prefix))) {
      return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
    }
    const url = request.nextUrl.clone();
    url.pathname = normalized === "/" ? "/admin" : `/admin${pathname}`;
    return withSecurityHeaders(NextResponse.rewrite(url, { request: { headers: requestHeaders } }), csp);
  }

  return notFoundResponse();
}

// The same rule as getRootDomain in @itqan/database, which this file does not import (Prisma).
function rootDomain(): string {
  const root = process.env["PLATFORM_ROOT_DOMAIN"];
  if (root) return root;
  if (process.env["NODE_ENV"] === "production") throw new Error("PLATFORM_ROOT_DOMAIN must be set in production.");
  return "localhost";
}

export const config = {
  // Build files are the same on every host; skipping them saves the check on every asset.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
