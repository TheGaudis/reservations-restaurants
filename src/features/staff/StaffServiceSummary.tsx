import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { cutoffParts } from "@/domain/cutoff";
import { PriceList } from "@/features/staff/PriceList";
import type { StaffService } from "@/features/staff/staff-service-query";
import { formatLongDate } from "@/intl/dates";

import styles from "@/features/staff/StaffServiceSummary.module.css";

const capacityText = defineMessage<{ capacity: number }>({
  id: "staff.service.capacity.value",
  defaultMessage: "{capacity, plural, =0 {Pas encore indiqué} one {# couvert} other {# couverts}}",
  description: "fiche d'un brouillon côté équipe : nombre de couverts proposés",
});

const cutoffMoment = defineMessage<{ date: string; time: string }>({
  id: "staff.service.cutoff.value",
  defaultMessage: "Le {date} à {time}",
  description:
    "fiche d'un service côté équipe : jour et heure de fin des réservations (« Le jeudi 8 octobre 2026 à 10:00 »)",
});

interface BlockProps {
  /** Small capitals above the content. */
  label: ReactNode;
  children: ReactNode;
}

function Block({ label, children }: BlockProps) {
  return (
    <div className={styles["block"]}>
      <span className="kicker">{label}</span>
      {children}
    </div>
  );
}

/**
 * What a service was opened with, read-only: what is served, when its bookings close, its prices; on a draft, its
 * seats too, which a published day shows with its bookings. A takeaway day shows its texts and its cutoff: its items
 * are listed above.
 */
export function StaffServiceSummary({ service }: { service: StaffService }) {
  const intl = useIntl();
  const { detail } = service;
  const cutoff = cutoffParts(service.closesAt);
  return (
    <div className={styles["summary"]}>
      {service.theme === "" ? null : (
        <Block
          label={
            <FormattedMessage
              id="staff.service.theme"
              defaultMessage="Thème du jour"
              description="fiche d'un service côté équipe : surtitre du thème"
            />
          }
        >
          <p className={styles["text"]}>{service.theme}</p>
        </Block>
      )}
      {detail.mode === "menu" && detail.menu !== "" ? (
        <Block
          label={
            <FormattedMessage
              id="staff.service.menu"
              defaultMessage="Menu du jour"
              description="fiche d'un service côté équipe : surtitre du menu"
            />
          }
        >
          <p className={styles["text"]}>{detail.menu}</p>
        </Block>
      ) : null}
      {service.note === "" ? null : (
        <Block
          label={
            <FormattedMessage
              id="staff.service.note"
              defaultMessage="Note"
              description="fiche d'un service côté équipe : surtitre de la note"
            />
          }
        >
          <p className={styles["text"]}>{service.note}</p>
        </Block>
      )}
      {detail.mode === "menu" && service.status === "draft" ? (
        <Block
          label={
            <FormattedMessage
              id="staff.service.capacity"
              defaultMessage="Couverts disponibles"
              description="fiche d'un brouillon côté équipe : surtitre du nombre de couverts, que la page d'un jour publié montre avec les réservations"
            />
          }
        >
          <p className={styles["text"]}>
            {intl.formatMessage(capacityText, { capacity: detail.capacity })}
          </p>
        </Block>
      ) : null}
      <Block
        label={
          <FormattedMessage
            id="staff.service.cutoff"
            defaultMessage="Fin des réservations en ligne"
            description="fiche d'un service côté équipe : surtitre du moment où les réservations ferment"
          />
        }
      >
        <p className={styles["text"]}>
          {intl.formatMessage(cutoffMoment, {
            date: formatLongDate(cutoff.day),
            time: cutoff.time,
          })}
        </p>
      </Block>
      {detail.mode === "menu" ? (
        <Block
          label={
            <FormattedMessage
              id="staff.service.prices"
              defaultMessage="Tarifs de ce jour"
              description="fiche d'un service côté équipe : surtitre des tarifs copiés à l'ouverture"
            />
          }
        >
          <PriceList prices={detail.prices} />
        </Block>
      ) : null}
    </div>
  );
}
