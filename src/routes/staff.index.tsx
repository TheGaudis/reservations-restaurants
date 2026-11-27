import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { defineMessage, useIntl } from "react-intl";
import * as v from "valibot";

import { isIsoDate } from "@/domain/dates";
import { parisDate, type IsoDate } from "@/domain/paris";
import { restaurantsQuery } from "@/features/restaurants/restaurant-query";
import { PagePending } from "@/features/shell/PagePending";
import {
  monthRange,
  weeksRange,
  type PlanningView,
  type WeeksSearch,
} from "@/features/staff/browse";
import { DayFilterBar } from "@/features/staff/DayFilterBar";
import { MonthCalendar } from "@/features/staff/MonthCalendar";
import { knownFilters, nextService } from "@/features/staff/next-service";
import { NextServiceCard } from "@/features/staff/NextServiceCard";
import { PlanningList } from "@/features/staff/PlanningList";
import { PlanningViewToggle } from "@/features/staff/PlanningViewToggle";
import { loadStaffDays, staffDaysQuery } from "@/features/staff/staff-service-query";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { Panel, PanelTitle } from "@/ui/layout/Panel";

import styles from "@/routes/-planning.module.css";

const isoDate = v.fallback(v.optional(v.pipe(v.string(), v.check(isIsoDate))), undefined);

// Where the planning stands: `from` and `to` widen the weeks of the list, `on` is the date picked in the month (absent:
// today). A damaged value falls back to the default.
const PlanningSearch = v.object({ from: isoDate, to: isoDate, on: isoDate });

const planningTitle = defineMessage({
  id: "staff.planning.title",
  defaultMessage: "Planning",
  description:
    "titre du planning des jours de l'équipe, en liste par semaine ou en calendrier du mois",
});
const newDayText = defineMessage({
  id: "staff.planning.newDay",
  defaultMessage: "Nouveau jour",
  description:
    "bouton sur la ligne du titre du planning de l'équipe : ouvre le formulaire qui crée un jour, en brouillon",
});

/** The range the page reads, the same in the loader and the component. */
function rangeOf(
  view: PlanningView | undefined,
  search: WeeksSearch & { on?: IsoDate | undefined },
  today: IsoDate,
) {
  return view === "month" ? monthRange(search.on ?? today) : weeksRange(search, today);
}

// The home of the staff area: the next service pinned on top, then every day of both restaurants, drafts included, as
// whole weeks (the default) or as a month calendar, under the filters.
export const Route = createFileRoute("/staff/")({
  validateSearch: PlanningSearch,
  loaderDeps: ({ search }) => ({
    view: search.view,
    from: search.from,
    to: search.to,
    on: search.on,
  }),
  loader: async ({ context, deps }) => {
    const today = parisDate(Date.now());
    const range = rangeOf(deps.view, deps, today);
    await Promise.all([
      context.queryClient.ensureQueryData(restaurantsQuery),
      loadStaffDays(context.queryClient, range.from, range.to),
      // The coming days, for the next service.
      loadStaffDays(context.queryClient, today),
    ]);
    return { today };
  },
  pendingComponent: PagePending,
  component: PlanningPage,
});

function PlanningPage() {
  const intl = useIntl();
  const { today } = Route.useLoaderData();
  const search = Route.useSearch();
  const view = search.view ?? "list";
  const range = rangeOf(view, search, today);
  const { data: restaurants } = useSuspenseQuery(restaurantsQuery);
  const { data: days } = useSuspenseQuery(staffDaysQuery(range.from, range.to));
  const { data: coming } = useSuspenseQuery(staffDaysQuery(today));
  const slugs = restaurants.map((restaurant) => restaurant.slug);
  const filters = knownFilters(search, slugs);
  const next = nextService(coming);
  const nextRestaurant = restaurants.find((restaurant) => restaurant.slug === next?.restaurant);
  return (
    <main className={styles["planning"]} data-view={view}>
      <Panel>
        <div className={styles["head"]}>
          <PanelTitle level={1}>{intl.formatMessage(planningTitle)}</PanelTitle>
          <div className={styles["tools"]}>
            <PlanningViewToggle view={view} position={view === "month" ? search.on : search.from} />
            <ButtonLink to="/staff/open" variant="primary" size="small">
              {intl.formatMessage(newDayText)}
            </ButtonLink>
          </div>
        </div>
        {next === undefined ? null : (
          <NextServiceCard
            day={next}
            restaurantName={nextRestaurant === undefined ? next.restaurant : nextRestaurant.name}
          />
        )}
        <div className={styles["bar"]}>
          <DayFilterBar restaurants={restaurants} filters={filters} />
        </div>
        {view === "month" ? (
          <MonthCalendar
            days={days}
            restaurants={restaurants}
            filters={filters}
            today={today}
            on={search.on ?? today}
          />
        ) : (
          <PlanningList
            days={days}
            restaurants={restaurants}
            filters={filters}
            today={today}
            range={range}
          />
        )}
      </Panel>
    </main>
  );
}
