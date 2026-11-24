import { FormattedMessage, FormattedNumber } from "react-intl";

import { externalsLabel, staffLabel, studentsLabel } from "@/features/booking/booking-messages";
import type { MyBooking } from "@/features/booking/bookings-query";
import { SummaryLines, type SummaryLine } from "@/features/booking/SummaryLines";
import { formatCents, seatsText } from "@/intl/amounts";

function guestLines(booking: MyBooking): SummaryLine[] {
  if (booking.detail.mode !== "menu") return [];
  const { guests, seats } = booking.detail;
  if (guests === null) {
    return [
      {
        key: "seats",
        label: (
          <FormattedMessage
            id="booking.details.seats"
            defaultMessage="Couverts"
            description="ligne d'une réservation qui n'a que son nombre de couverts"
          />
        ),
        value: <FormattedNumber value={seats} />,
      },
    ];
  }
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

/** What the account's booking holds, read-only: each kind of people, the observation, the total. */
export function BookingDetails({ booking }: { booking: MyBooking }) {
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
  if (booking.detail.mode === "menu") {
    lines.push({
      key: "total",
      label: (
        <FormattedMessage
          id="booking.details.total"
          defaultMessage="Total"
          description="ligne du total d'une réservation"
        />
      ),
      value: booking.total === null ? seatsText(booking.detail.seats) : formatCents(booking.total),
      total: true,
    });
  }
  return (
    <SummaryLines
      title={
        <FormattedMessage
          id="booking.details.title"
          defaultMessage="Votre réservation"
          description="titre du rappel de la réservation du compte sur un service"
        />
      }
      lines={lines}
    />
  );
}
