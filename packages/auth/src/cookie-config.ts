// 10S.18 (ADR-015 §11): session cookie rules. In production the session cookie is a "__Host-"
// cookie: Secure, Path=/, no Domain, so only the exact host that set it ever receives it, and a
// sibling subdomain cannot set or shadow it. Better Auth adds its own "__Secure-" prefix whenever
// cookies are secure, so production turns that automatic prefix off, names the session cookie
// with "__Host-" itself and forces Secure on every auth cookie. In development (plain http on
// localhost) browsers refuse these strict cookies, so the names and attributes stay as they were.
export const HOST_SESSION_COOKIE = "__Host-itqan.session_token";

export function authCookieOptions(production: boolean) {
  if (!production) return {};
  return {
    useSecureCookies: false,
    defaultCookieAttributes: { secure: true, path: "/" },
    cookies: {
      session_token: { name: HOST_SESSION_COOKIE, attributes: { secure: true, path: "/" } },
    },
  };
}
