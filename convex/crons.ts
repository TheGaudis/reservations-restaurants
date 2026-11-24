import { cronJobs } from "convex/server";

import { internal } from "./_generated/api.js";

const crons = cronJobs();

// 3:00 UTC: night in Paris all year.
crons.daily(
  "purge unconfirmed accounts",
  { hourUTC: 3, minuteUTC: 0 },
  internal.users.purgeUnconfirmed,
);

export default crons;
