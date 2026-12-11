import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { authNodeHandler } from "@itqan/auth";
import type { Application, NextFunction, Request, Response } from "express";
import helmet from "helmet";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Step 11.8: Same-origin CSRF defense for NestJS cookie-authenticated unsafe methods (/api/*).
 * Blocks cross-site AND same-site cross-subdomain attacks (e.g. a teacher site submitting a form
 * against admin.<root>, dashboard.<root>, or another academy's <slug>.<root>).
 */
function hostsMatch(url: URL, rawHost: string | undefined, isProd: boolean): boolean {
  if (!rawHost) return false;
  const host = rawHost.toLowerCase();
  if (isProd) return url.host.toLowerCase() === host;
  return url.hostname.toLowerCase() === host.replace(/:\d+$/, "");
}

function csrfOriginGuard(req: Request, res: Response, next: NextFunction) {
  if (!UNSAFE_METHODS.has(req.method.toUpperCase())) return next();

  // 1. Modern browsers always send Sec-Fetch-Site on fetch/XHR/form submissions.
  const fetchSite = req.headers["sec-fetch-site"];
  if (typeof fetchSite === "string" && fetchSite !== "same-origin" && fetchSite !== "none") {
    res.status(403).json({
      statusCode: 403,
      reason: "CSRF_ORIGIN_MISMATCH",
      message: "Cross-origin requests are not allowed.",
    });
    return;
  }

  // 2. When Origin (or Referer alongside cookies) is present, verify exact host match.
  const host = req.headers.host;
  const isProd = process.env["NODE_ENV"] === "production";
  const origin = req.headers.origin;
  if (typeof origin === "string") {
    if (!host || origin === "null") {
      res.status(403).json({
        statusCode: 403,
        reason: "CSRF_ORIGIN_MISMATCH",
        message: "Cross-origin requests are not allowed.",
      });
      return;
    }
    try {
      const originUrl = new URL(origin);
      const validProto = isProd
        ? originUrl.protocol === "https:"
        : originUrl.protocol === "http:" || originUrl.protocol === "https:";
      if (!validProto || !hostsMatch(originUrl, host, isProd)) {
        res.status(403).json({
          statusCode: 403,
          reason: "CSRF_ORIGIN_MISMATCH",
          message: "Cross-origin requests are not allowed.",
        });
        return;
      }
    } catch {
      res.status(403).json({
        statusCode: 403,
        reason: "CSRF_ORIGIN_MISMATCH",
        message: "Cross-origin requests are not allowed.",
      });
      return;
    }
  } else if (req.headers.cookie && typeof req.headers.referer === "string") {
    try {
      const refUrl = new URL(req.headers.referer);
      if (!hostsMatch(refUrl, host, isProd)) {
        res.status(403).json({
          statusCode: 403,
          reason: "CSRF_ORIGIN_MISMATCH",
          message: "Cross-origin requests are not allowed.",
        });
        return;
      }
    } catch {
      res.status(403).json({
        statusCode: 403,
        reason: "CSRF_ORIGIN_MISMATCH",
        message: "Cross-origin requests are not allowed.",
      });
      return;
    }
  }

  next();
}

/**
 * Options for NestFactory.create (main.ts and the HTTP tests). Nest's own body parsing is off so
 * Better Auth gets the raw request body; configureApp switches JSON and form parsing back on for
 * every other route (10S.18).
 */
export const NEST_APP_OPTIONS = { bodyParser: false } as const;

// Shared by main.ts and the HTTP tests so both run the same app setup.
export function configureApp(app: INestApplication): INestApplication {
  // Trust X-Forwarded-For only from private-network proxies (our Nginx container),
  // so req.ip is the real visitor and a visitor cannot fake it.
  (app.getHttpAdapter().getInstance() as Application).set(
    "trust proxy",
    "loopback, linklocal, uniquelocal",
  );

  // Security headers on every response, errors included (docs/09 §2, step 10.2a). The API
  // only returns JSON and event streams, so its CSP allows nothing and no framing.
  // HSTS is set once, at the HTTPS edge (Nginx), not here on plain HTTP.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      strictTransportSecurity: false,
    }),
  );

  // 10S.18 (ADR-015 §11): Better Auth runs in the API, with its own Node handler, mounted on the
  // HTTP server before Nest's routes so it reads the raw body itself. Same instance and config as
  // before (session hook, student sign-in, rate limits, trusted origins). Nest middleware and
  // guards never see /api/auth/*: Better Auth protects its own routes.
  const server = app.getHttpAdapter().getInstance() as Application;
  server.all("/api/auth/*splat", authNodeHandler);
  server.use(csrfOriginGuard);

  // Every other route parses JSON and forms exactly as Nest's default did.
  const nest = app as NestExpressApplication;
  nest.useBodyParser("json");
  nest.useBodyParser("urlencoded", { extended: true });

  // No CORS: pages and /api share one host (Nginx; Next.js rewrites in the preview), so no
  // other origin may read API responses. Browser uploads go to R2, which has its own CORS.
  app.setGlobalPrefix("api");
  return app;
}
