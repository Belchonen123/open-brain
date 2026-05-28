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

export default crons;
