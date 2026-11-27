import { defineMessage, useIntl } from "react-intl";

import { mondayOf } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import type { PlanningView } from "@/features/staff/browse";
import { SegmentedLinks, SegmentLink } from "@/ui/toggle/SegmentedLinks";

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
  return (
    <SegmentedLinks aria-label={intl.formatMessage(viewLabel)} size="small">
      <ViewLink view="list" current={view === "list"} position={position}>
        {intl.formatMessage(listText)}
      </ViewLink>
      <ViewLink view="month" current={view === "month"} position={position}>
        {intl.formatMessage(monthText)}
      </ViewLink>
    </SegmentedLinks>
  );
}

interface ViewLinkProps {
  view: PlanningView;
  current: boolean;
  position: IsoDate | undefined;
  children: string;
}

function ViewLink({ view, current, position, children }: ViewLinkProps) {
  return (
    <SegmentLink
      to="/staff"
      search={(previous) => ({
        ...previous,
        view: view === "month" ? "month" : undefined,
        from: view === "list" && position !== undefined ? mondayOf(position) : undefined,
        to: undefined,
        on: view === "month" ? position : undefined,
      })}
      replace
      current={current}
    >
      {children}
    </SegmentLink>
  );
}
