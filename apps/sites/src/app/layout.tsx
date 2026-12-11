import type { Metadata } from "next";
import { Alexandria, JetBrains_Mono, Noto_Sans_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Direction } from "radix-ui";
import { Toaster } from "@/components/ui/sonner";
import { DEFAULT_TIMEZONE } from "@itqan/shared";
import { directionOf, localeOf } from "@/i18n/locales";
import { brandStyleOf } from "@/lib/branding";
import { loadSite } from "@/lib/load-site";
import "./globals.css";

// docs/11-design.md §12.3: served by apps/sites via next/font/google (no runtime Google Fonts request).
const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-alexandria",
});
const notoArabic = Noto_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-noto-arabic",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await loadSite().catch(() => null);
  if (!loaded || loaded.status !== "ok") {
    return { title: "Itqan" };
  }
  const { name, hero, branding } = loaded.site;
  return {
    title: name,
    description: hero.subtitle || undefined,
    icons: branding.faviconUrl ? { icon: branding.faviconUrl } : undefined,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = localeOf(await getLocale());
  const dir = directionOf(locale);
  const loaded = await loadSite().catch(() => null);
  const brandStyle = loaded?.status === "ok" ? brandStyleOf(loaded.site.branding) : undefined;

  return (
    <html
      lang={locale}
      dir={dir}
      style={brandStyle}
      className={`${alexandria.variable} ${notoArabic.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased">
        <NextIntlClientProvider timeZone={DEFAULT_TIMEZONE} now={new Date()}>
          <Direction.Provider dir={dir}>
            {children}
            <Toaster dir={dir} />
          </Direction.Provider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
