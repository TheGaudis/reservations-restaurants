import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { defineMessage, useIntl } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import type { Restaurant } from "@/features/restaurants/restaurant-query";
import type { PinnedDays as Pinned } from "@/features/staff/next-service";
import { DaySummary } from "@/features/staff/PlannedDateRow";
import { dayLinkName } from "@/features/staff/staff-messages";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { formatLongDate } from "@/intl/dates";

import styles from "@/features/staff/PinnedDays.module.css";

const nextText = defineMessage<{ count: number }>({
  id: "staff.planning.next",
  defaultMessage: "{count, plural, one {Prochain service} other {Prochains services}}",
  description:
    "surtitre de la carte du prochain service publié, en haut du planning de l'équipe ; au pluriel quand les deux restaurants ouvrent ce jour-là",
});
const nextLabel = defineMessage<{ day: string }>({
  id: "staff.planning.next.label",
  defaultMessage: "Prochain service : {day}",
  description:
    "nom accessible d'un lien de la carte du prochain service, en haut du planning de l'équipe ; {day} : « mardi 6 octobre 2026, Aristide : 3 / 30 réservés »",
});
const followedNextText = defineMessage({
  id: "staff.planning.next.followed",
  defaultMessage: "Votre prochain jour suivi",
  description:
    "surtitre de la petite carte, en haut du planning de l'équipe, du premier jour publié que le compte suit, quand il vient après le prochain service",
});
const followedNextLabel = defineMessage<{ day: string }>({
  id: "staff.planning.next.followed.label",
  defaultMessage: "Votre prochain jour suivi : {day}",
  description:
    "nom accessible de la petite carte du prochain jour suivi, en haut du planning de l'équipe ; {day} : « jeudi 8 octobre 2026, Aristide : 3 / 30 réservés, suivi par vous »",
});
const followedText = defineMessage({
  id: "staff.planning.next.mark",
  defaultMessage: "Suivi",
  description: "marque, sur la carte du prochain service, d'un jour que le compte suit",
});

function nameOf(restaurants: readonly Restaurant[], slug: string): string {
  return restaurants.find((restaurant) => restaurant.slug === slug)?.name ?? slug;
}

interface NextServiceCardProps {
  /** The published days of the soonest date: one, or both restaurants in their order. */
  days: readonly [StaffListDay, ...StaffListDay[]];
  restaurants: readonly Restaurant[];
}

/**
 * The next service, pinned above the planning: its date, then each restaurant open that date with how full it is,
 * each a link to its page. With one restaurant, the whole card is the link.
 */
function NextServiceCard({ days, restaurants }: NextServiceCardProps) {
  const intl = useIntl();
  const kickerId = useId();
  const [first] = days;
  return (
    <section
      className={styles["card"]}
      aria-labelledby={kickerId}
      data-count={days.length}
      data-accent={days.length === 1 ? accentOf(first.restaurant) : undefined}
    >
      <p id={kickerId} className={`kicker ${styles["kicker"]}`}>
        {intl.formatMessage(nextText, { count: days.length })}
      </p>
      <p className={styles["date"]}>{formatLongDate(first.date)}</p>
      <ul className={styles["lines"]}>
        {days.map((day) => (
          <li key={day.id}>
            <Link
              to="/staff/$restaurant/$date"
              params={{ restaurant: day.restaurant, date: day.date }}
              className={styles["line"]}
              data-accent={accentOf(day.restaurant)}
              aria-label={intl.formatMessage(nextLabel, {
                day: dayLinkName(intl, day, nameOf(restaurants, day.restaurant)),
              })}
            >
              <span className={styles["restaurant"]}>{nameOf(restaurants, day.restaurant)}</span>
              {day.following ? (
                <span className={styles["mark"]}>{intl.formatMessage(followedText)}</span>
              ) : null}
              <span className={styles["summary"]}>
                <DaySummary day={day} past={false} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface FollowedDayCardProps {
  day: StaffListDay;
  restaurants: readonly Restaurant[];
}

/** The first day the account follows, when it comes after the next service: smaller, beside it or under it. */
function FollowedDayCard({ day, restaurants }: FollowedDayCardProps) {
  const intl = useIntl();
  const restaurant = nameOf(restaurants, day.restaurant);
  return (
    <Link
      to="/staff/$restaurant/$date"
      params={{ restaurant: day.restaurant, date: day.date }}
      className={styles["followed"]}
      data-accent={accentOf(day.restaurant)}
      aria-label={intl.formatMessage(followedNextLabel, {
        day: dayLinkName(intl, day, restaurant),
      })}
    >
      <span className={`kicker ${styles["kicker"]}`}>{intl.formatMessage(followedNextText)}</span>
      <span className={styles["smallDate"]}>{formatLongDate(day.date)}</span>
      <span className={styles["restaurant"]}>{restaurant}</span>
      <span className={styles["summary"]}>
        <DaySummary day={day} past={false} />
      </span>
    </Link>
  );
}

interface PinnedDaysProps {
  pinned: Pinned<StaffListDay>;
  restaurants: readonly Restaurant[];
}

/**
 * Above the planning: the next service, and the next day the account follows when it comes later, side by side when
 * they fit. Nothing when no published day is coming.
 */
export function PinnedDays({ pinned, restaurants }: PinnedDaysProps) {
  const [next, ...alsoNext] = pinned.next;
  if (next === undefined) return null;
  return (
    <div className={styles["pinned"]}>
      <NextServiceCard days={[next, ...alsoNext]} restaurants={restaurants} />
      {pinned.followed === undefined ? null : (
        <FollowedDayCard day={pinned.followed} restaurants={restaurants} />
      )}
    </div>
  );
}
