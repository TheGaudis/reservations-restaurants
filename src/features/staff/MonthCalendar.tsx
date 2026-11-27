import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import {
  addDays,
  addMonthsClamped,
  dayOfMonth,
  firstOfMonth,
  isSameMonth,
  mondayOf,
  utcTime,
} from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import {
  dayState,
  monthRange,
  plannedDates,
  plannedWeeks,
  type PlannedDate,
} from "@/features/staff/browse";
import type { DayFilters } from "@/features/staff/next-service";
import { PlannedDateRow } from "@/features/staff/PlannedDateRow";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { formatDayLongMonth, formatLongDate, formatMonthLabel } from "@/intl/dates";
import { intl as appIntl } from "@/intl/intl";
import { ChevronNextIcon, ChevronPrevIcon } from "@/ui/icons";

import styles from "@/features/staff/MonthCalendar.module.css";

const previousLabel = defineMessage({
  id: "staff.month.previous",
  defaultMessage: "Mois précédent",
  description: "nom accessible du lien vers le mois précédent du calendrier de l'équipe",
});
const nextLabel = defineMessage({
  id: "staff.month.next",
  defaultMessage: "Mois suivant",
  description: "nom accessible du lien vers le mois suivant du calendrier de l'équipe",
});
const todayText = defineMessage({
  id: "staff.month.today",
  defaultMessage: "Aujourd'hui",
  description: "lien du calendrier de l'équipe vers le mois et le jour en cours",
});
const chipText = defineMessage<{ state: string; booked: number; capacity: number }>({
  id: "staff.month.chip",
  defaultMessage:
    "{state, select, draft {Brouillon} cancelled {Annulé} takeaway {Emporter} other {{booked, number}/{capacity, number}}}",
  description:
    "texte court d'un jour dans une case du calendrier de l'équipe (« 22/30 », « Emporter » pour des plats à emporter, « Brouillon », « Annulé ») ; doit tenir dans une case étroite",
});
const partLabel = defineMessage<{
  restaurant: string;
  state: string;
  booked: number;
  capacity: number;
  orders: number;
  followed: string;
}>({
  id: "staff.month.part",
  defaultMessage:
    "{restaurant} {state, select, draft {brouillon} cancelled {annulé} takeaway {à emporter, {orders, plural, =0 {aucune commande} one {# commande} other {# commandes}}} other {{booked, number} / {capacity, number} réservés}}{followed, select, yes {, suivi par vous} other {}}",
  description: "partie du nom accessible d'une case du calendrier de l'équipe, pour un restaurant",
});
const cellLabel = defineMessage<{ date: string; parts: string; count: number }>({
  id: "staff.month.cell",
  defaultMessage: "{date} : {count, plural, =0 {rien de prévu} other {{parts}}}",
  description: "nom accessible d'une case du calendrier de l'équipe : la date puis ses jours",
});
const agendaTitle = defineMessage<{ monday: string }>({
  id: "staff.month.agenda",
  defaultMessage: "Semaine du {monday}",
  description: "titre de la semaine du jour choisi, sous le calendrier de l'équipe",
});
const legendDraft = defineMessage({
  id: "staff.month.legend.draft",
  defaultMessage: "Brouillon",
  description: "légende du calendrier de l'équipe : trait pointillé d'un brouillon",
});
const legendCancelled = defineMessage({
  id: "staff.month.legend.cancelled",
  defaultMessage: "Annulé",
  description: "légende du calendrier de l'équipe : trait hachuré d'un jour annulé",
});
const legendFollowed = defineMessage({
  id: "staff.month.legend.followed",
  defaultMessage: "Suivi",
  description: "légende du calendrier de l'équipe : cercle d'un jour suivi",
});

// « lun. mar. … », Monday first.
const WEEKDAYS = Array.from({ length: 7 }, (_, index) => {
  const iso = addDays("2026-10-05", index);
  return { iso, initial: appIntl.formatDate(utcTime(iso), { weekday: "short", timeZone: "UTC" }) };
});

interface MonthCalendarProps {
  days: readonly StaffListDay[];
  restaurants: readonly Restaurant[];
  filters: DayFilters;
  today: IsoDate;
  /** The picked date; its month is shown. */
  on: IsoDate;
}

/**
 * The month of `on` as a grid of marks, then the week of `on` in full, then the legend. Tapping a date picks it. On a
 * phone the picked date comes first under the grid; on a wide screen the week sits beside the grid, in date order.
 */
