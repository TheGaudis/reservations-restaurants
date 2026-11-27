import { defineMessage, useIntl } from "react-intl";

import { activeLocale, chooseLocale, LANGUAGE_TAGS, LOCALES, type Locale } from "@/intl/locale";

import styles from "@/features/shell/LanguageSwitch.module.css";

const groupLabel = defineMessage({
  id: "shell.language.label",
  defaultMessage: "Langue du site",
  description: "nom accessible du choix de la langue, au pied de chaque page",
});

// Each language is named in itself, whatever the language of the page.
const frenchName = defineMessage({
  id: "shell.language.fr",
  defaultMessage: "Français",
  description: "bouton du pied de page qui affiche le site en français : à laisser en français",
});

const alsatianName = defineMessage({
  id: "shell.language.gsw",
  defaultMessage: "Elsässisch",
  description: "bouton du pied de page qui affiche le site en alsacien : à laisser en alsacien",
});

const NAMES = { fr: frenchName, gsw: alsatianName } satisfies Record<Locale, unknown>;

/** The languages of the site, the one shown pressed. Choosing another reloads the page in it. */
export function LanguageSwitch() {
  const intl = useIntl();
  return (
    <fieldset
      aria-label={intl.formatMessage(groupLabel)}
      className={styles["switch"]}
      data-screen-only
    >
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={LANGUAGE_TAGS[locale]}
          aria-pressed={locale === activeLocale}
          className={styles["option"]}
          onClick={() => {
            if (locale !== activeLocale) chooseLocale(locale);
          }}
        >
          {intl.formatMessage(NAMES[locale])}
        </button>
      ))}
    </fieldset>
  );
}
