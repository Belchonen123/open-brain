import { internalMutation } from "./_generated/server";

/**
 * One-shot migration: map legacy lead statuses to the new ladder.
 *
 * Run once from the Convex dashboard:
 *   Functions → migrations:migrateLeadStatuses → Run
 *
 * Mapping:
 *   qualified → consult_booked
 *   closed    → closed_lost
 *
 * After this returns { migrated: 0 } on a subsequent run, the legacy
 * "qualified" and "closed" literals can be removed from leadStatusValidator
 * in convex/leadStatus.ts.
 */
export const migrateLeadStatuses = internalMutation({
  args: {},
  handler: async (ctx) => {
    const leads = await ctx.db.query("leads").collect();
    let migrated = 0;
    let qualifiedToConsult = 0;
    let closedToLost = 0;

    for (const lead of leads) {
      if (lead.status === "qualified") {
        await ctx.db.patch(lead._id, { status: "consult_booked" });
        qualifiedToConsult += 1;
        migrated += 1;
      } else if (lead.status === "closed") {
        await ctx.db.patch(lead._id, { status: "closed_lost" });
        closedToLost += 1;
        migrated += 1;
      }
    }

    return {
      migrated,
      qualifiedToConsult,
      closedToLost,
      total: leads.length,
    };
  },
});
