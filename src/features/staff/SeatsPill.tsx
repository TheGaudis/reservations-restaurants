import { FormattedMessage } from "react-intl";

import { capacityClass, freePercent } from "@/domain/capacity";
import { CapacityPill } from "@/ui/feedback/CapacityPill";

interface SeatsPillProps {
  capacity: number;
  seatsBooked: number;
}

/** Fill level of a menu service as the staff read it: the seats booked, where the public gauge counts those left. */
export function SeatsPill({ capacity, seatsBooked }: SeatsPillProps) {
  return (
    <CapacityPill
      percent={freePercent(capacity, seatsBooked)}
      state={capacityClass(capacity, seatsBooked)}
    >
      <FormattedMessage
        id="staff.service.seats"
        defaultMessage="{booked, number} / {capacity, number} {booked, plural, one {réservé} other {réservés}}"
        description="jauge d'un service à menu côté équipe : couverts réservés sur la capacité (« 22 / 30 réservés »)"
        values={{ booked: seatsBooked, capacity }}
      />
    </CapacityPill>
  );
}
