import type { SlackBuiltinsConfig } from "@dynamicagents/gates-builtins/slack";
import type { GateOptions } from "@dynamicagents/gates-core";

/**
 * The two agents this gate comes with: Agents Admin, in the admin channel, and
 * onboarding, in direct messages.
 *
 * - `model` has to call tools. Its id is a catalogue slug, `<provider>/<model>`,
 *   or `@cf/<org>/<model>` for Workers AI. An OpenAI model can be named by its
 *   family instead, `openai/` and one of $MODEL_FAMILIES,
 *   which moves to its newest model with `@dynamicagents/agents-harnesses`. Only an
 *   `openai/…` model takes an `effort`. Every id is at
 *   $MODELS_URL
 * - `addToSoul`, optional, is text for the end of that agent's soul, which is its
 *   system prompt. It adds and never replaces, and nobody can change it from Slack.
 *   Onboarding's is the place to say how to reach the people who run the agents.
 * - `avatarModel`, optional and Agents Admin's alone, is the text-to-image model it
 *   makes avatars with, and in `input` what else to send it. Left out, that is
 *   OpenAI's `gpt-image-2.6-flare` at medium quality.
 *
 * No model has a credential here: README.md says how they are paid for.
 */
export const BUILTINS = {
  // $block BUILTINS
} satisfies SlackBuiltinsConfig;

/**
 * What this gate decides for every agent on it. Its address, its workspace and its
 * admin channel are in `wrangler.jsonc`.
 */
export const GATE_POLICY = {
  /**
   * How long a question an agent asked stays open before the gate closes it and
   * tells the agent. Long enough that no approval is dropped over a weekend.
   */
  hitlTtlSeconds: 7 * 24 * 60 * 60,

  /**
   * How long an agent registered without a deadline has for one leg of a task
   * before the gate stops it and says so in the thread. The clock stops while the
   * task waits for a person, whose answer starts a new leg.
   */
  defaultTaskDeadlineSeconds: 60 * 60,

  /**
   * How long the gate remembers a task. More than `hitlTtlSeconds`, since an answer
   * has to find the task that asked.
   */
  taskRetentionSeconds: 30 * 24 * 60 * 60,

  /**
   * Which messages share one session with an agent registered without a scope:
   * `"channel"`, `"thread"`, or `"agent"` for everything it is ever sent.
   */
  defaultContextScope: "channel"
} as const satisfies Omit<GateOptions, "publicOrigin" | "adminChannelId">;
