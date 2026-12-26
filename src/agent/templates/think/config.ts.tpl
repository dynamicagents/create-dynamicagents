import type { Reconcile } from "@dynamicagents/agents-core/workflow";

/**
 * What this agent runs with: its model, when an A2A context's history compacts, and
 * how long a task waits on its run. What the agent *is* lives in its
 * Definition instead (`./defaults.ts`), which it and its people edit live;
 * this file is what only a deploy changes.
 */

/**
 * The model its turns run on: a catalogue slug, `<provider>/<model>`, or
 * `@cf/<org>/<model>` for Workers AI. Every id is at
 * $MODELS_URL
 *
 * An OpenAI model can be named by its family instead, `openai/` and one of
 * $MODEL_FAMILIES, which moves to its newest model with
 * `@dynamicagents/agents-harnesses`. A full id stays on that model.
 *
 * There is no model credential in this project. The `AI` binding reaches AI
 * Gateway, and another provider's model is paid for by a key stored on the
 * gateway, or else by the account's credits.
 */
// $block MODEL_ID

/**
 * The reasoning effort its turns run at, for an `openai/*` model, which the
 * Responses API reads as `reasoning.effort`. Another provider's model takes
 * none.
 */
// $block REASONING_EFFORT

/** Compact an A2A context's history once its estimate crosses this. */
export const COMPACT_AFTER_TOKENS = $COMPACT_AFTER_TOKENS;

/** The recent tail a compaction keeps word for word. */
export const KEEP_RECENT_TOKENS = $KEEP_RECENT_TOKENS;

/**
 * How long a task's workflow waits for its run's next event before it asks
 * the agent, and how long it keeps asking before it fails the task.
 */
export const RECONCILE: Reconcile = {
  afterMs: 5 * 60_000,
  maxMs: 30 * 60_000
};
