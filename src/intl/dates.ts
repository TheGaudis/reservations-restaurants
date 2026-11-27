// Dates shown by the site. Business days are ISO strings, read as calendar days, so the device's time zone never
// shifts a day. Names of days and months come from messages, never from `Intl`: the browsers' data for Alsatian
// (`gsw`) is Swiss German, when they have it at all.
import { defineMessage } from "react-intl";

import { addDays, dayOfMonth, mondayOf, utcTime } from "@/domain/dates";
import type { CalendarView } from "@/domain/dates";
import { parisDate, type IsoDate } from "@/domain/paris";
import { intl } from "@/intl/intl";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
type Weekday = (typeof WEEKDAYS)[number];

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;
type Month = (typeof MONTHS)[number];

const weekdayLongMessage = defineMessage<{ weekday: Weekday }>({
  id: "common.date.weekday.long",
  defaultMessage:
    "{weekday, select, mon {lundi} tue {mardi} wed {mercredi} thu {jeudi} fri {vendredi} sat {samedi} sun {dimanche} other {}}",
  description: "nom d'un jour de la semaine, en minuscules (« jeudi »)",
});

const weekdayShortMessage = defineMessage<{ weekday: Weekday }>({
  id: "common.date.weekday.short",
  defaultMessage:
    "{weekday, select, mon {lun.} tue {mar.} wed {mer.} thu {jeu.} fri {ven.} sat {sam.} sun {dim.} other {}}",
  description: "nom abrégé d'un jour de la semaine (« mar. 6 oct. », en-têtes du calendrier)",
});

const weekdayNarrowMessage = defineMessage<{ weekday: Weekday }>({
  id: "common.date.weekday.narrow",
  defaultMessage:
    "{weekday, select, mon {L} tue {M} wed {M} thu {J} fri {V} sat {S} sun {D} other {}}",
  description:
    "initiale d'un jour de la semaine, en-tête d'une colonne de calendrier (« L M M J V S D »)",
});

const monthLongMessage = defineMessage<{ month: Month }>({
  id: "common.date.month.long",
  defaultMessage:
    "{month, select, jan {janvier} feb {février} mar {mars} apr {avril} may {mai} jun {juin} jul {juillet} aug {août} sep {septembre} oct {octobre} nov {novembre} dec {décembre} other {}}",
  description: "nom d'un mois, en minuscules (« octobre »)",
});

const monthShortMessage = defineMessage<{ month: Month }>({
  id: "common.date.month.short",
  defaultMessage:
    "{month, select, jan {janv.} feb {févr.} mar {mars} apr {avr.} may {mai} jun {juin} jul {juil.} aug {août} sep {sept.} oct {oct.} nov {nov.} dec {déc.} other {}}",
  description: "nom abrégé d'un mois (« 7 déc. »)",
});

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

const shortDateMessage = defineMessage<{ weekday: string; day: number; month: string }>({
  id: "common.date.short",
  defaultMessage: "{weekday} {day, selectordinal, one {#er} other {#}} {month}",
  description:
    "date courte d'un jour proche, sans l'année, jour et mois abrégés (« mar. 6 oct. », « mar. 1er déc. »)",
});

const shortDayMonthMessage = defineMessage<{ day: number; month: string }>({
  id: "common.date.dayMonth.short",
  defaultMessage: "{day, selectordinal, one {#er} other {#}} {month}",
  description: "jour et mois abrégé, sans le jour de la semaine (« 7 déc. », « 1er janv. »)",
});

const dayLongMonthMessage = defineMessage<{ day: number; month: string }>({
  id: "common.date.dayLongMonth",
  defaultMessage: "{day, number} {month}",
  description: "jour et mois en entier, sans le jour de la semaine (« Semaine du 30 novembre »)",
});

