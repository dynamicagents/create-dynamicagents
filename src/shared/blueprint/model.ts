/**
 * The model a turn on Think's loop runs on, as a blueprint names one, and the
 * words any model field is described in.
 */
import * as z from "zod";
import {
  MODELS,
  MODELS_URL,
  MODEL_FAMILIES,
  type RecommendedModel
} from "@/train";
import { oneOf } from "@/shared/templates/text";

/**
 * A Workers AI `@cf/<org>/<model>`, or the `<provider>/<model>` AI Gateway
 * reaches another provider's model by. Under `openai/`, a bare word has to be a
 * family, so a mistyped one fails here, while a well-formed id nobody serves
 * passes and fails on the first turn.
 */
export const GATEWAY_MODEL_RE = new RegExp(
  `^(?:openai/(?:${MODEL_FAMILIES.codex.join("|")}|(?:[0-9]|[a-z]+[0-9._-])[a-z0-9._-]*)|(?!openai/)(?:@cf/)?[a-z0-9][a-z0-9._-]*/[a-z0-9][a-z0-9._-]*)$`
);

/** What {@link GATEWAY_MODEL_RE} takes, in words. */
export const GATEWAY_MODEL_HINT = `A catalogue slug, \`<provider>/<model>\`, or \`@cf/<org>/<model>\` for Workers AI. An OpenAI model can be a family instead: ${oneOf(MODEL_FAMILIES.codex.map((family) => `openai/${family}`))}.`;

/** The recommended models, as a comment lists them. */
export const recommended = (models: readonly RecommendedModel[]): string =>
  models
    .map(
      (model, i) =>
        `\`${model.id}\`${model.effort === undefined ? "" : ` at effort \`${model.effort}\``}, ${model.note}${i === 0 ? " (this file's default)" : ""}`
    )
    .join("; ");

/** What naming a family gets, against naming an id: `source` is what moves it. */
export const familyOrId = (source: string): string =>
  `A family moves to its newest model when the project updates ${source}, and a full id stays on that model.`;

/** The model, and the effort only OpenAI's take. */
export const GATEWAY_MODEL = z
  .strictObject({
    id: z
      .string()
      .regex(GATEWAY_MODEL_RE, GATEWAY_MODEL_HINT)
      .meta({
        description: `${GATEWAY_MODEL_HINT} ${familyOrId("`@dynamicagents/agents-harnesses`")} Recommended: ${recommended(MODELS.think)}. Every id is at ${MODELS_URL}`
      }),
    effort: z
      .string()
      .regex(/^[a-z]+$/, "One word, like `high`.")
      .optional()
      .meta({
        description:
          "The reasoning effort its turns run at, like `high` or `max`, for an `openai/*` model only. Leave it out for any other."
      })
  })
  .superRefine((model, ctx) => {
    if (model.effort !== undefined && !model.id.startsWith("openai/")) {
      ctx.addIssue({
        code: "custom",
        path: ["effort"],
        message:
          "Only an `openai/*` model takes an effort here. Leave it out for this one."
      });
    }
  });
