import { useMatches } from "@tanstack/react-router";
import type { Ref } from "react";
import { FormattedMessage } from "react-intl";

import { LanguageSwitch } from "@/features/shell/LanguageSwitch";
import { LiveCountsText } from "@/features/shell/live-counts";

import styles from "@/features/shell/SiteFooter.module.css";

/**
 * Foot of every page. The word about live counts comes from the route on a page that always shows them
 * (`staticData.liveCounts`), or from the page itself through `slot` (`LiveCountsNote`).
 */
export function SiteFooter({ slot }: { slot: Ref<HTMLDivElement> }) {
  const liveCounts = useMatches({
    // A day that is not a date matches the route of a day, then is not found.
    select: (matches) =>
      matches.some((match) => match.staticData.liveCounts === true && match.status === "success"),
  });
  return (
    <footer className={styles["footer"]}>
      {liveCounts ? <LiveCountsText /> : null}
      <div ref={slot} />
      <p className={styles["signature"]}>
        <FormattedMessage
          id="shell.footer.signature"
          defaultMessage="Lycée professionnel Aristide Briand · Restaurants pédagogiques"
          description="signature du pied de page, entre deux traits aux trois couleurs du lycée"
        />
      </p>
      <LanguageSwitch />
    </footer>
  );
}
