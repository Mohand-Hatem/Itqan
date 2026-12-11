export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Same-origin browser request to `/api/*` (Nginx routes `/api/*` & `/api/auth/*` to NestJS). */
export async function callApi(
  path: string,
  body?: unknown,
  method: Method = body === undefined ? "GET" : "POST",
): Promise<{ status: number; body: unknown; headers: Headers }> {
  const res = await fetch(`/api${path}`, {
    method,
    headers:
      body === undefined
        ? { accept: "application/json" }
        : { accept: "application/json", "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON response: callers inspect status code
  }
  return { status: res.status, body: parsed, headers: res.headers };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API ${status}`);
  }
}

export async function fetchApi<T = unknown>(path: string, body?: unknown, method?: Method): Promise<T> {
  const res = await callApi(path, body, method);
  if (res.status < 200 || res.status >= 300) throw new ApiError(res.status, res.body);
  return res.body as T;
}
