/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adminData from "../adminData.js";
import type * as chat from "../chat.js";
import type * as contact from "../contact.js";
import type * as corpus from "../corpus.js";
import type * as crm from "../crm.js";
import type * as crmHelpers from "../crmHelpers.js";
import type * as crons from "../crons.js";
import type * as documents from "../documents.js";
import type * as feed from "../feed.js";
import type * as feedParser from "../feedParser.js";
import type * as feedSourcesSeed from "../feedSourcesSeed.js";
import type * as ingest from "../ingest.js";
import type * as ingestHelpers from "../ingestHelpers.js";
import type * as leadDetails from "../leadDetails.js";
import type * as leadScoring from "../leadScoring.js";
import type * as leadStatus from "../leadStatus.js";
import type * as leads from "../leads.js";
import type * as lib_adminEmails from "../lib/adminEmails.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_queryExpansion from "../lib/queryExpansion.js";
import type * as lib_twinMap from "../lib/twinMap.js";
import type * as migrations from "../migrations.js";
import type * as notifications from "../notifications.js";
import type * as pendingWrites from "../pendingWrites.js";
import type * as retrieval from "../retrieval.js";
import type * as seed from "../seed.js";
import type * as twin from "../twin.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  adminData: typeof adminData;
  chat: typeof chat;
  contact: typeof contact;
  corpus: typeof corpus;
  crm: typeof crm;
  crmHelpers: typeof crmHelpers;
  crons: typeof crons;
  documents: typeof documents;
  feed: typeof feed;
  feedParser: typeof feedParser;
  feedSourcesSeed: typeof feedSourcesSeed;
  ingest: typeof ingest;
  ingestHelpers: typeof ingestHelpers;
  leadDetails: typeof leadDetails;
  leadScoring: typeof leadScoring;
  leadStatus: typeof leadStatus;
  leads: typeof leads;
  "lib/adminEmails": typeof lib_adminEmails;
  "lib/audit": typeof lib_audit;
  "lib/auth": typeof lib_auth;
  "lib/queryExpansion": typeof lib_queryExpansion;
  "lib/twinMap": typeof lib_twinMap;
  migrations: typeof migrations;
  notifications: typeof notifications;
  pendingWrites: typeof pendingWrites;
  retrieval: typeof retrieval;
  seed: typeof seed;
  twin: typeof twin;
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
