import { useLocation, useNavigate } from "@tanstack/react-router";
import { useId } from "react";
import { defineMessage, FormattedMessage, useIntl } from "react-intl";

import { addDays, addMonthsClamped, firstOfMonth } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import {
  calendarCells,
  calendarView,
  isSamePeriod,
  type CalendarSearch,
} from "@/features/calendar/calendar-search";
import { serviceStatus } from "@/features/services/service-state";
import type { Service } from "@/features/services/services-query";
import { calendarDayLabel } from "@/intl/calendar";
import { formatPeriodLabel } from "@/intl/dates";
import { ButtonLink } from "@/ui/button/ButtonLink";
import { CalendarGrid, type CalendarDay } from "@/ui/calendar/CalendarGrid";
import { CalendarHeader } from "@/ui/calendar/CalendarHeader";
import { ViewToggle } from "@/ui/toggle/ViewToggle";

const viewsLabel = defineMessage({
  id: "calendar.view.label",
  defaultMessage: "Affichage du calendrier",
  description: "nom du groupe « Semaine | Mois » d'un calendrier",
});

const weekLabel = defineMessage({
  id: "calendar.view.week",
  defaultMessage: "Semaine",
  description: "segment de la vue semaine d'un calendrier",
});

const monthLabel = defineMessage({
  id: "calendar.view.month",
  defaultMessage: "Mois",
  description: "segment de la vue mois d'un calendrier",
});

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** The day of this page was chosen in the calendar of the page before: its square takes the focus. */
    focusDay?: boolean;
  }
}

interface RestaurantCalendarProps {
  /** Slug of the restaurant. */
  restaurant: string;
  /** Day of the route; `undefined` on the restaurant's own page, which selects today. */
  date: IsoDate | undefined;
  today: IsoDate;
  now: number;
  search: CalendarSearch;
  /** Services of the squares shown. */
  services: readonly Service[];
}

function calendarDays(
  { today, now, search, services }: RestaurantCalendarProps,
  selected: IsoDate,
): CalendarDay[] {
  const byDate = new Map(services.map((service) => [service.date, service]));
  return calendarCells(search, selected).map((cell) => {
    const service = byDate.get(cell.iso);
    const status = service === undefined ? null : serviceStatus(service);
    return {
      iso: cell.iso,
      day: cell.day,
      outside: !cell.inMonth,
      dot: status,
      label: calendarDayLabel(cell.iso, {
        status,
        past: cell.iso < today,
        ordersClosed: service !== undefined && status !== null && now >= service.closesAt,
      }),
    };
  });
}

/**
 * Calendar of a restaurant, driven by the URL. A click selects a day (a new history entry; a day of a neighbouring
 * month keeps the month shown), the keys select and the period follows (the entry is replaced), ‹ › change the
 * period without the selection, « Semaine / Mois » keep the period, « Aujourd'hui » goes back to the restaurant's
 * own page.
 */
export function RestaurantCalendar(props: RestaurantCalendarProps) {
  const { restaurant, date, today, search } = props;
  const intl = useIntl();
  const labelId = useId();
  const navigate = useNavigate();
  const focusDay = useLocation({ select: (location) => location.state.focusDay === true });
  const selected = date ?? today;
  const view = calendarView(search);
  const anchor = search.period ?? selected;

  // Same page, other week, month or view: the entry is replaced and the page does not scroll.
  const show = (next: CalendarSearch) => {
    const options = { search: next, replace: true, resetScroll: false };
    if (date === undefined) {
      void navigate({ to: "/$restaurant", params: { restaurant }, ...options });
    } else {
      void navigate({ to: "/$restaurant/$date", params: { restaurant, date }, ...options });
    }
  };
  const shiftPeriod = (direction: 1 | -1) => {
    const next =
      view === "semaine"
        ? addDays(anchor, 7 * direction)
        : addMonthsClamped(firstOfMonth(anchor), direction);
    show({ view: search.view, period: isSamePeriod(next, selected, view) ? undefined : next });
  };

  return (
    <div>
      <CalendarHeader
        view={search.view}
        label={formatPeriodLabel(view, anchor)}
        labelId={labelId}
        onPrevious={() => {
          shiftPeriod(-1);
        }}
        onNext={() => {
          shiftPeriod(1);
        }}
      >
        <ViewToggle<CalendarSearch["view"]>
          aria-label={intl.formatMessage(viewsLabel)}
          size="small"
          items={[
            { value: "week", label: intl.formatMessage(weekLabel) },
            { value: "month", label: intl.formatMessage(monthLabel) },
          ]}
          value={search.view}
          onValueChange={(next) => {
            show({ view: next, period: search.period });
          }}
        />
        <ButtonLink
          to="/$restaurant"
          params={{ restaurant }}
          search={{ view: search.view }}
          resetScroll={false}
          variant="ghost"
          size="small"
        >
          <FormattedMessage
            id="calendar.today"
            defaultMessage="Aujourd'hui"
            description="lien d'un calendrier qui revient à aujourd'hui"
          />
        </ButtonLink>
      </CalendarHeader>
      <CalendarGrid
        days={calendarDays(props, selected)}
        selected={selected}
        today={today}
        labelledBy={labelId}
        focusOnMount={focusDay}
        onSelect={(iso, { viaKeyboard }) => {
          const keepsPeriod = !viaKeyboard && !isSamePeriod(anchor, iso, view);
          void navigate({
            to: "/$restaurant/$date",
            params: { restaurant, date: iso },
            search: { view: search.view, period: keepsPeriod ? anchor : undefined },
            replace: viaKeyboard,
            resetScroll: false,
            state: { focusDay: true },
          });
        }}
      />
    </div>
  );
}
