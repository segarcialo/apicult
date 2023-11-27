/**
 * Gets a translation for the output
 */

import enLocale from "@/lib/locales/en.json";
import { get } from "@/lib/utils/lodash";

const localeMap = {
  en: enLocale,
} as const;

export type ApicultLocale = keyof typeof localeMap;

export let LOCALE: ApicultLocale = "en";

export function setLocale(locale: ApicultLocale) {
  LOCALE = locale;
}

export default function translate(
  key: string,
  parameters: Record<string, any> = {},
  locale: ApicultLocale = LOCALE
) {
  const sanitizedKey = key.replace(/:/gi, ".");
  const translatedText = get<string>(localeMap[locale], sanitizedKey) || key;

  for (const [key, value] of Object.entries(parameters)) {
    translatedText.replace(new RegExp(`{{${key}}}`, "gim"), value);
  }

  return translatedText;
}
