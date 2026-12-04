// Server-only: the web server calling the API directly (API_URL), as the browser's request.
// node:http, not fetch: fetch drops a custom Host header, and the API takes the academy and site
// from Host (Nginx forwards it unchanged in production).
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

export type ApiResult = { status: number; body: unknown };

/** GET `/api${path}` with the incoming request's Host and Cookie. Throws when the API cannot be reached. */
export function getFromApi(path: string, from: { host: string | null; cookie: string | null }): Promise<ApiResult> {
  const url = new URL(`/api${path}`, process.env["API_URL"] ?? "http://localhost:4000");
  const send = url.protocol === "https:" ? httpsRequest : httpRequest;
  const headers: Record<string, string> = { accept: "application/json" };
  if (from.host) headers["host"] = from.host;
  if (from.cookie) headers["cookie"] = from.cookie;

  return new Promise((resolve, reject) => {
    const req = send(url, { method: "GET", headers, timeout: 10_000 }, (res) => {
      let raw = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => (raw += chunk));
      res.on("end", () => {
        let body: unknown;
        try {
          body = raw ? JSON.parse(raw) : null;
        } catch {
          body = null; // not JSON: the caller sees the status only
        }
        resolve({ status: res.statusCode ?? 0, body });
      });
    });
    req.on("timeout", () => req.destroy(new Error(`API timed out: GET ${url.pathname}`)));
    // A refused connection arrives as an AggregateError (IPv6 and IPv4 tries); give the error page one plain cause.
    req.on("error", (e: NodeJS.ErrnoException) =>
      reject(new Error(`API unreachable at ${url.origin}: ${e.code ?? e.message}`, { cause: e })),
    );
    req.end();
  });
}
