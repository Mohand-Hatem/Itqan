import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { StudentShell } from "@/components/learn/student-shell";
import { localeOf } from "@/i18n/locales";
import { loadSite } from "@/lib/load-site";
import { QueryProvider } from "@/lib/query";
import { redirectPathFor } from "@/lib/sign-in";
import { loadStudent } from "@/lib/student-session";

export default async function LearnLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const loaded = await loadSite();
  if (loaded.status === "not_found") notFound();

  const student = await loadStudent();
  if (student.kind !== "ok") {
    redirect(redirectPathFor(student));
  }

  const locale = localeOf(await getLocale());

  return (
    <QueryProvider>
      <StudentShell initialMe={student.me} site={loaded.site} locale={locale}>
        {children}
      </StudentShell>
    </QueryProvider>
  );
}