export function MonthCalendar({ days, restaurants, filters, today, on }: MonthCalendarProps) {
  const intl = useIntl();
  const order = restaurants.map((restaurant) => restaurant.slug);
  const dates = plannedDates(days, filters, monthRange(on), order);
  const monday = mondayOf(on);
  const [week] = plannedWeeks(days, filters, { from: monday, to: addDays(monday, 6) }, order, on);
  const monthOf = (months: number) => {
    const first = firstOfMonth(addMonthsClamped(on, months));
    return isSameMonth(first, today) ? today : first;
  };
  return (
    <div className={styles["layout"]}>
      <div className={styles["calendar"]}>
        <div className={styles["header"]}>
          <Link
            to="/staff"
            search={(previous) => ({ ...previous, on: monthOf(-1) })}
            resetScroll={false}
            className={styles["arrow"]}
            aria-label={intl.formatMessage(previousLabel)}
          >
            <ChevronPrevIcon />
          </Link>
          <h2 className={styles["month"]}>{formatMonthLabel(on)}</h2>
          <Link
            to="/staff"
            search={(previous) => ({ ...previous, on: monthOf(1) })}
            resetScroll={false}
            className={styles["arrow"]}
            aria-label={intl.formatMessage(nextLabel)}
          >
            <ChevronNextIcon />
          </Link>
          <Link
            to="/staff"
            search={(previous) => ({ ...previous, on: undefined })}
            resetScroll={false}
            className={styles["today"]}
          >
            {intl.formatMessage(todayText)}
          </Link>
        </div>
        <div className={styles["grid"]}>
          {WEEKDAYS.map((weekday) => (
            <span key={weekday.iso} className={styles["weekday"]} aria-hidden="true">
              {weekday.initial}
            </span>
          ))}
          {dates.map((planned) => (
            <Cell
              key={planned.date}
              planned={planned}
              restaurants={restaurants}
              today={today}
              on={on}
            />
          ))}
        </div>
      </div>
      <section className={styles["agenda"]} aria-labelledby="month-agenda">
        <h2 id="month-agenda" className={styles["agendaTitle"]}>
          {intl.formatMessage(agendaTitle, { monday: formatDayLongMonth(monday) })}
        </h2>
        {week === undefined ? null : (
          <ul className={styles["dates"]}>
            {week.dates.map((planned) => (
              <PlannedDateRow
                key={planned.date}
                planned={planned}
                restaurants={restaurants}
                today={today}
                filters={filters}
                selected={planned.date === on}
              />
            ))}
          </ul>
        )}
      </section>
      <Legend restaurants={restaurants} />
    </div>
  );
}

interface CellProps {
  planned: PlannedDate<StaffListDay>;
  restaurants: readonly Restaurant[];
  today: IsoDate;
  on: IsoDate;
}

/** A date of the grid: one mark per restaurant open, in their order. Tapping it picks it; its days open from the week. */
function Cell({ planned, restaurants, today, on }: CellProps) {
  const intl = useIntl();
  const { date, days } = planned;
  const nameOf = (slug: string) =>
    restaurants.find((restaurant) => restaurant.slug === slug)?.name ?? slug;
  const counts = (day: StaffListDay) =>
    day.detail.mode === "menu"
      ? { booked: day.detail.seatsBooked, capacity: day.detail.capacity, orders: 0 }
      : { booked: 0, capacity: 0, orders: day.detail.orders };
  const label = intl.formatMessage(cellLabel, {
    date: formatLongDate(date),
    count: days.length,
    parts: days
      .map((day) =>
        intl.formatMessage(partLabel, {
          restaurant: nameOf(day.restaurant),
          state: dayState(day),
          ...counts(day),
          followed: day.following ? "yes" : "no",
        }),
      )
      .join(" ; "),
  });
  return (
    <Link
      to="/staff"
      search={(previous) => ({ ...previous, on: date === today ? undefined : date })}
      resetScroll={false}
      className={styles["cell"]}
      aria-label={label}
      data-past={date < today || undefined}
      data-today={date === today || undefined}
      data-outside={!isSameMonth(date, on) || undefined}
      data-followed={days.some((day) => day.following) || undefined}
      data-weekend={planned.weekend || undefined}
    >
      <span className={styles["number"]}>{dayOfMonth(date)}</span>
      <span className={styles["chips"]}>
        {days.map((day) => (
          <span
            key={day.id}
            className={styles["chip"]}
            data-accent={accentOf(day.restaurant)}
            data-status={day.status}
          >
            <span className={styles["chipText"]}>
              {intl.formatMessage(chipText, { state: dayState(day), ...counts(day) })}
            </span>
          </span>
        ))}
      </span>
    </Link>
  );
}

/** What the colours and lines of the cells mean. */
function Legend({ restaurants }: { restaurants: readonly Restaurant[] }) {
  const intl = useIntl();
  return (
    <ul className={styles["legend"]}>
      {restaurants.map((restaurant) => (
        <li key={restaurant.slug} data-accent={accentOf(restaurant.slug)}>
          <span className={styles["sample"]} data-status="open" aria-hidden="true" />
          {restaurant.name}
        </li>
      ))}
      <li>
        <span className={styles["sample"]} data-status="draft" aria-hidden="true" />
        {intl.formatMessage(legendDraft)}
      </li>
      <li>
        <span className={styles["sample"]} data-status="cancelled" aria-hidden="true" />
        {intl.formatMessage(legendCancelled)}
      </li>
      <li>
        <span className={styles["ring"]} aria-hidden="true" />
        {intl.formatMessage(legendFollowed)}
      </li>
    </ul>
  );
}
