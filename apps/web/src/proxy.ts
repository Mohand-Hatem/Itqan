import { NextResponse, type NextRequest } from "next/server";
import { parseHost } from "@itqan/shared";

// Step 3.6: apps/web is the staff dashboard (dashboard.<root>). The Admin Dashboard joins it in
// 11.2 part (2); teacher sites, on <slug>.<root> and their own domains, are apps/sites (ADR-018).
// Every other host gets a plain 404 here. Only the Host header is read: no database, no API call.
export function proxy(request: NextRequest) {
  const target = parseHost(request.headers.get("host") ?? undefined, rootDomain());
  return target.kind === "dashboard" ? NextResponse.next() : new NextResponse("Not found", { status: 404 });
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
