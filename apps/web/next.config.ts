import { resolve } from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// `next dev` only: the one .env is at the repository root, the same file the API reads.
// `next build` (NODE_ENV=production) never reads it; production gets its variables from the container.
if (process.env["NODE_ENV"] !== "production") {
  try {
    process.loadEnvFile(resolve(process.cwd(), "../../.env"));
  } catch {
    // No root .env: the environment already has the variables.
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No "X-Powered-By: Next.js" (step 10.2a, docs/09 §2).
  poweredByHeader: false,
  output: "standalone",
  // `next dev` behind the dev gateway only: Nginx forwards Host without the port (`$host`), so the
  // browser's Origin (dashboard.localhost:8080) fails the Server Actions CSRF check. On 443 they match.
  ...(process.env["NODE_ENV"] !== "production" && {
    experimental: { serverActions: { allowedOrigins: [`*.localhost:${process.env["GATEWAY_PORT"] ?? 8080}`] } },
  }),
};

// next-intl reads its request config from src/i18n/request.ts (step 3.3).
export default createNextIntlPlugin()(nextConfig);
