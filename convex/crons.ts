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

// Run after arXiv's 8PM ET (00:00 UTC) batch so the daily research feeds
// have already published.
crons.daily(
  "fetch news feeds",
  {
    hourUTC: 4,
    minuteUTC: 0,
  },
  internal.feed.fetchAllEnabled,
  {},
);

export default crons;
