// The display language, chosen per device. French is the default and the source of every text; Alsatian is a
// translation of it. The choice is read once at startup: changing it reloads the page, so `intl` is created once
// for the right language and every text formatted outside a component follows.

export const LOCALES = ["fr", "gsw"] as const;
export type Locale = (typeof LOCALES)[number];

const STORAGE_KEY = "locale";

/** `<html lang>` of each language. */
export const LANGUAGE_TAGS: Record<Locale, string> = { fr: "fr", gsw: "gsw-FR" };

/** A stored value as a language: French when absent or unknown. */
export function parseLocale(value: string | null): Locale {
  return LOCALES.find((locale) => locale === value) ?? "fr";
}

/** The language stored on this device; French when storage is blocked, or outside a page (Node tests). */
export function storedLocale(): Locale {
  if (typeof window === "undefined") return "fr";
  try {
    return parseLocale(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return "fr";
  }
}

/** The language of this page, for its whole life. */
export const activeLocale = storedLocale();

/** Stores `locale` for this device and reloads the page in it. From an event handler only. */
export function chooseLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Blocked storage: the page reloads in the language it had.
  }
  window.location.reload();
}
