import Link from "next/link";
import { AlertTriangle, FileQuestion, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function SiteErrorState({
  kind,
  onRetry,
}: {
  kind: 404 | 500;
  onRetry?: () => void;
}) {
  const t = useTranslations("states");
  const is404 = kind === 404;

  return (
    <main id="main-content" className="graph-paper flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-lg shadow-sm">
        <CardContent className="flex flex-col items-center gap-5 p-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-board-deep text-accent-on-board">
            {is404 ? (
              <FileQuestion className="size-8" aria-hidden="true" />
            ) : (
              <AlertTriangle className="size-8" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-2">
            <p className="font-code text-sm font-semibold tracking-wider text-accent-text nums">
              {is404 ? t("notFoundCode") : t("errorCode")}
            </p>
            <h1 className="font-display text-2xl font-bold text-foreground">
              {is404 ? t("notFoundTitle") : t("errorTitle")}
            </h1>
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              {is404 ? t("notFoundBody") : t("errorBody")}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {is404 ? (
              <Button asChild variant="primary">
                <Link href="/">{t("notFoundAction")}</Link>
              </Button>
            ) : onRetry ? (
              <Button variant="primary" onClick={onRetry}>
                <RotateCcw className="size-4" aria-hidden="true" />
                <span>{t("errorAction")}</span>
              </Button>
            ) : (
              <Button asChild variant="primary">
                <Link href="/">{t("notFoundAction")}</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
