import { notFound } from "next/navigation";

/** Pages under /dev are for building and checking the UI; a production build answers 404. */
export function devOnly(env: string | undefined = process.env.NODE_ENV): void {
  if (env === "production") notFound();
}
