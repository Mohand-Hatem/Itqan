import { headers } from "next/headers";
import { cache } from "react";
import { getFromApi } from "./api";
import { shellFrom } from "./shell-data";
import { hasSessionCookie, signInPath } from "./sign-in";

/** GET /api/me with this request's Host and Cookie; one call per request (cache). */
const loadMe = cache(async () => {
  const h = await headers();
  const cookie = h.get("cookie");
  return { me: await getFromApi("/me", { host: h.get("host"), cookie }), cookie };
});

/** The shell's data, or null when the person must (re)sign in. */
export const loadShell = cache(async () => shellFrom((await loadMe()).me));

/** Open requests for the side nav badge (5.8b); undefined when the API doesn't answer, so no badge. */
export const loadOpenRequests = async () => {
  const h = await headers();
  const res = await getFromApi("/support-requests/open-count", { host: h.get("host"), cookie: h.get("cookie") }).catch(() => null);
  return res?.status === 200 ? (res.body as { count: number }).count : undefined;
};

/** Unanswered lesson questions for the side nav badge (9.7b); undefined when the API doesn't answer. */
export const loadOpenQuestions = async () => {
  const h = await headers();
  const res = await getFromApi("/comments/open-count", { host: h.get("host"), cookie: h.get("cookie") }).catch(() => null);
  return res?.status === 200 ? (res.body as { count: number }).count : undefined;
};

/** Where to send someone the shell cannot show: /login with the reason (step 4.5). */
export const signInPathNow = async () => {
  const { me, cookie } = await loadMe();
  return signInPath(me, hasSessionCookie(cookie));
};
