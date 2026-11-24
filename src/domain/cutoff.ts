// Booking cutoff of a service: one instant, which the staff edit as a Paris day and a time of day.

import { parisDate, parisHour, parisInstant, type IsoDate } from "@/domain/paris";

/** Time of day at which a service stops taking bookings from users, unless the staff choose another. */
export const DEFAULT_CUTOFF_TIME = "10:00";

/** A cutoff falls on the day of the service or at most this many days before it: the limit of the server. */
export const CUTOFF_MAX_ADVANCE_DAYS = 60;

const HOUR_MS = 3600 * 1000;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/u;

/** Instant at which Paris clocks show `time` (`HH:MM`) on `day`; `null` when `time` is not a time of day. */
export function cutoffInstant(day: IsoDate, time: string): number | null {
  const match = TIME.exec(time);
  if (match === null) return null;
  return parisInstant(day, Number(match[1])) + Number(match[2]) * 60_000;
}

/** Paris day and time of day (`HH:MM`) of an instant. */
export function cutoffParts(instant: number): { day: IsoDate; time: string } {
  // Paris is a whole number of hours away from UTC: the minutes are those of UTC.
  const minutes = new Date(instant).getUTCMinutes();
  const pad = (value: number) => String(value).padStart(2, "0");
  return { day: parisDate(instant), time: `${pad(parisHour(instant))}:${pad(minutes)}` };
}

/** `afterDay`: past the day of the service; `tooEarly`: more than `CUTOFF_MAX_ADVANCE_DAYS` before its end. */
export type CutoffProblem = "afterDay" | "tooEarly";

/** Why the server would refuse `closesAt` for a service on `date`, computed as it does; `null` when it would not. */
export function cutoffProblem(date: IsoDate, closesAt: number): CutoffProblem | null {
  const endOfDay = parisInstant(date, 12) + 12 * HOUR_MS;
  if (closesAt >= endOfDay) return "afterDay";
  if (closesAt < endOfDay - CUTOFF_MAX_ADVANCE_DAYS * 24 * HOUR_MS) return "tooEarly";
  return null;
}
