import { FormattedMessage } from "react-intl";

import { SeatsPill } from "@/features/staff/SeatsPill";
import type { MenuStaffService } from "@/features/staff/staff-service-query";

import styles from "@/features/staff/ServiceTotals.module.css";

interface ServiceTotalsProps {
  capacity: number;
  totals: MenuStaffService["totals"];
}

/** What the kitchen and the dining room count first: seats booked out of capacity, people by tier, observations. */
export function ServiceTotals({ capacity, totals }: ServiceTotalsProps) {
  return (
    <div className={styles["totals"]}>
      <SeatsPill capacity={capacity} seatsBooked={totals.seats} />
      <dl className={styles["counts"]}>
        <div>
          <dt>
            <FormattedMessage
              id="staff.totals.students"
              defaultMessage="Élèves"
              description="totaux d'un service côté équipe : couverts au tarif élève"
            />
          </dt>
          <dd>{totals.guests.students}</dd>
        </div>
        <div>
          <dt>
            <FormattedMessage
              id="staff.totals.staff"
              defaultMessage="Personnel"
              description="totaux d'un service côté équipe : couverts au tarif personnel"
            />
          </dt>
          <dd>{totals.guests.staff}</dd>
        </div>
        <div>
          <dt>
            <FormattedMessage
              id="staff.totals.externals"
              defaultMessage="Extérieurs"
              description="totaux d'un service côté équipe : couverts au tarif extérieur"
            />
          </dt>
          <dd>{totals.guests.externals}</dd>
        </div>
        <div data-stressed={totals.observations > 0 || undefined}>
          <dt>
            <FormattedMessage
              id="staff.totals.observations"
              defaultMessage="Observations"
              description="totaux d'un service côté équipe : réservations qui portent une observation (allergie, table…)"
            />
          </dt>
          <dd>{totals.observations}</dd>
        </div>
      </dl>
    </div>
  );
}
