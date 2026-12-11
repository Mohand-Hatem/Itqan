// Server-only: apps/sites calling the API directly (API_URL) with the visitor's Host and Cookie.
// Uses node:http instead of fetch because fetch drops a custom Host header, and the API resolves
// the academy strictly from Host (FR-T01, ADR-018).
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

export type ApiResult = { status: number; body: unknown };

export function getFromApi(path: string, from: { host: string | null; cookie?: string | null }): Promise<ApiResult> {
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
          body = null;
        }
        resolve({ status: res.statusCode ?? 0, body });
      });
    });
    req.on("timeout", () => req.destroy(new Error(`API timed out: GET ${url.pathname}`)));
    req.on("error", (e: NodeJS.ErrnoException) =>
      reject(new Error(`API unreachable at ${url.origin}: ${e.code ?? e.message}`, { cause: e })),
    );
    req.end();
  });
}
