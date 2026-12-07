/**
 * The one place the chat model is chosen.
 *
 * Override with ANTHROPIC_CHAT_MODEL on the host without a code change.
 * Thinking is left on its default (adaptive) and depth is set with effort:
 * "low" suits a conversational, latency-sensitive chat.
 */
export const DEFAULT_CHAT_MODEL = "claude-sonnet-5-5";

export const CHAT_MODEL =
  process.env.ANTHROPIC_CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL;

export const CHAT_EFFORT = "low" as const;

/** Thinking tokens count toward this cap, so it is well above a chat reply. */
export const CHAT_MAX_TOKENS = 4096;

export const CHAT_MAX_TOOL_HOPS = 4;

/** Longest visitor message the public endpoint accepts. */
export const CHAT_MAX_MESSAGE_CHARS = 4000;

/** Label shown on the site so the page never drifts from the code. */
export const CHAT_MODEL_LABEL = "Claude Sonnet 5.5";
