import { useNavigate } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";

import { mondayOf } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import type { PlanningView } from "@/features/staff/browse";
import { ViewToggle } from "@/ui/toggle/ViewToggle";

import styles from "@/features/staff/StaffDays.module.css";

const viewLabel = defineMessage({
  id: "staff.planning.view",
  defaultMessage: "Affichage du planning",
  description: "nom accessible du choix entre la liste par semaine et le calendrier du mois",
});
const listText = defineMessage({
  id: "staff.planning.view.list",
  defaultMessage: "Liste",
  description: "choix d'affichage du planning de l'équipe : les jours semaine après semaine",
});
const monthText = defineMessage({
  id: "staff.planning.view.month",
  defaultMessage: "Mois",
  description: "choix d'affichage du planning de l'équipe : le calendrier d'un mois",
});

interface PlanningViewToggleProps {
  view: PlanningView;
  /** Where the view stands: the first Monday of the list, or the date picked in the month; absent, today. */
  position: IsoDate | undefined;
}

/** « Liste » or « Mois », kept in the URL. The other view opens where this one stands. */
export function PlanningViewToggle({ view, position }: PlanningViewToggleProps) {
  const intl = useIntl();
  const navigate = useNavigate();
  return (
    <ViewToggle
      aria-label={intl.formatMessage(viewLabel)}
      size="small"
      className={styles["filter"]}
      items={[
        { value: "list" as const, label: intl.formatMessage(listText) },
        { value: "month" as const, label: intl.formatMessage(monthText) },
      ]}
      value={view}
      onValueChange={(next) => {
        void navigate({
          to: "/staff/planning",
          search: (previous) => ({
            ...previous,
            view: next === "month" ? "month" : undefined,
            from: next === "list" && position !== undefined ? mondayOf(position) : undefined,
            to: undefined,
            on: next === "month" ? position : undefined,
          }),
          replace: true,
        });
      }}
    />
  );
}
