"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError, callApi } from "./browser-api";
import { ME_KEY } from "./query";
import { shellFrom, type ShellData } from "./shell-data";
import { signInPath } from "./sign-in";

/** GET /api/me as the shell's data; throws ApiError when the dashboard cannot be shown. */
export async function fetchMe(): Promise<ShellData> {
  const res = await callApi("/me");
  const shell = shellFrom(res);
  if (!shell) throw new ApiError(res.status, res.body);
  return shell;
}

/**
 * The signed-in person and academy (step 4.9b). It starts from the answer the dashboard layout
 * already fetched on the server, so a page load costs no extra request, and asks again each time
 * the tab gets focus. When the API refuses the session, the person goes to /login with the banner
 * that explains why (a full load, so nothing from the old session stays in memory).
 */
export function useMe(initial: ShellData): ShellData {
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: fetchMe,
    initialData: initial,
    staleTime: Infinity, // fresh until focus or a refusal asks again
    refetchOnWindowFocus: "always",
  });

  const refused = me.error instanceof ApiError ? me.error : null;
  useEffect(() => {
    // The tab was signed in, so a 401 means the session ended.
    if (refused) window.location.replace(signInPath(refused, true));
  }, [refused]);

  return me.data;
}
