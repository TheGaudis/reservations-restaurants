// Accessible name of a calendar day. `ui/calendar/CalendarGrid` shows it as is.
import { defineMessage } from "react-intl";
import type { MessageDescriptor } from "react-intl";

import type { CapacityClass } from "@/domain/capacity";
import type { IsoDate } from "@/domain/paris";
import { formatLongDate } from "@/intl/dates";
import { intl } from "@/intl/intl";

/** Gauge state of a day. */
const statusMessages: Record<CapacityClass, MessageDescriptor> = {
  available: defineMessage({
    id: "public.calendar.day.available",
    defaultMessage: "places disponibles",
    description: "état d'un jour dans l'aria-label d'une case du calendrier (CAL_STATUS_WORD)",
  }),
  almostFull: defineMessage({
    id: "public.calendar.day.almostFull",
    defaultMessage: "bientôt complet",
    description: "état d'un jour dans l'aria-label d'une case du calendrier (CAL_STATUS_WORD)",
  }),
  full: defineMessage({
    id: "public.calendar.day.full",
    defaultMessage: "complet",
    description: "état d'un jour dans l'aria-label d'une case du calendrier (CAL_STATUS_WORD)",
  }),
};

const noServiceText = defineMessage({
  id: "public.calendar.day.noService",
  defaultMessage: "aucun service",
  description: "jour sans service dans l'aria-label d'une case du calendrier",
});

const pastText = defineMessage({
  id: "public.calendar.day.past",
  defaultMessage: "passé",
  description: "suffixe de l'aria-label d'un jour passé",
});

const ordersClosedText = defineMessage({
  id: "public.calendar.day.closed",
  defaultMessage: "réservations closes",
  description: "suffixe de l'aria-label d'un jour dont l'heure limite de réservation est passée",
});

const partText = defineMessage<{ text: string; part: string }>({
  id: "public.calendar.day.part",
  defaultMessage: "{text}, {part}",
  description:
    "une partie de l'aria-label d'une case ajoutée après une virgule (« {date}, {état}[, passé] »)",
});

export interface CalendarDayState {
  /** Gauge state of the day; `null`: no service. */
  status: CapacityClass | null;
  /** Before today in Paris. */
  past: boolean;
  /** Day whose service is past its closing time. */
  ordersClosed?: boolean | undefined;
}

/**
 * « {date longue}, {état}[, passé] » with « 1er », e.g. « jeudi 1er octobre 2026, places
 * disponibles, passé ». A day that is not past and whose service is past its closing
 * time ends with « , réservations closes ». A past day says « passé » only.
 */
export function calendarDayLabel(iso: IsoDate, day: CalendarDayState): string {
  const status: MessageDescriptor =
    day.status === null ? noServiceText : statusMessages[day.status];
  const label = intl.formatMessage(partText, {
    text: formatLongDate(iso),
    part: intl.formatMessage(status),
  });
  let suffix: MessageDescriptor | null = null;
  if (day.past) suffix = pastText;
  else if (day.ordersClosed === true) suffix = ordersClosedText;
  if (suffix === null) return label;
  return intl.formatMessage(partText, { text: label, part: intl.formatMessage(suffix) });
}
