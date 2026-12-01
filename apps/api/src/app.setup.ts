import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { authNodeHandler } from "@itqan/auth";
import type { Application } from "express";
import helmet from "helmet";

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

  // Every other route parses JSON and forms exactly as Nest's default did.
  const nest = app as NestExpressApplication;
  nest.useBodyParser("json");
  nest.useBodyParser("urlencoded", { extended: true });

  // No CORS: pages and /api share one host (Nginx; Next.js rewrites in the preview), so no
  // other origin may read API responses. Browser uploads go to R2, which has its own CORS.
  app.setGlobalPrefix("api");
  return app;
}
