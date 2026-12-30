import type { SlackBuiltinsConfig } from "@dynamicagents/gates-builtins/slack";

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
 *   `$AVATAR_MODEL` at medium quality.
 *
 * No model has a credential here: README.md says how they are paid for.
 */
export const BUILTINS = {
  // $block BUILTINS
} satisfies SlackBuiltinsConfig;