const monthYearMessage = defineMessage<{ month: string; year: string }>({
  id: "common.date.monthYear",
  defaultMessage: "{month} {year}",
  description: "mois et année (« octobre 2026 », « Octobre 2026 » au-dessus d'un calendrier)",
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

function keyAt<T>(keys: readonly T[], index: number): T {
  const key = keys[index];
  if (key === undefined) throw new RangeError(`No name for index ${index}`);
  return key;
}

function weekdayOf(iso: IsoDate): Weekday {
  return keyAt(WEEKDAYS, (new Date(utcTime(iso)).getUTCDay() + 6) % 7);
}

function monthOf(iso: IsoDate): Month {
  return keyAt(MONTHS, Number(iso.slice(5, 7)) - 1);
}

function yearOf(iso: IsoDate): string {
  return iso.slice(0, 4);
}

/** « jeudi »: the weekday of a day, in full. */
function weekdayName(iso: IsoDate): string {
  return intl.formatMessage(weekdayLongMessage, { weekday: weekdayOf(iso) });
}

/** « octobre »: the month of a day, in full. */
function monthName(iso: IsoDate): string {
  return intl.formatMessage(monthLongMessage, { month: monthOf(iso) });
}

function shortMonthName(iso: IsoDate): string {
  return intl.formatMessage(monthShortMessage, { month: monthOf(iso) });
}

/** « mar. »: the weekday of a day, short. */
export function formatShortWeekday(iso: IsoDate): string {
  return intl.formatMessage(weekdayShortMessage, { weekday: weekdayOf(iso) });
}

/** « L »: the initial of the weekday of a day, above a column of a calendar. */
export function formatNarrowWeekday(iso: IsoDate): string {
  return intl.formatMessage(weekdayNarrowMessage, { weekday: weekdayOf(iso) });
}

/** « 4 oct. », « 1er déc. »: a day close by, without its weekday or year. */
export function formatDayMonth(iso: IsoDate): string {
  return intl.formatMessage(shortDayMonthMessage, {
    day: dayOfMonth(iso),
    month: shortMonthName(iso),
  });
}

/** « 30 novembre »: a day with its month in full, without its weekday or year. */
export function formatDayLongMonth(iso: IsoDate): string {
  return intl.formatMessage(dayLongMonthMessage, { day: dayOfMonth(iso), month: monthName(iso) });
}

/** « jeudi 1er octobre 2026 », in lower case: the capital comes from CSS (`::first-letter`). */
export function formatLongDate(iso: IsoDate): string {
  return intl.formatMessage(longDateMessage, {
    weekday: weekdayName(iso),
    day: dayOfMonth(iso),
    month: monthName(iso),
    year: yearOf(iso),
  });
}

/** « jeudi 3 décembre », or with its year when `withYear`; lower case, the capital comes from CSS. */
export function formatDayLabel(iso: IsoDate, withYear: boolean): string {
  if (withYear) return formatLongDate(iso);
  return intl.formatMessage(dayMonthMessage, {
    weekday: weekdayName(iso),
    day: dayOfMonth(iso),
    month: monthName(iso),
  });
}

/** Hour and minute of `instant` (ms since epoch) on Paris clocks; the minute on two digits. */
function parisClock(instant: number): { hour: number; minute: string } {
  const parts = intl.formatDateToParts(instant, { format: "parisTime" });
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return { hour: Number(part("hour")), minute: part("minute") };
}

/** « 10 h 00 »: the Paris time of `instant` (ms since epoch). */
export function formatParisTime(instant: number): string {
  return intl.formatMessage(timeMessage, parisClock(instant));
}

/** « mar. 6 oct. », « mar. 1er déc. »: a day among others close by, without its year. */
export function formatShortDate(iso: IsoDate): string {
  return intl.formatMessage(shortDateMessage, {
    weekday: formatShortWeekday(iso),
    day: dayOfMonth(iso),
    month: shortMonthName(iso),
  });
}

/**
 * « jeudi 26 novembre à 10 h 00 »: the Paris day and time of `instant` (ms since epoch), for a deadline close
 * enough to do without its year.
 */
export function formatParisDayTime(instant: number): string {
  const day = parisDate(instant);
  return intl.formatMessage(dayTimeMessage, {
    weekday: weekdayName(day),
    day: dayOfMonth(day),
    month: monthName(day),
    ...parisClock(instant),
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
  const end = { endDayMonth: formatDayMonth(sunday), endYear: yearOf(sunday) };
  if (yearOf(monday) !== yearOf(sunday)) {
    return intl.formatMessage(weekTwoYearsMessage, {
      startDayMonth: formatDayMonth(monday),
      startYear: yearOf(monday),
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
  const label = formatMonthName(anchor, true);
  return label.charAt(0).toLocaleUpperCase(intl.locale) + label.slice(1);
}

/** Label above a calendar: the week or the month of `anchor`. */
export function formatPeriodLabel(view: CalendarView, anchor: IsoDate): string {
  return view === "mois" ? formatMonthLabel(anchor) : formatWeekLabel(anchor);
}

/** « décembre », « janvier 2027 » with its year: the month of `anchor`, in lower case. */
export function formatMonthName(anchor: IsoDate, withYear: boolean): string {
  if (!withYear) return monthName(anchor);
  return intl.formatMessage(monthYearMessage, { month: monthName(anchor), year: yearOf(anchor) });
}
