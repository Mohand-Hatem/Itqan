"use client";

import type { MeResponse } from "@itqan/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError, callApi } from "./browser-api";
import { ME_KEY } from "./query";
import { redirectPathFor, studentMeOutcome } from "./sign-in";

async function fetchStudentMe(): Promise<MeResponse> {
  const res = await callApi("/me");
  const outcome = studentMeOutcome(res.status, res.body, true);
  if (outcome.kind === "ok") return outcome.me;
  throw new ApiError(res.status, res.body);
}

/**
 * Live signed-in student state (step 4.9b student side).
 * Starts from the server-fetched MeResponse, refetches on window focus and on any 401/403 from
 * another query/mutation, and redirects cleanly to /login, /blocked, or /change-password if the
 * session is no longer usable.
 */
export function useStudentMe(initial: MeResponse): MeResponse {
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: fetchStudentMe,
    initialData: initial,
    staleTime: Infinity,
    refetchOnWindowFocus: "always",
  });

  const refused = me.error instanceof ApiError ? me.error : null;
  useEffect(() => {
    if (!refused) return;
    const outcome = studentMeOutcome(refused.status, refused.body, true);
    window.location.replace(redirectPathFor(outcome));
  }, [refused]);

  return me.data;
}
