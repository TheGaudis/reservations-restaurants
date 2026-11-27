import { Link } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { accentOf } from "@/features/restaurants/accent";
import { DaySummary } from "@/features/staff/PlannedDateRow";
import type { StaffListDay } from "@/features/staff/staff-service-query";
import { formatLongDate } from "@/intl/dates";

import styles from "@/features/staff/NextServiceCard.module.css";

const nextText = defineMessage({
  id: "staff.planning.next",
  defaultMessage: "Prochain service",
  description: "surtitre de la carte du prochain service publié, en haut du planning de l'équipe",
});
const nextFollowedText = defineMessage({
  id: "staff.planning.next.followed",
  defaultMessage: "Prochain jour suivi",
  description:
    "surtitre de la carte en haut du planning de l'équipe quand le prochain service est un jour que le compte suit",
});

interface NextServiceCardProps {
  /** The next published day: the first one the account follows, else the first one. */
  day: StaffListDay;
  restaurantName: string;
}

/** The next service, pinned above the planning: its date, its restaurant and how full it is, as one link to its page. */
export function NextServiceCard({ day, restaurantName }: NextServiceCardProps) {
  const intl = useIntl();
  return (
    <Link
      to="/staff/$restaurant/$date"
      params={{ restaurant: day.restaurant, date: day.date }}
      className={styles["card"]}
      data-accent={accentOf(day.restaurant)}
    >
      <span className={`kicker ${styles["kicker"]}`}>
        {intl.formatMessage(day.following ? nextFollowedText : nextText)}
      </span>
      <span className={styles["date"]}>{formatLongDate(day.date)}</span>
      <span className={styles["line"]}>
        <span className={styles["restaurant"]}>{restaurantName}</span>
        <span className={styles["summary"]}>
          <DaySummary day={day} past={false} />
        </span>
      </span>
    </Link>
  );
}
