"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, resolveLocale } from "./locales";

/** Called by the language button (top bar, sign-in page, step 3.5). Only "ar" or "en" are ever stored. */
export async function setLocale(value: string): Promise<void> {
  (await cookies()).set(LOCALE_COOKIE, resolveLocale(value), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
