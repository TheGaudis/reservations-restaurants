import { useId, useState } from "react";

import type { CapacityClass } from "@/domain/capacity";
import {
  addDays,
  addMonthsClamped,
  firstOfMonth,
  isSameMonth,
  isSameWeek,
  monthCells,
  weekCells,
} from "@/domain/dates";
import type { CalendarView } from "@/domain/dates";
import type { IsoDate } from "@/domain/paris";
import { formatLongDate, formatPeriodLabel } from "@/intl/dates";
import type { Accent } from "@/test/providers";
import { Button } from "@/ui/button/Button";
import { CalendarGrid } from "@/ui/calendar/CalendarGrid";
import { CalendarHeader } from "@/ui/calendar/CalendarHeader";
import { ViewToggle } from "@/ui/toggle/ViewToggle";

export interface CalendarDemoProps {
  accent?: Accent | undefined;
  today: IsoDate;
  /** View at the start; the week by default. */
  view?: CalendarView | undefined;
  /** Day selected at the start; today by default. */
  selected?: IsoDate | undefined;
  /** Anchor of the week or month shown at the start; the period of the selected day by default. */
  anchor?: IsoDate | undefined;
  /** Gauge state of the service days; any other day has no service. */
  statuses?: Readonly<Record<IsoDate, CapacityClass>> | undefined;
  /** Days whose orders are closed. */
  closedDays?: readonly IsoDate[] | undefined;
  onSelect?: ((iso: IsoDate, details: { viaKeyboard: boolean }) => void) | undefined;
}

interface DemoState {
  view: CalendarView;
  selected: IsoDate;
  /** Undefined: the period of the selected day. */
  anchor: IsoDate | undefined;
}

const STATUS_WORDS: Record<CapacityClass, string> = {
  available: "places disponibles",
  almostFull: "bientôt complet",
  full: "complet",
};

/** « jeudi 1er octobre 2026, places disponibles, passé »: the accessible name a calendar gives a day. */
function dayLabel(iso: IsoDate, status: CapacityClass | null, past: boolean, closed: boolean) {
  const parts = [formatLongDate(iso), status === null ? "aucun service" : STATUS_WORDS[status]];
  if (past) parts.push("passé");
  else if (closed) parts.push("réservations closes");
  return parts.join(", ");
}

const NO_STATUSES: Readonly<Record<IsoDate, CapacityClass>> = {};
const NO_DAYS: readonly IsoDate[] = [];

function isSamePeriod(a: IsoDate, b: IsoDate, view: CalendarView): boolean {
  return view === "semaine" ? isSameWeek(a, b) : isSameMonth(a, b);
}

/**
 * A calendar with its header, driven by a local state. A click selects a day without changing the period shown, a
 * key moves the period with the selection, ‹ › move the period only. Tests and stories only.
 */
export function CalendarDemo({
  accent = "r1",
  today,
  view: initialView = "semaine",
  selected: initialSelected = today,
  anchor: initialAnchor,
  statuses = NO_STATUSES,
  closedDays = NO_DAYS,
  onSelect,
}: CalendarDemoProps) {
  const labelId = useId();
  const [state, setState] = useState<DemoState>({
    view: initialView,
    selected: initialSelected,
    anchor: initialAnchor,
  });
  const { view, selected } = state;
  const anchor = state.anchor ?? selected;
  const cells = view === "semaine" ? weekCells(anchor) : monthCells(anchor);
  const days = cells.map((cell) => ({
    iso: cell.iso,
    day: cell.day,
    outside: !cell.inMonth,
    dot: statuses[cell.iso] ?? null,
    label: dayLabel(
      cell.iso,
      statuses[cell.iso] ?? null,
      cell.iso < today,
      closedDays.includes(cell.iso),
    ),
  }));
  const shiftPeriod = (direction: 1 | -1) => {
    const next =
      view === "semaine"
        ? addDays(anchor, 7 * direction)
        : addMonthsClamped(firstOfMonth(anchor), direction);
    setState({ ...state, anchor: isSamePeriod(next, selected, view) ? undefined : next });
  };
  return (
    <div data-accent={accent}>
      <CalendarHeader
        view={view === "semaine" ? "week" : "month"}
        label={formatPeriodLabel(view, anchor)}
        labelId={labelId}
        onPrevious={() => {
          shiftPeriod(-1);
        }}
        onNext={() => {
          shiftPeriod(1);
        }}
      >
        <ViewToggle<CalendarView>
          aria-label="Affichage du calendrier"
          size="small"
          items={[
            { value: "semaine", label: "Semaine" },
            { value: "mois", label: "Mois" },
          ]}
          value={view}
          onValueChange={(next) => {
            setState({ ...state, view: next });
          }}
        />
        <Button
          variant="ghost"
          size="small"
          onClick={() => {
            setState({ ...state, selected: today, anchor: undefined });
          }}
        >
          Aujourd&apos;hui
        </Button>
      </CalendarHeader>
      <CalendarGrid
        days={days}
        selected={selected}
        today={today}
        labelledBy={labelId}
        onSelect={(iso, details) => {
          onSelect?.(iso, details);
          const keepsPeriod = !details.viaKeyboard && !isSamePeriod(anchor, iso, view);
          setState({ ...state, selected: iso, anchor: keepsPeriod ? anchor : undefined });
        }}
      />
    </div>
  );
}
