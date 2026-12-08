/**
 * Maps an Airtable "Digital Twins" record to what Open Brain stores.
 *
 * Two parts, kept apart on purpose:
 *  - publicPersona: the one field written to be public-safe. It is the only
 *    twin text the public chat ever sees.
 *  - privateProfile: the rest of the record. It is shown only to the signed-in
 *    operator, never to visitors.
 *
 * Pure functions, so the same mapping is unit-tested and used by the sync.
 * No twin text lives in this repository: the content stays in Airtable and in
 * the Convex database.
 */
export const TWIN_FIELD_IDS = {
  name: "fldUNk8aml2R6bzCB",
  seat: "fldaFFHx6dWoJSC6Q",
  twinBasis: "fldJhFm8M5mnXkUxM",
  pathAndPrinciples: "fldIU7WimfBFPftJi",
  publicVoice: "fldozKQTJigTaATwl",
  howToSpeak: "fldB6bSY4O2O3OnOO",
  status: "fldI5pgZ0o56O6IbR",
  publicPersona: "fld8lcOKBTRPxY196",
} as const;

export const MAX_PUBLIC_PERSONA_CHARS = 6000;
export const MAX_PRIVATE_PROFILE_CHARS = 60000;

export type MappedTwin = {
  name: string;
  status: string;
  publicPersona: string;
  privateProfile: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
}

function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, max).trimEnd() : value;
}

/** `fields` is the record's cell values keyed by field ID. */
export function mapAirtableTwin(fields: Record<string, unknown>): MappedTwin {
  const sections: Array<[string, string]> = [
    ["Twin basis", text(fields[TWIN_FIELD_IDS.twinBasis])],
    ["Path and principles", text(fields[TWIN_FIELD_IDS.pathAndPrinciples])],
    ["Positions and statements", text(fields[TWIN_FIELD_IDS.publicVoice])],
    ["How to speak in his path", text(fields[TWIN_FIELD_IDS.howToSpeak])],
  ];

  const privateProfile = sections
    .filter(([, body]) => body.length > 0)
    .map(([title, body]) => `## ${title}\n${body}`)
    .join("\n\n");

  return {
    name: text(fields[TWIN_FIELD_IDS.name]),
    status: text(fields[TWIN_FIELD_IDS.status]),
    publicPersona: clip(
      text(fields[TWIN_FIELD_IDS.publicPersona]),
      MAX_PUBLIC_PERSONA_CHARS,
    ),
    privateProfile: clip(privateProfile, MAX_PRIVATE_PROFILE_CHARS),
  };
}

/** The stored twin row, without Convex's own fields. */
export type StoredTwin = {
  key: string;
  airtableRecordId: string;
  name: string;
  status?: string;
  publicPersona: string;
  privateProfile?: string;
  /**
   * Set when the operator withdrew the public persona. While set, visitors get
   * no twin text at all, whatever the stored copy says. Only the operator
   * clears it; a sync never does.
   */
  publicWithdrawnAt?: number;
  syncedAt: number;
  source: "seed" | "airtable";
};

export type TwinUpdate = {
  name?: string;
  status?: string;
  publicPersona?: string;
  privateProfile?: string;
  appendPrivate?: boolean;
  source: "seed" | "airtable";
};

export const TWIN_KEY = "ben";
export const DEFAULT_TWIN_RECORD_ID = "rec0AouVc4zcDLaHn";

/** What visitors may see: the persona, or null when withdrawn or empty. */
export function publicPersonaOf(twin: StoredTwin | null | undefined): string | null {
  if (!twin || twin.publicWithdrawnAt !== undefined) return null;
  const persona = twin.publicPersona.trim();
  return persona ? twin.publicPersona : null;
}

/**
 * Merges an update into the stored row. Empty values never replace stored
 * ones, so a partial or failed read keeps the last good copy. The withdrawal
 * mark is carried over untouched.
 */
export function mergeTwinUpdate(
  existing: StoredTwin | null,
  args: TwinUpdate,
  now: number,
  recordId: string = DEFAULT_TWIN_RECORD_ID,
): StoredTwin {
  const privateProfile = !args.privateProfile
    ? existing?.privateProfile
    : args.appendPrivate
      ? `${existing?.privateProfile ?? ""}${args.privateProfile}`
      : args.privateProfile;

  const doc: StoredTwin = {
    key: TWIN_KEY,
    airtableRecordId: recordId,
    name: args.name || existing?.name || "",
    status: args.status || existing?.status,
    publicPersona: (args.publicPersona || existing?.publicPersona || "").slice(
      0,
      MAX_PUBLIC_PERSONA_CHARS,
    ),
    privateProfile: privateProfile?.slice(0, MAX_PRIVATE_PROFILE_CHARS),
    syncedAt: now,
    source: args.source,
  };
  if (existing?.publicWithdrawnAt !== undefined) {
    doc.publicWithdrawnAt = existing.publicWithdrawnAt;
  }
  return doc;
}

/** Operator action: withdraw (true) or republish (false) the public persona. */
export function setWithdrawn(
  existing: StoredTwin,
  withdrawn: boolean,
  now: number,
): StoredTwin {
  const doc: StoredTwin = { ...existing };
  if (withdrawn) {
    doc.publicWithdrawnAt = existing.publicWithdrawnAt ?? now;
  } else {
    delete doc.publicWithdrawnAt;
  }
  return doc;
}
