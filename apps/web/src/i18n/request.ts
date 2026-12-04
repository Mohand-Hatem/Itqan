import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { intlLocale, LOCALE_COOKIE, resolveLocale } from "./locales";

export default getRequestConfig(async () => {
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return { locale: intlLocale(locale), messages: (await import(`../../messages/${locale}.json`)).default };
});
