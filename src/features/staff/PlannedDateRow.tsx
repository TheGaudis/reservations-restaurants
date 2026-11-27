import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { dayOfMonth } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import { dayState, restaurantsToAdd, type PlannedDate } from "@/features/staff/browse";
import type { DayFilters } from "@/features/staff/next-service";
import { SeatsPill } from "@/features/staff/SeatsPill";
import { dayLinkName } from "@/features/staff/staff-messages";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { formatLongDate, formatShortWeekday } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";

import styles from "@/features/staff/PlannedDateRow.module.css";

const followedText = defineMessage({
  id: "staff.planning.followed",
  defaultMessage: "Suivi",
  description: "marque d'un jour que le compte suit, dans le planning de l'équipe",
});
const draftText = defineMessage({
  id: "staff.planning.draft",
  defaultMessage: "Brouillon",
  description: "marque d'un jour en brouillon dans le planning de l'équipe",
});
const cancelledText = defineMessage({
  id: "staff.planning.cancelled",
  defaultMessage: "Annulé",
  description: "marque d'un service annulé dans le planning de l'équipe",
});
const takeawayDraftText = defineMessage<{ items: number }>({
  id: "staff.planning.takeaway",
  defaultMessage: "À emporter · {items, plural, =0 {aucun plat} one {# plat} other {# plats}}",
  description:
    "brouillon d'un jour de plats à emporter dans le planning de l'équipe, avec son nombre de plats",
});
const takeawayText = defineMessage<{ orders: number }>({
  id: "staff.planning.takeaway.orders",
  defaultMessage:
    "À emporter · {orders, plural, =0 {aucune commande} one {# commande} other {# commandes}}",
  description:
    "jour publié de plats à emporter dans le planning de l'équipe, avec son nombre de commandes en cours",
});
const noMenuText = defineMessage({
  id: "staff.planning.noMenu",
  defaultMessage: "Sur place · menu à écrire",
  description: "brouillon d'un jour à menu sans menu, dans le planning de l'équipe",
});
const menuDraftText = defineMessage<{ capacity: number }>({
  id: "staff.planning.menuDraft",
  defaultMessage: "Sur place · {capacity, number} couverts",
  description: "brouillon d'un jour à menu prêt, dans le planning de l'équipe",
});
const bookedText = defineMessage<{ booked: number; capacity: number }>({
  id: "staff.planning.booked",
  defaultMessage:
    "{booked, number} / {capacity, number} {booked, plural, one {réservé} other {réservés}}",
  description:
    "couverts réservés d'un service passé ou annulé (barrés), dans le planning de l'équipe, sans la pastille de remplissage",
});
const nothingText = defineMessage({
  id: "staff.planning.nothing",
  defaultMessage: "Rien de prévu",
  description: "jour de semaine sans service dans le planning de l'équipe",
});
const createText = defineMessage({
  id: "staff.planning.create",
  defaultMessage: "Créer",
  description:
    "lien d'un jour sans service du planning de l'équipe vers la création d'un brouillon",
});
const createLabel = defineMessage<{ date: string }>({
  id: "staff.planning.create.label",
  defaultMessage: "Créer un jour le {date}",
  description: "nom accessible du lien « Créer » d'un jour sans service du planning de l'équipe",
});
const addText = defineMessage<{ restaurant: string }>({
  id: "staff.planning.addRestaurant",
  defaultMessage: "+ {restaurant}",
  description:
    "lien discret sous les jours d'une date du planning de l'équipe : crée un jour de l'autre restaurant à la même date",
});
const addLabel = defineMessage<{ restaurant: string; date: string }>({
  id: "staff.planning.addRestaurant.label",
  defaultMessage: "Créer un jour {restaurant} le {date}",
  description:
    "nom accessible du lien « + restaurant » d'une date du planning de l'équipe (« Créer un jour Aristide le mardi 6 octobre 2026 »)",
});
const todayText = defineMessage({
  id: "staff.planning.today",
  defaultMessage: "Aujourd'hui",
  description: "repère du jour même dans le planning de l'équipe",
});

interface DaySummaryProps {
  day: StaffListDay;
  /** Over: its seats in words, without the pill that warns of a full day. */
  past: boolean;
}

/** How full a day is, or what it still needs: its seats booked, its orders, or the state of its draft. */
export function DaySummary({ day, past }: DaySummaryProps) {
  const intl = useIntl();
  const state = dayState(day);
  const { detail } = day;
  if (detail.mode === "items") {
    return state === "draft"
      ? intl.formatMessage(takeawayDraftText, { items: detail.items.length })
      : intl.formatMessage(takeawayText, { orders: detail.orders });
  }
  if (state === "cancelled" || (state === "open" && past)) {
    return intl.formatMessage(bookedText, {
      booked: detail.seatsBooked,
      capacity: detail.capacity,
    });
  }
  if (state === "open") {
    return <SeatsPill capacity={detail.capacity} seatsBooked={detail.seatsBooked} />;
  }
  if (detail.menu === "") return intl.formatMessage(noMenuText);
  return intl.formatMessage(menuDraftText, { capacity: detail.capacity });
}

