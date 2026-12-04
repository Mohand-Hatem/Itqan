"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { ArrowRight, LayoutDashboard, Lock, RefreshCw } from "lucide-react";
import { useShellData } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { BoardArt, type ErrorKind } from "./board-art";

// docs/11-design.md §6, screens/dashboard/error.html: 404 (not here), 403 (teacher only), 500 (our fault).
const NS = { 404: "notFound", 403: "forbidden", 500: "serverError" } as const;
const act = "min-h-[50px] max-phone:flex-[1_1_100%]";

/** The error card. `onRetry` is the 500's "Try again" (Next's retry); without it the page reloads. */
export function ErrorState({ kind, onRetry }: { kind: ErrorKind; onRetry?: () => void }) {
  const t = useTranslations("states");
  const tShell = useTranslations("shell");
  const ns = NS[kind];
  const data = useShellData();
  const router = useRouter();
  const headingId = useId();

  const back = () => (history.length > 1 ? router.back() : router.push("/"));
  const overview = (
    <Button asChild variant={kind === 500 ? "light" : "primary"} className={act}>
      <Link href="/">
        <LayoutDashboard aria-hidden />
        {t("goOverview")}
      </Link>
    </Button>
  );

  return (
    <section
      aria-labelledby={headingId}
      className="mx-auto mt-12 grid max-w-[1080px] grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-center gap-10 rounded-card bg-paper px-10 py-9 shadow-raised max-desk:mt-6 max-desk:grid-cols-[minmax(0,1fr)] max-desk:gap-[18px] max-desk:px-[22px] max-desk:py-[26px]"
    >
      <div>
        <span className="inline-flex items-center gap-2 rounded-full bg-sun-tint px-3 py-1 text-[13px] font-bold tracking-[.02em] tabular-nums [&>svg]:size-[15px]">
          {kind === 403 ? (
            <>
              <Lock aria-hidden />
              {t("forbidden.code")}
            </>
          ) : (
            t("code", { code: kind })
          )}
        </span>
        <h2 id={headingId} className="mt-3.5 text-[32px] leading-[1.35] font-extrabold max-desk:text-[26px]">
          {t(`${ns}.heading`)}
        </h2>
        {/* As error.html renders: its `.err-copy > p` rule (ink-2, 46ch) never matches the nested <p>. */}
        <p>{t(`${ns}.body`)}</p>

        {kind === 403 && data && (
          <span className="mt-3.5 inline-flex items-center gap-2.5 rounded-full bg-[#FBF5E8] py-2 ps-2 pe-3.5 text-sm">
            <Avatar kind={data.person.role} initial={data.person.name.charAt(0)} className="size-[34px] border-[1.5px]" />
            {t("forbidden.who", { name: data.person.name, role: tShell(`roles.${data.person.role}`), academy: data.academy.name })}
          </span>
        )}

        <div className="mt-[26px] flex flex-wrap gap-2.5">
          {kind === 500 ? (
            <>
              <Button type="button" className={act} onClick={onRetry ?? (() => location.reload())}>
                <RefreshCw aria-hidden />
                {t("tryAgain")}
              </Button>
              {overview}
            </>
          ) : (
            <>
              {overview}
              <Button type="button" variant="light" className={act} onClick={back}>
                {/* Points back along the reading direction. */}
                <ArrowRight aria-hidden className="ltr:-scale-x-100" />
                {t("goBack")}
              </Button>
            </>
          )}
        </div>

        <div className="mt-[26px] grid gap-2 border-t-2 border-dashed border-line pt-[18px] text-[14.5px] text-ink-2">
          <b className="text-ink">{t(`${ns}.helpTitle`)}</b>
          {kind === 500 ? (
            <ul className="m-0 grid list-disc gap-1 ps-5">
              <li>{t("serverError.keepTab")}</li>
              <li>
                {t("serverError.tellTeam")} <ErrorTime />
              </li>
            </ul>
          ) : (
            <span>{t(`${ns}.help`)}</span>
          )}
        </div>
      </div>

      <BoardArt kind={kind} className="w-full max-w-[520px] justify-self-center max-desk:-order-1 max-desk:max-w-[380px]" />
    </section>
  );
}

/** When the error was seen, in the reader's own clock: set after mount, so the server's time zone never shows. */
function ErrorTime() {
  const t = useTranslations("states.serverError");
  const format = useFormatter();
  const [at, setAt] = useState<Date | null>(null);
  useEffect(() => setAt(new Date()), []);
  if (!at) return null;
  return (
    <b className="text-ink tabular-nums">
      {t("when", { time: format.dateTime(at, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) })}
    </b>
  );
}
