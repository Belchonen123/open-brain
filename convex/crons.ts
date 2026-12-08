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

// Tiered news feed refresh (per the June 2026 AI RSS strategy):
//   P0 every 15 min — labs and platforms move first, push hard
//   P1 every 30 min — SDK release atoms + arXiv (arXiv only batches once a
//                     day at 8PM ET, but cheap to poll for the freshness)
//   P2 every hour  — practitioner blogs and newsletters
//   P3 every 30 min — community signal is fast-moving but low-weight
//   P4 every 4 hours — supplemental video
crons.interval(
  "fetch news P0",
  { minutes: 15 },
  internal.feed.fetchTier,
  { priority: "P0" },
);
crons.interval(
  "fetch news P1",
  { minutes: 30 },
  internal.feed.fetchTier,
  { priority: "P1" },
);
crons.interval(
  "fetch news P2",
  { hours: 1 },
  internal.feed.fetchTier,
  { priority: "P2" },
);
crons.interval(
  "fetch news P3",
  { minutes: 30 },
  internal.feed.fetchTier,
  { priority: "P3" },
);
crons.interval(
  "fetch news P4",
  { hours: 4 },
  internal.feed.fetchTier,
  { priority: "P4" },
);

// Ben's digital twin: re-read the Airtable record so edits there reach the
// chat. Skips quietly until AIRTABLE_TOKEN is set on the deployment.
crons.interval(
  "sync digital twin from Airtable",
  { minutes: 30 },
  internal.twin.syncFromAirtable,
  {},
);

export default crons;
