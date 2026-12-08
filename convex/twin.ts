import { v } from "convex/values";

import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import {
  TWIN_KEY,
  mapAirtableTwin,
  mergeTwinUpdate,
  publicPersonaOf,
  setWithdrawn,
} from "./lib/twinMap";

/**
 * Ben's digital twin, connected from Airtable.
 *
 * Source of truth: one record in the "Digital Twins" table. A scheduled sync
 * copies it here when AIRTABLE_TOKEN is set on this deployment. Visitors get
 * only the public persona; the full profile needs an operator sign-in.
 */
const AIRTABLE_BASE_ID = process.env.AIRTABLE_TWIN_BASE_ID || "appYXOP2GnayT2Qpt";
const AIRTABLE_TABLE_ID =
  process.env.AIRTABLE_TWIN_TABLE_ID || "tbl2fTbez2SiZPWJf";
const AIRTABLE_RECORD_ID =
  process.env.AIRTABLE_TWIN_RECORD_ID || "rec0AouVc4zcDLaHn";

/** Public: the voice the chat speaks in. Contains no private twin text. */
export const getPublicPersona = query({
  args: {},
  handler: async (ctx) => {
    const twin = await ctx.db
      .query("twinProfiles")
      .withIndex("by_key", (q) => q.eq("key", TWIN_KEY))
      .unique();

    const publicPersona = publicPersonaOf(twin);
    if (!publicPersona) return null;

    return { publicPersona };
  },
});

/** Public: only whether a twin is connected and when it last changed. */
export const getTwinStatus = query({
  args: {},
  handler: async (ctx) => {
    const twin = await ctx.db
      .query("twinProfiles")
      .withIndex("by_key", (q) => q.eq("key", TWIN_KEY))
      .unique();

    if (!twin || !publicPersonaOf(twin)) return null;

    return { syncedAt: twin.syncedAt };
  },
});

/** Operator only: the full twin profile. */
export const getPrivateProfile = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const twin = await ctx.db
      .query("twinProfiles")
      .withIndex("by_key", (q) => q.eq("key", TWIN_KEY))
      .unique();

    if (!twin || !twin.privateProfile) return null;

    return {
      privateProfile: twin.privateProfile,
      syncedAt: twin.syncedAt,
      publicWithdrawnAt: twin.publicWithdrawnAt ?? null,
    };
  },
});

export const _get = internalQuery({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("twinProfiles")
      .withIndex("by_key", (q) => q.eq("key", TWIN_KEY))
      .unique(),
});

/**
 * Writes the twin. With `appendPrivate`, the private text is added to what is
 * already stored, so a long profile can be loaded in several small calls.
 */
export const _upsert = internalMutation({
  args: {
    name: v.optional(v.string()),
    status: v.optional(v.string()),
    publicPersona: v.optional(v.string()),
    privateProfile: v.optional(v.string()),
    appendPrivate: v.optional(v.boolean()),
    source: v.union(v.literal("seed"), v.literal("airtable")),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("twinProfiles")
      .withIndex("by_key", (q) => q.eq("key", TWIN_KEY))
      .unique();

    // Empty values never replace stored ones: a partial read must not wipe
    // the profile. A withdrawn persona stays withdrawn (see lib/twinMap).
    const doc = mergeTwinUpdate(existing, args, Date.now(), AIRTABLE_RECORD_ID);

    if (existing) {
      // Nothing changed: leave the row (and its date) alone.
      if (
        existing.name === doc.name &&
        existing.status === doc.status &&
        existing.publicPersona === doc.publicPersona &&
        existing.privateProfile === doc.privateProfile
      ) {
        return existing._id;
      }
      await ctx.db.replace(existing._id, doc);
      return existing._id;
    }

    return await ctx.db.insert("twinProfiles", doc);
  },
});

async function applyWithdrawn(ctx: MutationCtx, withdrawn: boolean) {
  const existing = await ctx.db
    .query("twinProfiles")
    .withIndex("by_key", (q) => q.eq("key", TWIN_KEY))
    .unique();
  if (!existing) return { ok: false as const, reason: "no_twin" };

  const { _id, _creationTime, ...stored } = existing;
  void _creationTime;
  await ctx.db.replace(_id, setWithdrawn(stored, withdrawn, Date.now()));
  return { ok: true as const, withdrawn };
}

/**
 * Operator only: take the public persona off the site (withdrawn: true) or put
 * it back (withdrawn: false). While withdrawn, visitors get no twin text and a
 * sync from Airtable keeps updating the stored copy without republishing it.
 */
export const setPublicPersonaWithdrawn = mutation({
  args: { withdrawn: v.boolean() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await applyWithdrawn(ctx, args.withdrawn);
  },
});

/** Same, from the command line: npx convex run twin:_setPublicPersonaWithdrawn '{"withdrawn":true}' */
export const _setPublicPersonaWithdrawn = internalMutation({
  args: { withdrawn: v.boolean() },
  handler: async (ctx, args) => await applyWithdrawn(ctx, args.withdrawn),
});

/**
 * Pulls the twin record from Airtable. Does nothing until AIRTABLE_TOKEN is
 * set on this deployment (a read-only token for the one base is enough).
 * A failed or empty read never wipes what is already stored.
 */
export const syncFromAirtable = internalAction({
  args: {},
  handler: async (ctx): Promise<{ ok: boolean; reason?: string }> => {
    const token = process.env.AIRTABLE_TOKEN;
    if (!token) return { ok: false, reason: "no_token" };

    const url = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_TABLE_ID}/${AIRTABLE_RECORD_ID}?returnFieldsByFieldId=true`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      console.warn(`twin: Airtable read failed with status ${response.status}`);
      return { ok: false, reason: `airtable_${response.status}` };
    }

    const record = (await response.json()) as {
      fields?: Record<string, unknown>;
    };
    const mapped = mapAirtableTwin(record.fields ?? {});

    if (!mapped.publicPersona) {
      console.warn("twin: public persona field is empty; keeping stored copy");
      return { ok: false, reason: "empty_public_persona" };
    }

    await ctx.runMutation(internal.twin._upsert, {
      name: mapped.name,
      status: mapped.status,
      publicPersona: mapped.publicPersona,
      privateProfile: mapped.privateProfile,
      source: "airtable",
    });

    return { ok: true };
  },
});
