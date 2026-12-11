import Link from "next/link";
import type { PublicSettingsResponse } from "@itqan/shared";
import { Lock, ShieldCheck, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageSwitch } from "@/components/ui/language-switch";
import type { Locale } from "@/i18n/locales";

export type AuthBoardKind = "signin" | "code" | "join" | "password" | "blocked";

function AcademyMark({ site, size = 56 }: { site: PublicSettingsResponse; size?: number }) {
  if (site.branding.logoUrl) {
    return (
      <img
        src={site.branding.logoUrl}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-xl border border-board-border bg-surface object-contain p-1 drop-shadow-md"
      />
    );
  }
  if (site.site?.template === "al-awal") {
    return (
      <svg
        className="shrink-0 drop-shadow-md"
        width={size}
        height={size}
        viewBox="0 0 128 128"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect fill="var(--site-primary)" height="128" rx="28" width="128" />
        <path
          d="M26 102H102"
          fill="none"
          stroke="#3C6470"
          strokeLinecap="round"
          strokeWidth="6"
        />
        <path
          d="M38 66C55 63 68 50 75 32V102"
          fill="none"
          stroke="#FAF8F5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="13"
        />
        <circle cx="75" cy="30" fill="var(--site-accent)" r="10" />
      </svg>
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-xl border border-board-border bg-primary font-display text-xl font-bold text-on-primary drop-shadow-md"
    >
      {site.name.slice(0, 1)}
    </span>
  );
}

function BoardIllustration({ kind }: { kind: AuthBoardKind }) {
  switch (kind) {
    case "code":
      return (
        <svg direction="ltr" style={{ direction: "ltr" }} viewBox="0 0 320 220" className="h-auto w-full max-w-[280px] drop-shadow-xl" fill="none" aria-hidden="true">
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="20" x2="300" y1="180" y2="180" />
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="160" x2="160" y1="20" y2="200" />
          <text fill="#3c6470" fontFamily="JetBrains Mono, monospace" fontSize="12" x="34" y="48">CODE · 12-CHAR</text>
          <text fill="#FDBA74" fontFamily="JetBrains Mono, monospace" fontSize="12" x="215" y="50">1× USE</text>
          <rect x="26" y="74" width="268" height="84" rx="14" fill="var(--site-primary)" stroke="#195361" strokeWidth="2.5" />
          <rect x="44" y="96" width="64" height="40" rx="8" fill="var(--site-board-deep)" stroke="#FDBA74" strokeWidth="1.6" />
          <rect x="128" y="96" width="64" height="40" rx="8" fill="var(--site-board-deep)" stroke="#FDBA74" strokeWidth="1.6" />
          <rect x="212" y="96" width="64" height="40" rx="8" fill="rgba(217,119,6,0.22)" stroke="var(--site-accent)" strokeWidth="2" />
          <path d="M114 116 H122 M198 116 H206" stroke="#FAF8F5" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="160" cy="116" r="78" stroke="#FAF8F5" strokeDasharray="3 6" strokeOpacity="0.28" strokeWidth="1" />
        </svg>
      );
    case "join":
      return (
        <svg viewBox="0 0 320 220" className="h-auto w-full max-w-[280px] drop-shadow-xl" fill="none" aria-hidden="true">
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="20" x2="300" y1="180" y2="180" />
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="160" x2="160" y1="20" y2="200" />
          <circle cx="160" cy="112" r="72" stroke="#FAF8F5" strokeDasharray="3 6" strokeOpacity="0.32" strokeWidth="1" />
          <rect x="64" y="64" width="192" height="104" rx="14" fill="var(--site-primary)" stroke="#195361" strokeWidth="2.5" />
          <path d="M72 72 L160 124 L248 72" stroke="#FDBA74" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="160" cy="124" r="11" fill="var(--site-accent)" />
          <circle cx="242" cy="54" r="4" fill="#FDBA74" />
        </svg>
      );
    case "password":
      return (
        <svg viewBox="0 0 320 220" className="h-auto w-full max-w-[280px] drop-shadow-xl" fill="none" aria-hidden="true">
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="20" x2="300" y1="180" y2="180" />
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="160" x2="160" y1="20" y2="200" />
          <circle cx="160" cy="112" r="72" stroke="#FAF8F5" strokeDasharray="3 6" strokeOpacity="0.32" strokeWidth="1" />
          <circle cx="112" cy="112" r="34" fill="var(--site-primary)" stroke="#FDBA74" strokeWidth="3" />
          <circle cx="112" cy="112" r="10" fill="var(--site-accent)" />
          <path d="M146 112 H250 M210 112 V132 M234 112 V126" stroke="#FAF8F5" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case "blocked":
      return (
        <svg viewBox="0 0 320 220" className="h-auto w-full max-w-[280px] drop-shadow-xl" fill="none" aria-hidden="true">
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="20" x2="300" y1="180" y2="180" />
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="160" x2="160" y1="20" y2="200" />
          <rect x="44" y="68" width="104" height="76" rx="12" fill="var(--site-primary)" stroke="#FAF8F5" strokeOpacity="0.85" strokeWidth="2" />
          <path d="M156 106 H196" stroke="#FDBA74" strokeWidth="2.5" strokeDasharray="5 5" />
          <rect x="206" y="54" width="66" height="104" rx="12" fill="var(--site-primary)" stroke="#FDBA74" strokeWidth="2.5" />
          <circle cx="239" cy="142" r="4" fill="var(--site-accent)" />
        </svg>
      );
    default:
      // Mathematical padlock from screens/al-awal a4a_1
      return (
        <svg
          direction="ltr"
          style={{ direction: "ltr" }}
          className="h-auto w-full max-w-[280px] drop-shadow-xl"
          viewBox="0 0 320 220"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="20" x2="300" y1="180" y2="180" />
          <line stroke="#195361" strokeDasharray="4 4" strokeWidth="1.5" x1="160" x2="160" y1="20" y2="200" />
          <path d="M60 160 C 90 160, 80 40, 110 40" fill="none" opacity="0.6" stroke="#195361" strokeWidth="2.5" />
          <text fill="#5c8a99" fontFamily="JetBrains Mono, monospace" fontSize="13" x="52" y="50">∫ f(x) dx</text>
          <text fill="#5c8a99" fontFamily="JetBrains Mono, monospace" fontSize="13" x="210" y="55">∇·B = 0</text>
          <text fill="#FDBA74" fontFamily="JetBrains Mono, monospace" fontSize="12" x="235" y="150">λ ∈ ℝ⁺</text>
          <path d="M 120 115 C 120 50, 200 50, 200 115" fill="none" stroke="#FDBA74" strokeLinecap="round" strokeWidth="8" />
          <circle cx="160" cy="65" fill="#FAF8F5" r="4.5" />
          <text fill="#FDBA74" fontFamily="JetBrains Mono, monospace" fontSize="10" x="170" y="70">y = ax² + k</text>
          <rect fill="var(--site-primary)" height="85" rx="14" stroke="#195361" strokeWidth="2.5" width="110" x="105" y="110" />
          <circle cx="160" cy="142" fill="#FDBA74" r="10" />
          <polygon fill="#FDBA74" points="156,145 164,145 166,168 154,168" />
          <circle cx="160" cy="148" fill="none" opacity="0.4" r="60" stroke="#FAF8F5" strokeDasharray="3 6" strokeWidth="1" />
          <circle cx="218" cy="132" fill="#FAF8F5" r="3.5" />
          <text fill="#FAF8F5" fontFamily="JetBrains Mono, monospace" fontSize="10" x="226" y="130">(x, y, z)</text>
          <circle cx="102" cy="164" fill="#FDBA74" r="3" />
        </svg>
      );
  }
}

export function AuthShell({
  site,
  locale,
  board,
  children,
}: {
  site: PublicSettingsResponse;
  locale: Locale;
  board: AuthBoardKind;
  children: React.ReactNode;
}) {
  const tAuth = useTranslations("auth");
  const tPublic = useTranslations("public");
  const facts = [
    { icon: ShieldCheck, text: tAuth(`board.${board}F1`) },
    { icon: Smartphone, text: tAuth(`board.${board}F2`) },
    { icon: Lock, text: tAuth(`board.${board}F3`) },
  ];

  const subtitle = site.hero.subtitle?.trim() || tAuth(`board.${board}Title`);

  return (
    <div className="graph-paper flex min-h-screen flex-col items-center justify-center px-4 py-6 sm:px-6 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1152px] flex-col gap-5">
        {/* Compact brand + locale bar on mobile/tablet where the chalkboard column is hidden */}
        <div className="flex items-center justify-between gap-4 lg:hidden">
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-2.5 rounded-md">
            <AcademyMark site={site} size={40} />
            <span className="font-display text-[18px] font-bold text-primary">
              <bdi>{site.name}</bdi>
            </span>
          </Link>
          <LanguageSwitch locale={locale} />
        </div>

        {/* Main split card matching screens/al-awal a4a_1: chalkboard on start side (right in RTL), form on end side */}
        <main
          id="main-content"
          className="grid min-h-[620px] w-full grid-cols-1 overflow-hidden rounded-2xl border border-border bg-surface shadow-md lg:grid-cols-12"
        >
          {/* Start column (Right in RTL, Left in LTR): deep chalkboard branding + mathematical vector */}
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-board-deep p-8 text-on-primary lg:col-span-5 lg:flex lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
                backgroundSize: "28px 28px",
              }}
            />

            <div className="relative z-10 flex flex-col gap-6">
              <Link href="/" className="flex items-center gap-4 rounded-xl focus-visible:outline-accent">
                <AcademyMark site={site} size={56} />
                <div className="min-w-0">
                  <p className="font-code text-[11.5px] font-medium tracking-wider text-accent-on-board uppercase">
                    <span dir="ltr">{tAuth("board.portalKicker")}</span>
                  </p>
                  <p className="truncate font-display text-[22px] leading-tight font-bold text-on-primary">
                    <bdi>{site.name}</bdi>
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[13px] text-on-primary/75">
                    <bdi>{subtitle}</bdi>
                  </p>
                </div>
              </Link>

              <div className="relative my-2 flex flex-col items-center justify-center py-2">
                <BoardIllustration kind={board} />
                <span
                  dir={board === "code" ? "ltr" : undefined}
                  className="mt-1 inline-block rounded-full border border-board-border bg-primary px-4 py-1 font-code text-[12px] text-accent-on-board"
                >
                  {board === "signin" ? tAuth("board.identityBadge") : tAuth(`board.${board}Chip`)}
                </span>
              </div>
            </div>

            <div className="relative z-10 border-t border-board-border/60 pt-5">
              <p className="mb-3 font-display text-[12.5px] font-semibold tracking-wider text-accent-on-board uppercase">
                {tAuth("board.protocolsHeading")}
              </p>
              <ul className="space-y-2.5">
                {facts.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-on-primary/85">
                    <Icon className="mt-1 size-4 shrink-0 text-accent-on-board" aria-hidden="true" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* End column (Left in RTL, Right in LTR): interactive form area */}
          <section className="flex flex-col justify-center bg-surface p-6 sm:p-8 lg:col-span-7 lg:p-10">
            <div className="mx-auto w-full max-w-[520px]">{children}</div>
          </section>
        </main>

        {/* Clean institutional footer matching screens/al-awal a4a_1 */}
        <footer className="flex w-full flex-col items-center justify-between gap-3 px-1 text-[13.5px] text-muted-foreground sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="font-display font-semibold text-foreground/80">
              <bdi>{site.name}</bdi>
            </span>
            <span aria-hidden="true">•</span>
            <span>{tAuth("portalFooter")}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/" className="inline-flex min-h-[36px] items-center hover:text-primary hover:underline underline-offset-4">
              {tPublic("navHome")}
            </Link>
            <Link href="/how-it-works" className="inline-flex min-h-[36px] items-center hover:text-primary hover:underline underline-offset-4">
              {tPublic("navHow")}
            </Link>
            <Link href="/privacy" className="inline-flex min-h-[36px] items-center hover:text-primary hover:underline underline-offset-4">
              {tPublic("privacy")}
            </Link>
            <Link href="/terms" className="inline-flex min-h-[36px] items-center hover:text-primary hover:underline underline-offset-4">
              {tPublic("terms")}
            </Link>
            <div className="hidden lg:block">
              <LanguageSwitch locale={locale} />
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
