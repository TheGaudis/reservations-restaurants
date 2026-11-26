import { cronJobs } from "convex/server";

import { internal } from "./_generated/api.js";
import { REMINDER_HOUR } from "./reminders.ts";

const crons = cronJobs();

// 3:00 UTC: night in Paris all year.
crons.daily(
  "purge unconfirmed accounts",
  { hourUTC: 3, minuteUTC: 0 },
  internal.users.purgeUnconfirmed,
);

// Convex runs crons in UTC, and Paris is UTC+2 in summer, UTC+1 in winter: a run at each of the two UTC hours, and
// `reminders.send` acts only in the one that falls on `REMINDER_HOUR` in Paris.
crons.daily(
  "booking reminders, summer time",
  { hourUTC: REMINDER_HOUR - 2, minuteUTC: 0 },
  internal.reminders.send,
);
crons.daily(
  "booking reminders, winter time",
  { hourUTC: REMINDER_HOUR - 1, minuteUTC: 0 },
  internal.reminders.send,
);

export default crons;
