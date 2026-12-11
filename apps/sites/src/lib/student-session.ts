// Server-only: loads the signed-in student from GET /api/me (one cached call per request).
import { cache } from "react";
import { headers } from "next/headers";
import { getFromApi } from "./api";
import { hasSessionCookie, studentMeOutcome, type StudentMeOutcome } from "./sign-in";

export const loadStudent = cache(async (): Promise<StudentMeOutcome> => {
  const hdrs = await headers();
  const host = hdrs.get("host");
  const cookie = hdrs.get("cookie");
  if (!host) return { kind: "redirectLogin", banner: null };
  const res = await getFromApi("/me", { host, cookie });
  return studentMeOutcome(res.status, res.body, hasSessionCookie(cookie));
});
