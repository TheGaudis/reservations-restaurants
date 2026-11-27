import { createElement } from "react";
import {
  createIntl,
  createIntlCache,
  ReactIntlErrorCode,
  type MessageFormatElement,
} from "react-intl";

import { formats } from "@/intl/formats";
import { activeLocale } from "@/intl/locale";

// Locale whose `Intl` data formats numbers, lists and plurals. Alsatian takes German's: the browsers' `gsw` data
// is Swiss German (« 12.50 € »), or missing. Names of days and months come from messages, not from it.
const FORMATTING_LOCALES = { fr: "fr-FR", gsw: "de" } as const;

// French texts are the `defaultMessage`s of the code. The Alsatian catalogue is precompiled to AST from
// translations/gsw.json (`pnpm i18n:compile`): the production build has no ICU parser.
// Keyed by any string: the catalogue may lack a message, which then shows in French.
const catalogue: { messages?: Record<string, MessageFormatElement[]> } =
  activeLocale === "gsw"
    ? { messages: (await import("@translations/gsw.compiled.json")).default }
    : {};

// Single instance: RawIntlProvider in the router, and outside components (toasts, document.title, aria-label).
export const intl = createIntl(
  {
    locale: FORMATTING_LOCALES[activeLocale],
    defaultLocale: "fr-FR",
    ...catalogue,
    formats,
    defaultRichTextElements: {
      b: (chunks) => createElement("b", null, chunks),
      i: (chunks) => createElement("i", null, chunks),
    },
    // A descriptor stored in a plain variable is not precompiled and fails here in production: the
    // E2E console check turns this into a test failure. A message missing from the Alsatian catalogue shows in
    // French, quietly: `catalogue.test.ts` keeps the catalogue complete.
    onError: (error) => {
      if (error.code === ReactIntlErrorCode.MISSING_TRANSLATION) return;
      console.error(error);
    },
  },
  createIntlCache(),
);
