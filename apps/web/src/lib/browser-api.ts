export type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** A request from the browser to our API on the same origin (Nginx sends /api to it). POST when `body` is given. */
export async function callApi(
  path: string,
  body?: unknown,
  method: Method = body === undefined ? "GET" : "POST",
): Promise<{ status: number; body: unknown; headers: Headers }> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // not JSON: the caller goes by the status
  }
  return { status: res.status, body: parsed, headers: res.headers };
}

/** An API answer that is not 2xx; queries and mutations throw it so the query client can react. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API ${status}`);
  }
}

/** callApi for TanStack Query: the body on 2xx, else throws ApiError. */
export async function fetchApi<T = unknown>(path: string, body?: unknown, method?: Method): Promise<T> {
  const res = await callApi(path, body, method);
  if (res.status < 200 || res.status >= 300) throw new ApiError(res.status, res.body);
  return res.body as T;
}
