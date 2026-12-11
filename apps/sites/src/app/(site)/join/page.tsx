import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  JoinProblemCard,
  StudentJoinForm,
  type StudentJoinInvite,
  type StudentJoinProblem,
} from "@/components/auth/join-form";
import { localeOf } from "@/i18n/locales";
import { getFromApi } from "@/lib/api";
import { loadSite, siteTitle } from "@/lib/load-site";
import { reasonOf } from "@/lib/sign-in";

type CheckBody = {
  valid?: boolean;
  email?: string;
  role?: "teacher" | "assistant" | "student";
  tenant?: { name?: string };
  courses?: { id: string; title: string }[];
  userExists?: boolean;
};

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") return {};
  const t = await getTranslations("join");
  return { title: siteTitle(t("title", { academy: loaded.site.name }), loaded.site.name) };
}

function problemFromCheck(status: number, body: unknown): StudentJoinProblem {
  const reason = reasonOf(body);
  if (reason === "INVITATION_EXPIRED") return "expired";
  if (reason === "INVITATION_REVOKED") return "revoked";
  if (reason === "INVITATION_ALREADY_REDEEMED") return "used";
  if (status === 404 || reason === "INVITATION_NOT_FOUND") return "notFound";
  return "notFound";
}

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const locale = localeOf(await getLocale());
  const params = await searchParams;
  const token = params.token?.trim() ?? "";

  let problem: StudentJoinProblem | null = null;
  let invite: StudentJoinInvite | null = null;

  if (token.length < 10) {
    problem = "notFound";
  } else {
    const host = (await headers()).get("host");
    const res = await getFromApi(`/invitations/check?token=${encodeURIComponent(token)}`, { host });
    if (res.status !== 200) {
      problem = problemFromCheck(res.status, res.body);
    } else {
      const data = res.body as CheckBody;
      if (data.role !== "student") {
        problem = "staff";
      } else if (!data.email) {
        problem = "notFound";
      } else {
        invite = {
          token,
          email: data.email,
          academy: data.tenant?.name || loaded.site.name,
          userExists: Boolean(data.userExists),
          courses: Array.isArray(data.courses) ? data.courses : [],
        };
      }
    }
  }

  return (
    <AuthShell site={loaded.site} locale={locale} board="join">
      {invite ? <StudentJoinForm invite={invite} /> : <JoinProblemCard problem={problem ?? "notFound"} />}
    </AuthShell>
  );
}
