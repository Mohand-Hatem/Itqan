"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "./browser-api";

/** The signed-in person's query (`useMe`). */
export const ME_KEY = ["me"] as const;

const isAuthRefusal = (e: unknown) => e instanceof ApiError && (e.status === 401 || e.status === 403);

/**
 * The dashboard's query client (step 4.9b). A 401 or 403 on any query or mutation fetches "me"
 * again: if the session itself is refused (ended, academy paused, membership removed), useMe sends
 * the person to sign-in with that banner; a refusal about one record leaves them on the page,
 * which shows its own error. Client errors (4xx) are not retried: asking again gives the same answer.
 */
export function makeQueryClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (e, query) => {
        if (isAuthRefusal(e) && query.queryKey[0] !== ME_KEY[0]) void client.invalidateQueries({ queryKey: ME_KEY });
      },
    }),
    mutationCache: new MutationCache({
      onError: (e) => {
        if (isAuthRefusal(e)) void client.invalidateQueries({ queryKey: ME_KEY });
      },
    }),
    defaultOptions: {
      queries: {
        retry: (failures, e) => !(e instanceof ApiError && e.status < 500) && failures < 2,
      },
      mutations: { retry: false },
    },
  });
  return client;
}

/** One query client per browser tab, made once. */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(makeQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
