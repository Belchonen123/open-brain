import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "expire old pending writes",
  {
    minutes: 1,
  },
  internal.pendingWrites.expireOldPendingWrites,
  {},
);

crons.daily(
  "daily lead digest",
  {
    hourUTC: 13,
    minuteUTC: 0,
  },
  internal.notifications.dailyDigest,
  {},
);

export default crons;
