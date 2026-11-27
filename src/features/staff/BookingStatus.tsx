import { defineMessage, useIntl } from "react-intl";

import type { IsoDate } from "@/domain/paris";
import type { StaffService } from "@/features/staff/staff-service-query";
import { formatParisDayTime } from "@/intl/dates";

import styles from "@/features/staff/BookingStatus.module.css";

const statusText = defineMessage<{ mode: string; state: string; cutoff: string }>({
  id: "staff.service.bookingStatus",
  defaultMessage:
    "{mode, select, items {Commandes} other {Réservations}} en ligne {state, select, open {ouvertes jusqu'au {cutoff}} other {fermées depuis le {cutoff}}}",
  description:
    "ligne sous le titre de la page d'un jour publié côté équipe : si les usagers peuvent encore réserver (ou commander, pour des plats à emporter) ; {cutoff} : « jeudi 8 octobre à 10 h 00 »",
});

interface BookingStatusProps {
  service: Pick<StaffService, "status" | "date" | "closesAt" | "detail">;
  today: IsoDate;
  /** The instant the page was loaded: rendering never reads the clock. */
  now: number;
}

/** Whether users can still book a published day online, and until or since when. Nothing on a past day. */
export function BookingStatus({ service, today, now }: BookingStatusProps) {
  const intl = useIntl();
  if (service.status !== "open" || service.date < today) return null;
  const open = now < service.closesAt;
  return (
    <p className={styles["status"]} data-state={open ? "open" : "closed"}>
      {intl.formatMessage(statusText, {
        mode: service.detail.mode,
        state: open ? "open" : "closed",
        cutoff: formatParisDayTime(service.closesAt),
      })}
    </p>
  );
}
