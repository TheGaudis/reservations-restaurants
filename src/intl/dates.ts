// Dates shown by the site. Business days are ISO strings: they are formatted at midnight UTC with
// `timeZone: 'UTC'` formats, so the device's time zone never shifts a day.
import { defineMessage } from "react-intl";

import { addDays, dayOfMonth, mondayOf, utcTime } from "@/domain/dates";
import type { CalendarView } from "@/domain/dates";
import { parisDate, type IsoDate } from "@/domain/paris";
import { intl } from "@/intl/intl";

const longDateMessage = defineMessage<{
  weekday: string;
  day: number;
  month: string;
  year: string;
}>({
  id: "common.date.long",
  defaultMessage: "{weekday} {day, selectordinal, one {#er} other {#}} {month} {year}",
  description: "date longue avec « 1er » (« jeudi 1er octobre 2026 ») ; majuscule initiale par CSS",
});

const ordinalDayMessage = defineMessage<{ day: number }>({
  id: "common.date.day",
  defaultMessage: "{day, selectordinal, one {#er} other {#}}",
  description:
    "quantième d'une date courte, « 1er » le premier du mois (« 1er déc. », « mar. 1er déc. »)",
});

const dayMonthMessage = defineMessage<{ weekday: string; day: number; month: string }>({
  id: "common.date.dayMonth",
  defaultMessage: "{weekday} {day, selectordinal, one {#er} other {#}} {month}",
  description:
    "date sans l'année (« jeudi 3 décembre », « mardi 1er décembre ») ; majuscule initiale par CSS",
});

const timeMessage = defineMessage<{ hour: number; minute: string }>({
  id: "common.time",
  defaultMessage: "{hour, number} h {minute}",
  description: "heure (« 10 h 00 ») ; {minute} : sur deux chiffres",
});

const dayTimeMessage = defineMessage<{
  weekday: string;
  day: number;
  month: string;
  hour: number;
  minute: string;
}>({
  id: "common.date.dayTime",
  defaultMessage:
    "{weekday} {day, selectordinal, one {#er} other {#}} {month} à {hour, number} h {minute}",
  description:
    "jour et heure d'une échéance, sans l'année (« jeudi 26 novembre à 10 h 00 ») ; {minute} : sur deux chiffres",
});

const weekSameMonthMessage = defineMessage<{
  startDay: number;
  endDayMonth: string;
  endYear: string;
}>({
  id: "common.calendar.week.sameMonth",
  defaultMessage: "{startDay, selectordinal, one {#er} other {#}} – {endDayMonth} {endYear}",
  description:
    "libellé d'une semaine dans un seul mois (« 5 – 11 oct. 2026 », « 1er – 7 févr. 2027 »)",
});

const weekTwoMonthsMessage = defineMessage<{
  startDayMonth: string;
  endDayMonth: string;
  endYear: string;
}>({
  id: "common.calendar.week.twoMonths",
  defaultMessage: "{startDayMonth} – {endDayMonth} {endYear}",
  description: "libellé d'une semaine à cheval sur deux mois (« 28 sept. – 4 oct. 2026 »)",
});

const weekTwoYearsMessage = defineMessage<{
  startDayMonth: string;
  startYear: string;
  endDayMonth: string;
  endYear: string;
}>({
  id: "common.calendar.week.twoYears",
  defaultMessage: "{startDayMonth} {startYear} – {endDayMonth} {endYear}",
  description: "libellé d'une semaine à cheval sur deux années (« 29 déc. 2025 – 4 janv. 2026 »)",
});

/** A day in the named `format`, its day of the month written « 1er » on the first. */
function withOrdinalDay(iso: IsoDate, format: "dayMonth" | "shortDate"): string {
  return intl
    .formatDateToParts(utcTime(iso), { format })
    .map((part) =>
      part.type === "day"
        ? intl.formatMessage(ordinalDayMessage, { day: dayOfMonth(iso) })
        : part.value,
    )
    .join("");
}

/** « 4 oct. », « 1er déc. »: a day close by, without its weekday or year. */
export function formatDayMonth(iso: IsoDate): string {
  return withOrdinalDay(iso, "dayMonth");
}

/** « 30 novembre »: a day with its month in full, without its weekday or year. */
export function formatDayLongMonth(iso: IsoDate): string {
  return intl.formatDate(utcTime(iso), { day: "numeric", month: "long", timeZone: "UTC" });
}

