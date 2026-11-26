import type { ReactNode } from "react";
import { FormattedMessage, FormattedNumber } from "react-intl";

import { externalsLabel, staffLabel, studentsLabel } from "@/features/booking/booking-messages";
import type { MyMenuBooking } from "@/features/booking/bookings-query";
import { SummaryLines, type SummaryLine } from "@/features/booking/SummaryLines";
import { formatCents } from "@/intl/amounts";

function guestLines(booking: MyMenuBooking): SummaryLine[] {
  const { guests } = booking.detail;
  const counters = [
    { key: "students", label: studentsLabel, count: guests.students },
    { key: "staff", label: staffLabel, count: guests.staff },
    { key: "externals", label: externalsLabel, count: guests.externals },
  ];
  return counters
    .filter((counter) => counter.count > 0)
    .map((counter) => ({
      key: counter.key,
      label: <FormattedMessage {...counter.label} />,
      value: <FormattedNumber value={counter.count} />,
    }));
}

/** What the account's booking holds: each kind of people as stored, the observation, the amount to pay. */
export function BookingDetails({ booking, foot }: { booking: MyMenuBooking; foot: ReactNode }) {
  const lines = guestLines(booking);
  if (booking.observation !== "") {
    lines.push({
      key: "observation",
      label: (
        <FormattedMessage
          id="booking.details.observation"
          defaultMessage="Observation"
          description="ligne de l'observation d'une réservation"
        />
      ),
      value: booking.observation,
    });
  }
  lines.push({
    key: "total",
    label: (
      <FormattedMessage
        id="booking.details.total"
        defaultMessage="À régler sur place"
        description="ligne du montant d'une réservation, payé au restaurant"
      />
    ),
    value: formatCents(booking.total),
    total: true,
  });
  return (
    <SummaryLines
      title={
        <FormattedMessage
          id="booking.details.title"
          defaultMessage="Vous avez réservé"
          description="titre de la réservation du compte, sur la page du service"
        />
      }
      lines={lines}
      foot={foot}
    />
  );
}
