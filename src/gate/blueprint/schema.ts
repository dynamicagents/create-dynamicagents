/**
 * What a gate's blueprint is, per adapter: the one statement of it that the
 * published JSON Schemas, the starter's comments and the validator all read, as
 * `src/agent/blueprint/schema.ts` is an agent's, which says why it is zod and why
 * every object is strict.
 *
 * It asks for what nobody can guess: the gate's name and address, its Slack app,
 * and what each of its own agents runs on. How long a prompt or a task waits, and
 * how long a task is kept, are in the project's `src/config.ts`, at the values
 * most gates want.
 */
import * as z from "zod";
import { ADDRESS_RE, addressProblem, nameMismatch } from "@/gate/address";
import {
  GATE_NAME_MAX,
  GATE_NAME_MIN,
  GATE_NAME_RE,
  validateGateName
} from "@/gate/names";
import { ADAPTERS, type Adapter } from "@/gate/spec";
import { ONE_LINE, authored, authoredAs } from "@/shared/blueprint/fields";
import { GATEWAY_MODEL } from "@/shared/blueprint/model";
import { schemaFile } from "@/shared/blueprint/starter";
import { MODELS_URL } from "@/train";

const NAME = authoredAs("the gate's name", validateGateName).meta({
  description: `The Worker's name and the directory's, like \`acme-gate\`: lowercase words joined by single dashes, ${GATE_NAME_MIN} to ${GATE_NAME_MAX} characters. Every Workflow's name starts with it, and Cloudflare keeps those per account, so no two gates of one account share it.`,
  // For an editor, which reads no refinement.
  pattern: GATE_NAME_RE.source,
  minLength: GATE_NAME_MIN,
  maxLength: GATE_NAME_MAX
});

const ADDRESS = authoredAs("the gate's address", addressProblem).meta({
  description:
    "The gate's one address, which agents trust it by: `https://` and a host, with nothing after it. On `workers.dev` it is the gate's name, then your account's, like `https://acme-gate.acme.workers.dev`. For production, use a domain of your own that is on your Cloudflare account. Changing it later is a move: the project's README has the steps.",
  pattern: ADDRESS_RE.source
});

/** Slack's limit on an app's name. Its bot, which is called the same, may have 80. */
export const APP_NAME_MAX = 35;

/** The two ids, as `@dynamicagents/gates-adapters/slack` checks them. */
const TEAM_ID = /^T[A-Z0-9]{8,}$/;
const CHANNEL_ID = /^[CG][A-Z0-9]{8,}$/;

const matches =
  (rule: RegExp, otherwise: string) =>
  (value: string): string | undefined =>
    rule.test(value) ? undefined : otherwise;

const SLACK = z
  .strictObject({
    appName: authoredAs("the app's name in Slack", (value) => {
      if (!ONE_LINE.test(value.trim())) return "One line, with no line breaks.";
      // Characters, as an editor counts `maxLength`, rather than UTF-16 units.
      return [...value.trim()].length > APP_NAME_MAX
        ? `At most ${APP_NAME_MAX} characters, which is Slack's limit.`
        : undefined;
    }).meta({
      description: `The app's name in Slack and its bot's, which people mention, like \`Acme Agents\`. Up to ${APP_NAME_MAX} characters.`,
      pattern: ONE_LINE.source,
      maxLength: APP_NAME_MAX
    }),
    teamId: authoredAs(
      "the workspace's id",
      matches(
        TEAM_ID,
        "A workspace's id, like `T0123456789`, not its name or its address. Open the workspace in a browser: it is after `app.slack.com/client/`."
      )
    ).meta({
      description:
        "The one workspace the gate serves, by its id: the `T…` in its address in a browser, after `app.slack.com/client/`. A gate keeps its workspace for good.",
      pattern: TEAM_ID.source
    }),
    adminChannelId: authoredAs(
      "the admin channel's id",
      matches(
        CHANNEL_ID,
        "A channel's id, like `C0123456789`, not its name. Slack shows it in the channel's details, at the end of the About tab."
      )
    ).meta({
      description:
        "The admin channel, by its id: Slack shows it in the channel's details, at the end of the About tab. Whoever can post there administers the gate and every agent on it, so create a private channel for it first.",
      pattern: CHANNEL_ID.source
    })
  })
  .meta({ description: "The Slack app, and the workspace it is for." });

