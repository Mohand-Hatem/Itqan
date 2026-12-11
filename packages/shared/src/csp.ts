/**
 * Nonce-based Content-Security-Policy builder for Next.js page responses (step 11.3, docs/09 §2).
 *
 * Shared between apps/web (dashboard + admin) and apps/sites (teacher sites + student portal).
 * Pure function so it runs identically in Next.js proxy, unit tests, and header checks.
 */

export const FIREBASE_CONNECT_ORIGINS = [
  "https://fcm.googleapis.com",
  "https://fcmregistrations.googleapis.com",
  "https://firebaseinstallations.googleapis.com",
] as const;

export type BuildCspOptions = {
  /** Per-request base64 cryptographic nonce (128-bit). */
  nonce: string;
  /** True outside production: allows 'unsafe-eval' and dev HMR websockets for Next.js dev mode. */
  isDev?: boolean;
  /** True when served over HTTPS (adds `upgrade-insecure-requests`). */
  isHttps?: boolean;
  /** Cloudflare R2 account ID (narrows presigned storage origin to `<id>.r2.cloudflarestorage.com`). */
  r2AccountId?: string;
  /** Configured public R2 origin/URL (e.g. `https://pub-xxx.r2.dev` or custom media domain). */
  r2PublicUrl?: string;
  /** Optional Sentry DSN (step 12.5); its origin is added to `connect-src` when present. */
  sentryDsn?: string;
};

function safeOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.origin;
  } catch {
    return null;
  }
}

function unique(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v && v.trim())))];
}

/** Generate a 128-bit cryptographic base64 nonce using Web Crypto (works in Node & Edge). */
export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** Build the `Content-Security-Policy` header string for Next.js HTML pages. */
export function buildPageCsp(opts: BuildCspOptions): string {
  const isDev = Boolean(opts.isDev);
  const accountId = opts.r2AccountId?.trim();
  const r2PrivateOrigins =
    accountId && /^[a-z0-9_-]+$/i.test(accountId)
      ? [
          `https://${accountId}.r2.cloudflarestorage.com`,
          `https://*.${accountId}.r2.cloudflarestorage.com`,
        ]
      : ["https://*.r2.cloudflarestorage.com"];
  const r2PublicOrigin = safeOrigin(opts.r2PublicUrl) ?? "https://*.r2.dev";
  const r2Origins = unique([...r2PrivateOrigins, r2PublicOrigin]);
  const sentryOrigin = safeOrigin(opts.sentryDsn);

  const scriptSrc = unique([
    "'self'",
    `'nonce-${opts.nonce}'`,
    "'strict-dynamic'",
    isDev ? "'unsafe-eval'" : null,
  ]);

  // Inline style attributes are used by Radix UI positioning, per-tenant CSS variables on <html>,
  // progress bars, and moving video watermarks; script-src stays strictly nonce-locked.
  const styleSrc = ["'self'", "'unsafe-inline'"];
  const imgSrc = unique(["'self'", "data:", "blob:", ...r2Origins]);
  const mediaSrc = unique(["'self'", "blob:", ...r2Origins]);
  const fontSrc = ["'self'", "data:"];
  const connectSrc = unique([
    "'self'",
    ...r2Origins,
    ...FIREBASE_CONNECT_ORIGINS,
    sentryOrigin,
    isDev ? "ws:" : null,
    isDev ? "wss:" : null,
  ]);
  const workerSrc = ["'self'", "blob:"];

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    `style-src ${styleSrc.join(" ")}`,
    `img-src ${imgSrc.join(" ")}`,
    `media-src ${mediaSrc.join(" ")}`,
    `font-src ${fontSrc.join(" ")}`,
    `connect-src ${connectSrc.join(" ")}`,
    `worker-src ${workerSrc.join(" ")}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(opts.isHttps ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
}

/** Read R2/Sentry CSP options from `process.env` at request time. */
export function cspOptionsFromEnv(
  env: Record<string, string | undefined>,
  extra: { nonce: string; isHttps?: boolean },
): BuildCspOptions {
  return {
    nonce: extra.nonce,
    isDev: env["NODE_ENV"] !== "production",
    isHttps: extra.isHttps,
    r2AccountId: env["R2_ACCOUNT_ID"],
    r2PublicUrl: env["R2_PUBLIC_URL"],
    sentryDsn: env["SENTRY_DSN"] ?? env["NEXT_PUBLIC_SENTRY_DSN"],
  };
}
