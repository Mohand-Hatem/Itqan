import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AuthArt } from "@/components/auth/auth-art";
import { AuthPage } from "@/components/auth/auth-page";
import { type JoinInvite, JoinForm, type JoinProblem, JoinProblemCard } from "@/components/auth/join-form";
import { getFromApi } from "@/lib/api";

// Step 6.4, staff side: the invitation link for a teacher or assistant (10S.9 sends staff here).
// No screen of its own: it uses login.html's frame (docs/11-design.md §13).
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("join"))("title") };
}

type Check = { email: string; role: "teacher" | "assistant" | "student"; tenant: { name: string }; userExists: boolean };

const GONE: Record<string, JoinProblem> = {
  INVITATION_EXPIRED: "expired",
  INVITATION_REVOKED: "revoked",
  INVITATION_ALREADY_REDEEMED: "used",
};

/** GET /invitations/check reads the link without using it, so opening it twice is safe. */
async function read(token: string | undefined): Promise<JoinInvite | JoinProblem> {
  if (!token || token.length < 10) return "notFound";
  const h = await headers();
  const res = await getFromApi(`/invitations/check?token=${encodeURIComponent(token)}`, { host: h.get("host"), cookie: null });
  if (res.status === 410) return GONE[(res.body as { reason?: string } | null)?.reason ?? ""] ?? "notFound";
  if (res.status === 400 || res.status === 404) return "notFound";
  if (res.status !== 200) throw new Error(`GET /invitations/check answered ${res.status}`);
  const c = res.body as Check;
  if (c.role === "student") return "student";
  return { token, email: c.email, role: c.role, academy: c.tenant.name, userExists: c.userExists };
}

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const [{ token }, t] = await Promise.all([searchParams, getTranslations("join.art")]);
  const invite = await read(typeof token === "string" ? token : undefined);
  return (
    <AuthPage skipTo="main" art={<AuthArt say={t("say")} noteTitle={t("noteTitle")} noteBody={t("noteBody")} />}>
      {typeof invite === "string" ? <JoinProblemCard problem={invite} /> : <JoinForm invite={invite} />}
    </AuthPage>
  );
}
