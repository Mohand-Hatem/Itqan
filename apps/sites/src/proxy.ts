import { NextResponse, type NextRequest } from "next/server";
import { buildPageCsp, cspOptionsFromEnv, generateCspNonce, parseHost } from "@itqan/shared";

// Basic hostname check for custom teacher domains (e.g. al-awal.com, learn.teacher.edu.eg).
// Rejects bare single labels, IP literals, spaces, or unexpected characters before hitting the API.
const CUSTOM_DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

// Step 11.2.3a + 11.3 (ADR-018): apps/sites serves every teacher site (<slug>.<root> and
// registered custom domains) with a per-request nonce Content-Security-Policy. Dashboard, Admin
// Dashboard, bare root and malformed hosts get a plain 404. Only the Host header is read here.
export function proxy(request: NextRequest) {
  if (!isTeacherSiteHost(request.headers.get("host"), rootDomain())) {
    return new NextResponse("Not found", {
      status: 404,
      headers: {
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        "X-Frame-Options": "DENY",
      },
    });
  }

  const nonce = generateCspNonce();
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";
  const csp = buildPageCsp(cspOptionsFromEnv(process.env, { nonce, isHttps }));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

export function isTeacherSiteHost(host: string | null | undefined, root: string): boolean {
  if (!host) return false;
  const target = parseHost(host, root);
  if (target.kind === "tenant") return true;
  if (target.kind === "dashboard" || target.kind === "admin") return false;

  const name = host.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const normalizedRoot = root.toLowerCase();
  if (!name || name === normalizedRoot || name.endsWith(`.${normalizedRoot}`)) return false;

  return CUSTOM_DOMAIN_RE.test(name);
}

function rootDomain(): string {
  const root = process.env["PLATFORM_ROOT_DOMAIN"];
  if (root) return root;
  if (process.env["NODE_ENV"] === "production") throw new Error("PLATFORM_ROOT_DOMAIN must be set in production.");
  return "localhost";
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
