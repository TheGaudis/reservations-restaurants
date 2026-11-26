import { defineMessage, FormattedMessage, useIntl, type MessageDescriptor } from "react-intl";

import { SeatsLeft } from "@/features/services/SeatsLeft";
import { cutoffText, themeText } from "@/features/services/service-messages";
import type { MenuService } from "@/features/services/services-query";
import type { Tier } from "@/features/session/me";
import { formatCents } from "@/intl/amounts";
import { formatParisDayTime } from "@/intl/dates";

import styles from "@/features/services/ServiceDetails.module.css";

const studentPrice = defineMessage({
  id: "service.price.student",
  defaultMessage: "Élève",
  description: "page d'un service : libellé du prix d'une place au tarif élève",
});
const staffPrice = defineMessage({
  id: "service.price.staff",
  defaultMessage: "Personnel",
  description: "page d'un service : libellé du prix d'une place au tarif personnel",
});
const externalPrice = defineMessage({
  id: "service.price.external",
  defaultMessage: "Extérieur",
  description: "page d'un service : libellé du prix d'une place au tarif extérieur",
});

const pricesLabel = defineMessage({
  id: "service.prices.label",
  defaultMessage: "Prix d'une place",
  description: "page d'un service : nom de la liste des prix par tarif",
});

interface PriceRow {
  key: keyof MenuService["detail"]["prices"];
  /** The tier of an account that pays this price; an external has no account. */
  tier: Tier | null;
  label: MessageDescriptor;
}

const PRICE_ROWS: readonly PriceRow[] = [
  { key: "student", tier: "student", label: studentPrice },
  { key: "staff", tier: "staff", label: staffPrice },
  { key: "external", tier: null, label: externalPrice },
];

interface ServiceDetailsProps {
  service: MenuService;
  /** Tier of the signed-in account: its price comes first and stands out. `null`: all three alike. */
  tier: Tier | null;
  /** The cutoff is still ahead, and the service neither past nor cancelled. */
  showCutoff: boolean;
}

/** What one needs to decide: theme, menu, note, the three prices, the seats left and until when one can book. */
export function ServiceDetails({ service, tier, showCutoff }: ServiceDetailsProps) {
  const intl = useIntl();
  const { detail } = service;
  const rows =
    tier === null
      ? PRICE_ROWS
      : PRICE_ROWS.toSorted((a, b) => Number(b.tier === tier) - Number(a.tier === tier));
  return (
    <div className={styles["details"]}>
      {service.theme === "" ? null : (
        <p className={styles["theme"]}>{intl.formatMessage(themeText, { theme: service.theme })}</p>
      )}
      <p className={styles["menu"]}>{detail.menu}</p>
      {service.note === "" ? null : <p className={styles["note"]}>{service.note}</p>}
      <ul className={styles["prices"]} aria-label={intl.formatMessage(pricesLabel)}>
        {rows.map((row) => (
          <li key={row.key} data-own={(tier !== null && row.tier === tier) || undefined}>
            <span>
              <FormattedMessage {...row.label} />
            </span>
            <b>{formatCents(detail.prices[row.key])}</b>
            {tier !== null && row.tier === tier ? (
              <span className={styles["own"]}>
                <FormattedMessage
                  id="service.price.own"
                  defaultMessage="Votre tarif"
                  description="page d'un service : marque du prix qui correspond au tarif du compte"
                />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <div className={styles["facts"]}>
        <SeatsLeft detail={detail} />
        {showCutoff ? (
          <p className={styles["cutoff"]}>
            {intl.formatMessage(cutoffText, { cutoff: formatParisDayTime(service.closesAt) })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