const addToSoul = (description: string) =>
  authored("what to add, or leave the field out")
    .optional()
    .meta({ description });

/** A key of a model's `input`, which the project writes as a property's name. */
const INPUT_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

const AVATAR_MODEL = z
  .strictObject({
    id: z
      .string()
      .regex(
        /^(?:@cf\/)?[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/,
        "A catalogue slug, `<provider>/<model>`, or `@cf/<org>/<model>` for Workers AI."
      )
      .meta({
        description: `A text-to-image model that takes a \`prompt\` and answers with one \`image\`, as its catalogue slug. Every id is at ${MODELS_URL}`
      }),
    input: z
      .record(
        z.string().regex(INPUT_KEY, "Letters, digits and `_`."),
        z.union([z.string(), z.number(), z.boolean()])
      )
      .optional()
      .meta({
        description:
          "What else to send it, like its `aspect_ratio`, by the names on that model's page. Each is a text, a number, or true or false."
      })
  })
  .optional()
  .meta({
    description:
      "What it makes agents' avatars with. Left out, OpenAI's `gpt-image-2.6-flare` at medium quality."
  });

const BUILTINS = z
  .strictObject({
    admin: z
      .strictObject({
        model: GATEWAY_MODEL.meta({ description: "The model it runs on." }),
        addToSoul: addToSoul(
          "Text for the end of its soul, which is its system prompt: house rules, like how to name an agent. It adds to what it knows and replaces nothing."
        ),
        avatarModel: AVATAR_MODEL
      })
      .meta({
        description:
          "Agents Admin, which manages the gate's agents from the admin channel."
      }),
    onboarding: z
      .strictObject({
        model: GATEWAY_MODEL.meta({ description: "The model it runs on." }),
        addToSoul: addToSoul(
          'Text for the end of its soul. The place to say how to reach the people who run the agents: on its own it says "the admin channel", without naming it, since most people can\'t see a private one.'
        )
      })
      .meta({
        description:
          "Onboarding, which answers whoever sends the app a direct message."
      })
  })
  .meta({ description: "The two agents every gate on Slack comes with." });

/** What a blueprint says of each adapter: the note on it, and its own fields. */
const BY_ADAPTER = {
  slack: {
    note: "Where people reach the gate. `slack`: an app in one Slack workspace, in channels and direct messages.",
    fields: { slack: SLACK }
  }
} satisfies Record<Adapter, { note: string; fields: z.ZodRawShape }>;

/** The blueprint schema for a gate on `adapter`. */
export const gateSchema = (adapter: Adapter) =>
  z
    .strictObject({
      $schema: z
        .string()
        .optional()
        .meta({ description: "The schema editors check this file against." }),
      kind: z
        .literal("gate")
        .meta({ description: "What this blueprint creates." }),
      adapter: z
        .literal(adapter)
        .meta({ description: BY_ADAPTER[adapter].note }),
      name: NAME,
      address: ADDRESS,
      ...BY_ADAPTER[adapter].fields,
      builtins: BUILTINS
    })
    .superRefine(({ name, address }, ctx) => {
      // Two fields that agree, asked once each is right on its own.
      if (validateGateName(name) !== undefined) return;
      if (addressProblem(address) !== undefined) return;
      const message = nameMismatch(address, name.trim());
      if (message !== undefined) {
        ctx.addIssue({ code: "custom", path: ["address"], message });
      }
    })
    .meta({ title: `A Dynamic Agents gate on ${adapter}` });

/** What a valid blueprint parses to. */
export type GateBlueprint = z.infer<ReturnType<typeof gateSchema>>;

/** The JSON Schema a blueprint for `adapter` is checked against in an editor. */
export const jsonSchemaOf = (adapter: Adapter): Record<string, unknown> =>
  z.toJSONSchema(gateSchema(adapter)) as Record<string, unknown>;

/** Every published schema, by the file name it ships under. */
export const SCHEMA_FILES = ADAPTERS.map((adapter) => ({
  adapter,
  file: schemaFile("gate", adapter)
}));
