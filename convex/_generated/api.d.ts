/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as chat from "../chat.js";
import type * as contact from "../contact.js";
import type * as crm from "../crm.js";
import type * as crmHelpers from "../crmHelpers.js";
import type * as crons from "../crons.js";
import type * as documents from "../documents.js";
import type * as ingest from "../ingest.js";
import type * as ingestHelpers from "../ingestHelpers.js";
import type * as leadDetails from "../leadDetails.js";
import type * as leads from "../leads.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_queryExpansion from "../lib/queryExpansion.js";
import type * as pendingWrites from "../pendingWrites.js";
import type * as retrieval from "../retrieval.js";
import type * as seed from "../seed.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  chat: typeof chat;
  contact: typeof contact;
  crm: typeof crm;
  crmHelpers: typeof crmHelpers;
  crons: typeof crons;
  documents: typeof documents;
  ingest: typeof ingest;
  ingestHelpers: typeof ingestHelpers;
  leadDetails: typeof leadDetails;
  leads: typeof leads;
  "lib/audit": typeof lib_audit;
  "lib/auth": typeof lib_auth;
  "lib/queryExpansion": typeof lib_queryExpansion;
  pendingWrites: typeof pendingWrites;
  retrieval: typeof retrieval;
  seed: typeof seed;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
