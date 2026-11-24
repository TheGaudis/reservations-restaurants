// Paris time, whatever the time zone of the device or of the server. Shared by the app and by `convex/`: no import.

/** Business day, `YYYY-MM-DD`, compared as a string; « today » is the Paris date. */
export type IsoDate = string;

const PARIS = "Europe/Paris";

// en-CA writes YYYY-MM-DD parts; h23 writes hours 0 to 23 (never 24 at midnight).
const parisFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: PARIS,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  const found = parts.find((p) => p.type === type);
  if (found === undefined) throw new Error(`Missing date part ${type}`);
  return found.value;
}

/** Paris calendar date of the instant `now` (ms since epoch): « today » of the whole site. */
export function parisDate(now: number): IsoDate {
  const parts = parisFormat.formatToParts(new Date(now));
  return `${part(parts, "year")}-${part(parts, "month")}-${part(parts, "day")}`;
}

/** Paris hour (0 to 23) of the instant `now` (ms since epoch). */
export function parisHour(now: number): number {
  return Number(part(parisFormat.formatToParts(new Date(now)), "hour"));
}

/** The Paris wall clock of `instant`, read as if it were UTC. */
function parisWallClock(instant: number): number {
  const parts = parisFormat.formatToParts(new Date(instant));
  return Date.UTC(
    Number(part(parts, "year")),
    Number(part(parts, "month")) - 1,
    Number(part(parts, "day")),
    Number(part(parts, "hour")),
    Number(part(parts, "minute")),
  );
}

/**
 * Instant (ms since epoch) at which Paris clocks show `hour`:00 on `date`. An hour skipped or repeated by a clock
 * change (2:00 to 3:00, twice a year) has no single answer; service hours never fall there.
 */
export function parisInstant(date: IsoDate, hour: number): number {
  const [year = Number.NaN, month = Number.NaN, day = Number.NaN] = date.split("-").map(Number);
  const wanted = Date.UTC(year, month - 1, day, hour);
  if (Number.isNaN(wanted)) throw new Error(`Invalid date ${date}`);
  // The offset is read at the wanted wall clock taken as UTC, then again at the corrected instant: the two differ
  // only when a clock change falls between them.
  const guess = wanted - (parisWallClock(wanted) - wanted);
  return wanted - (parisWallClock(guess) - guess);
}