/** « mar. »: the weekday of a day, short. */
export function formatShortWeekday(iso: IsoDate): string {
  return intl.formatDate(utcTime(iso), { weekday: "short", timeZone: "UTC" });
}

/** « jeudi 1er octobre 2026 », in lower case: the capital comes from CSS (`::first-letter`). */
export function formatLongDate(iso: IsoDate): string {
  const time = utcTime(iso);
  return intl.formatMessage(longDateMessage, {
    weekday: intl.formatDate(time, { format: "weekday" }),
    day: dayOfMonth(iso),
    month: intl.formatDate(time, { format: "month" }),
    year: intl.formatDate(time, { format: "year" }),
  });
}

/** « jeudi 3 décembre », or with its year when `withYear`; lower case, the capital comes from CSS. */
export function formatDayLabel(iso: IsoDate, withYear: boolean): string {
  if (withYear) return formatLongDate(iso);
  const time = utcTime(iso);
  return intl.formatMessage(dayMonthMessage, {
    weekday: intl.formatDate(time, { format: "weekday" }),
    day: dayOfMonth(iso),
    month: intl.formatDate(time, { format: "month" }),
  });
}

/** « 10 h 00 »: the Paris time of `instant` (ms since epoch). */
export function formatParisTime(instant: number): string {
  const parts = intl.formatDateToParts(instant, { format: "parisTime" });
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return intl.formatMessage(timeMessage, { hour: Number(part("hour")), minute: part("minute") });
}

/** « mar. 6 oct. », « mar. 1er déc. »: a day among others close by, without its year. */
export function formatShortDate(iso: IsoDate): string {
  return withOrdinalDay(iso, "shortDate");
}

/**
 * « jeudi 26 novembre à 10 h 00 »: the Paris day and time of `instant` (ms since epoch), for a deadline close
 * enough to do without its year.
 */
export function formatParisDayTime(instant: number): string {
  const day = parisDate(instant);
  const time = utcTime(day);
  const parts = intl.formatDateToParts(instant, { format: "parisTime" });
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return intl.formatMessage(dayTimeMessage, {
    weekday: intl.formatDate(time, { format: "weekday" }),
    day: dayOfMonth(day),
    month: intl.formatDate(time, { format: "month" }),
    hour: Number(part("hour")),
    minute: part("minute"),
  });
}

/**
 * Label of the week of `anchor`, Monday to Sunday: « 5 – 11 oct. 2026 » ; the Monday's month when it
 * differs, and its year when that differs too.
 * Pages use `formatPeriodLabel`.
 */
export function formatWeekLabel(anchor: IsoDate): string {
  const monday = mondayOf(anchor);
  const sunday = addDays(monday, 6);
  const start = utcTime(monday);
  const end = {
    endDayMonth: formatDayMonth(sunday),
    endYear: intl.formatDate(utcTime(sunday), { format: "year" }),
  };
  if (monday.slice(0, 4) !== sunday.slice(0, 4)) {
    const startYear = intl.formatDate(start, { format: "year" });
    return intl.formatMessage(weekTwoYearsMessage, {
      startDayMonth: formatDayMonth(monday),
      startYear,
      ...end,
    });
  }
  if (monday.slice(0, 7) !== sunday.slice(0, 7)) {
    return intl.formatMessage(weekTwoMonthsMessage, {
      startDayMonth: formatDayMonth(monday),
      ...end,
    });
  }
  return intl.formatMessage(weekSameMonthMessage, { startDay: dayOfMonth(monday), ...end });
}

/**
 * « Octobre 2026 »: month of `anchor`, capitalised here.
 */
export function formatMonthLabel(anchor: IsoDate): string {
  const label = intl.formatDate(utcTime(anchor), { format: "monthYear" });
  return label.charAt(0).toLocaleUpperCase("fr-FR") + label.slice(1);
}

/** Label above a calendar: the week or the month of `anchor`. */
export function formatPeriodLabel(view: CalendarView, anchor: IsoDate): string {
  return view === "mois" ? formatMonthLabel(anchor) : formatWeekLabel(anchor);
}

/** « décembre », « janvier 2027 » with its year: the month of `anchor`, in lower case. */
export function formatMonthName(anchor: IsoDate, withYear: boolean): string {
  return intl.formatDate(utcTime(anchor), {
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}
