import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { loadShell } from "@/lib/load-shell";
import { titleKeyOf } from "./nav";

/**
 * A dashboard tab title (step 3.6): "<title> · <academy>", where <title> is the message `key`.
 * Built per page because a layout's title template skips the page in its own segment (`/`).
 */
export const titled = (key: string) => async (): Promise<Metadata> => {
  const title = (await getTranslations())(key);
  const data = await loadShell(); // the same call as the layout's (cache)
  return { title: data ? `${title} · ${data.academy.name}` : title };
};

/** A page's tab title: the same words as its top-bar title. */
export const pageTitle = (route: string) => titled(titleKeyOf(route));
