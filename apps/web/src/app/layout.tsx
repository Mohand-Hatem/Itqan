import type { Metadata } from "next";
import { Baloo_Bhaijaan_2, Playpen_Sans_Arabic, Readex_Pro } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Direction } from "radix-ui";
import { Toaster } from "@/components/ui/sonner";
import { directionOf, localeOf } from "../i18n/locales";
import "./globals.css";

// The design's three families (docs/11-design.md §3), served by our app; they feed --f-display, --f-body, --f-hand.
const display = Baloo_Bhaijaan_2({ subsets: ["arabic", "latin"], weight: ["600", "700", "800"], display: "swap", variable: "--font-baloo" });
const body = Readex_Pro({ subsets: ["arabic", "latin"], weight: ["300", "400", "500", "600", "700"], display: "swap", variable: "--font-readex" });
const hand = Playpen_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["500", "600"], display: "swap", variable: "--font-playpen" });

export const metadata: Metadata = {
  title: "Itqan LMS",
  description: "Multi-tenant learning management system",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = localeOf(await getLocale()); // "ar-u-nu-arab" → "ar" for lang and dir
  const dir = directionOf(locale);
  return (
    <html lang={locale} dir={dir} className={`${display.variable} ${body.variable} ${hand.variable}`}>
      <body className="antialiased min-h-screen">
        <NextIntlClientProvider>
          {/* Radix menus, popovers and sheets read the direction from here, not from <html dir>. */}
          <Direction.Provider dir={dir}>
            {children}
            <Toaster dir={dir} />
          </Direction.Provider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
