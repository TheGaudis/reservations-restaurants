import type { ReactNode } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { cutoffParts } from "@/domain/cutoff";
import type { Service } from "@/features/services/services-query";
import { PriceList } from "@/features/staff/PriceList";
import { SeatsPill } from "@/features/staff/SeatsPill";
import { formatLongDate } from "@/intl/dates";
import { Note } from "@/ui/feedback/Alert";

import styles from "@/features/staff/StaffServiceSummary.module.css";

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

/** What a service was opened with, read-only: its fill level, what is served, when its bookings close, its prices. */
export function StaffServiceSummary({ service }: { service: Service }) {
  const intl = useIntl();
  const { detail } = service;
  const cutoff = cutoffParts(service.closesAt);
  return (
    <div className={styles["summary"]}>
      {service.status === "cancelled" ? (
        <Note tone="warning">
          <FormattedMessage
            id="staff.service.cancelled"
            defaultMessage="Ce service est annulé."
            description="fiche d'un service côté équipe : service annulé"
          />
        </Note>
      ) : null}
      {detail.mode === "menu" ? (
        <div>
          <SeatsPill capacity={detail.capacity} seatsBooked={detail.seatsBooked} />
        </div>
      ) : (
        <p className={styles["text"]}>
          <FormattedMessage
            id="staff.service.items"
            defaultMessage="{count, plural, =0 {Plats à emporter : aucun plat pour le moment.} one {Plats à emporter : # plat.} other {Plats à emporter : # plats.}}"
            description="fiche d'un service de plats à emporter côté équipe : nombre de plats"
            values={{ count: detail.items.length }}
          />
        </p>
      )}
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
      {detail.mode === "menu" ? (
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
      {detail.mode === "menu" && detail.prices !== null ? (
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