interface DayEntryProps {
  day: StaffListDay;
  restaurant: string;
  /** Over: its seats in words, without the pill that warns of a full day. */
  past: boolean;
}

/** A day of one restaurant: a card leading to its staff page, in its restaurant's colour. */
function DayEntry({ day, restaurant, past }: DayEntryProps) {
  const intl = useIntl();
  const extra = [day.theme, day.openerName ?? ""].filter((text) => text !== "").join(" · ");
  return (
    <Link
      to="/staff/$restaurant/$date"
      params={{ restaurant: day.restaurant, date: day.date }}
      className={styles["entry"]}
      data-accent={accentOf(day.restaurant)}
      data-status={day.status}
      aria-label={dayLinkName(intl, day, restaurant)}
    >
      <span className={styles["restaurant"]}>{restaurant}</span>
      <span className={styles["marks"]}>
        {day.status === "draft" ? (
          <span className={styles["mark"]} data-mark="draft">
            {intl.formatMessage(draftText)}
          </span>
        ) : null}
        {day.status === "cancelled" ? (
          <span className={styles["mark"]} data-mark="cancelled">
            {intl.formatMessage(cancelledText)}
          </span>
        ) : null}
        {day.following ? (
          <span className={styles["mark"]} data-mark="followed">
            {intl.formatMessage(followedText)}
          </span>
        ) : null}
      </span>
      <span className={styles["summary"]}>
        <DaySummary day={day} past={past} />
      </span>
      {extra === "" ? null : <span className={styles["extra"]}>{extra}</span>}
    </Link>
  );
}

interface PlannedDateRowProps {
  planned: PlannedDate<StaffListDay>;
  restaurants: readonly Restaurant[];
  today: IsoDate;
  /** The filters of the planning: the restaurant of the « Créer » link, and which restaurants can be added. */
  filters: DayFilters;
  /** The date picked in the month calendar. */
  selected?: boolean | undefined;
}

/** One date: its weekday and number, then its days, or « Rien de prévu » and a way to create one. */
export function PlannedDateRow({
  planned,
  restaurants,
  today,
  filters,
  selected,
}: PlannedDateRowProps) {
  const intl = useIntl();
  const { date } = planned;
  const nameOf = (slug: string) =>
    restaurants.find((restaurant) => restaurant.slug === slug)?.name ?? slug;
  const toAdd = restaurantsToAdd(
    planned,
    restaurants.map((restaurant) => restaurant.slug),
    filters,
    today,
  );
  return (
    <li
      id={`day-${date}`}
      className={styles["row"]}
      data-past={date < today || undefined}
      data-today={date === today || undefined}
      aria-current={selected === true ? "date" : undefined}
      data-empty={planned.days.length === 0 || undefined}
    >
      <span className={styles["date"]}>
        <span className="visually-hidden">{formatLongDate(date)}</span>
        <span className={styles["weekday"]} aria-hidden="true">
          {formatShortWeekday(date)}
        </span>
        <span className={styles["number"]} aria-hidden="true">
          {dayOfMonth(date)}
        </span>
        {date === today ? (
          <span className="visually-hidden">{intl.formatMessage(todayText)}</span>
        ) : null}
      </span>
      {planned.days.length === 0 ? (
        <span className={styles["nothing"]}>
          <span>{intl.formatMessage(nothingText)}</span>
          {date < today ? null : (
            <ButtonLink
              to="/staff/open"
              search={{ restaurant: filters.at, date }}
              size="small"
              variant="ghost"
              aria-label={intl.formatMessage(createLabel, { date: formatLongDate(date) })}
            >
              {intl.formatMessage(createText)}
            </ButtonLink>
          )}
        </span>
      ) : (
        <span className={styles["entries"]}>
          {planned.days.map((day) => (
            <DayEntry
              key={day.id}
              day={day}
              restaurant={nameOf(day.restaurant)}
              past={date < today}
            />
          ))}
          {toAdd.length === 0 ? null : (
            <span className={styles["add"]}>
              {toAdd.map((slug) => (
                <Link
                  key={slug}
                  to="/staff/open"
                  search={{ restaurant: slug, date }}
                  className={styles["addLink"]}
                  data-accent={accentOf(slug)}
                  aria-label={intl.formatMessage(addLabel, {
                    restaurant: nameOf(slug),
                    date: formatLongDate(date),
                  })}
                >
                  {intl.formatMessage(addText, { restaurant: nameOf(slug) })}
                </Link>
              ))}
            </span>
          )}
        </span>
      )}
    </li>
  );
}
