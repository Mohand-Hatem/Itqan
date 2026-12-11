import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { InlineRun, LegalBlock, LegalDocKind } from "@/lib/legal";

function Runs({ runs }: { runs: InlineRun[] }) {
  return (
    <>
      {runs.map((run, idx) => {
        if (run.type === "bold") {
          return (
            <strong key={idx} className="font-semibold text-foreground">
              {run.text}
            </strong>
          );
        }
        if (run.type === "link") {
          const isInternal = run.href.startsWith("/");
          if (isInternal) {
            return (
              <Link
                key={idx}
                href={run.href}
                className="text-primary underline decoration-accent/60 underline-offset-4 hover:decoration-accent"
              >
                {run.text}
              </Link>
            );
          }
          return (
            <a
              key={idx}
              href={run.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline decoration-accent/60 underline-offset-4 hover:decoration-accent"
            >
              {run.text}
            </a>
          );
        }
        return <span key={idx}>{run.text}</span>;
      })}
    </>
  );
}

export function LegalDocument({ kind, blocks }: { kind: LegalDocKind; blocks: LegalBlock[] }) {
  const t = useTranslations("legal");
  const titleBlock = blocks.find((b) => b.type === "h1");
  const bodyBlocks = blocks.filter((b) => b !== titleBlock);
  const otherHref = kind === "privacy" ? "/terms" : "/privacy";
  const otherLabel = kind === "privacy" ? t("otherTerms") : t("otherPrivacy");

  return (
    <main id="main-content" className="bg-background py-10 lg:py-16">
      <div className="mx-auto max-w-[860px] px-4 sm:px-6">
        <article className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-10">
          <header className="mb-8 border-b border-border pb-6">
            <h1 className="font-display text-[28px] leading-[38px] font-bold text-primary sm:text-[34px] sm:leading-[46px]">
              {titleBlock ? <Runs runs={titleBlock.runs} /> : kind === "privacy" ? t("privacyTitle") : t("termsTitle")}
            </h1>
          </header>

          <div className="space-y-5">
            {bodyBlocks.map((block, idx) => {
              switch (block.type) {
                case "h2":
                  return (
                    <h2
                      key={idx}
                      className="pt-4 font-display text-[20px] leading-[30px] font-semibold text-primary sm:text-[22px]"
                    >
                      <Runs runs={block.runs} />
                    </h2>
                  );
                case "h3":
                  return (
                    <h3 key={idx} className="pt-2 font-display text-[18px] font-semibold text-foreground">
                      <Runs runs={block.runs} />
                    </h3>
                  );
                case "quote":
                  return (
                    <blockquote
                      key={idx}
                      className="rounded-lg border border-accent/30 bg-warning-bg px-4 py-3 text-[15px] leading-[26px] text-warning-text"
                    >
                      <Runs runs={block.runs} />
                    </blockquote>
                  );
                case "ul":
                  return (
                    <ul key={idx} className="list-disc space-y-2 ps-6 text-[16px] leading-[28px] text-foreground">
                      {block.items.map((item, j) => (
                        <li key={j}>
                          <Runs runs={item} />
                        </li>
                      ))}
                    </ul>
                  );
                case "table":
                  return (
                    <div key={idx} className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full min-w-[460px] border-collapse text-start text-[15px]">
                        <thead className="bg-surface-low">
                          <tr>
                            {block.headers.map((h, j) => (
                              <th
                                key={j}
                                className="border-b border-border px-4 py-3 text-start font-display font-semibold text-primary"
                              >
                                <Runs runs={h} />
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {block.rows.map((row, r) => (
                            <tr key={r}>
                              {row.map((cell, c) => (
                                <td key={c} className="px-4 py-3 align-top leading-relaxed text-foreground">
                                  <Runs runs={cell} />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                default:
                  return (
                    <p key={idx} className="text-[16px] leading-[28px] text-foreground">
                      <Runs runs={block.runs} />
                    </p>
                  );
              }
            })}
          </div>

          <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-primary hover:underline underline-offset-4"
            >
              <span>{t("backHome")}</span>
            </Link>
            <Link
              href={otherHref}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-primary hover:underline underline-offset-4"
            >
              <span>{otherLabel}</span>
              <ArrowRight className="flip-rtl size-4" aria-hidden="true" />
            </Link>
          </footer>
        </article>
      </div>
    </main>
  );
}
