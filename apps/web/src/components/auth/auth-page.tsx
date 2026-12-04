import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/language-switch";
import { ItqanMark } from "@/components/shell/itqan-mark";
import { AUTH_TITLE } from "./auth-ids";

// itqan.css auth layout (docs/11-design.md §5): top bar, then the paper card beside the yellow art
// panel; one column at ≤920px with the art on top. `skipTo` is the id the skip link jumps to.
export async function AuthPage({ art, skipTo, children }: { art: React.ReactNode; skipTo: string; children: React.ReactNode }) {
  const t = await getTranslations("auth");
  return (
    <>
      <a
        href={`#${skipTo}`}
        className="absolute -top-15 start-4 z-50 rounded-[10px] bg-ink px-4 py-2.5 text-paper no-underline focus:top-3"
      >
        {t("skipToForm")}
      </a>
      <header className="mx-auto flex max-w-[1800px] items-center justify-between gap-4 px-[clamp(16px,3vw,56px)] py-[18px] max-[520px]:px-4 max-[520px]:py-3.5">
        <Link href="/login" className="flex min-h-11 items-center gap-3 no-underline">
          <ItqanMark className="size-11 shrink-0" />
          <span>
            <span className="font-display text-xl leading-[1.1] font-extrabold max-[520px]:text-[17px]">{t("brandName")}</span>
            <span className="block text-[12.5px] text-ink-2 max-[520px]:hidden">{t("brandSub")}</span>
          </span>
        </Link>
        <LanguageSwitch className="min-h-11 min-w-11 rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold transition-colors duration-180 hover:border-ink hover:bg-sun-tint" />
      </header>
      <main
        id="main"
        className="mx-auto grid min-h-[calc(100dvh-80px)] max-w-[1800px] grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-stretch gap-[clamp(20px,2vw,36px)] px-[clamp(16px,3vw,56px)] pt-2 pb-10 max-[920px]:min-h-0 max-[920px]:grid-cols-[minmax(0,1fr)] max-[520px]:gap-4 max-[520px]:px-4"
      >
        <section
          aria-labelledby={AUTH_TITLE}
          className="flex animate-enter flex-col justify-center rounded-panel bg-paper p-[clamp(28px,4vw,52px)] shadow-card *:mx-auto *:w-full *:max-w-[560px]"
        >
          {children}
        </section>
        {art}
      </main>
    </>
  );
}
