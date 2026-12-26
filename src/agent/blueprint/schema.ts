/**
 * What a blueprint is, per kind and harness: the one statement of it that the
 * published JSON Schemas, the starter's comments and the validator all read.
 *
 * zod rather than a hand-written schema and a hand-written walk beside it,
 * because three readers of one shape drift apart the first time one of them is
 * edited alone. `z.toJSONSchema()` writes `schemas/*.schema.json` (held current
 * by `./schema.spec.ts`), `./starter.ts` prints each field's `description` as
 * its comment, and `./read.ts` validates with `safeParse`. zod is compiled into
 * the bundle, like `@clack/prompts`: see `BUNDLED` in
 * `scripts/verify-package.mjs`.
 *
 * Every object is strict, so a key this does not know is named rather than
 * ignored: a blueprint is written by people and by agents, and a misspelt key
 * silently dropped is an agent without what its author asked for.
 */
// A namespace import, not `{ z }`: that object carries every locale's messages,
// and bundles at four times the size.
import * as z from "zod";
import {
  MODEL_ID_HINT,
  MODEL_ID_RE,
  TENANT_MAX,
  TENANT_MIN,
  TENANT_RE,
  validateTenant
} from "../names";
import { COMPACTION_DEFAULTS, HARNESSES, type Harness } from "../spec";
import {
  DESCRIPTION_MAX,
  ONE_LINE,
  PLACEHOLDER,
  lineBreakProblem,
  oneLineProblem
} from "./text";
import { MODELS, MODELS_URL, PROVIDER_MODELS_URL } from "../../train";

/** The kinds a blueprint describes. One today, and the CLI's first question. */
export const KINDS = ["agent"] as const;

export type BlueprintKind = (typeof KINDS)[number];

/** A string an author writes, refused while it still holds the starter's placeholder. */
const authored = (what: string) =>
  z.string().superRefine((value, ctx) => {
    if (value.trim().startsWith(PLACEHOLDER)) {
      ctx.addIssue({
        code: "custom",
        message: `Still the starter's placeholder: write ${what}.`
      });
    } else if (value.trim() === "") {
      ctx.addIssue({ code: "custom", message: `Write ${what}.` });
    }
  });

const NAME = authored("this agent's tenant id")
  .superRefine((value, ctx) => {
    if (value.trim().startsWith(PLACEHOLDER) || value.trim() === "") return;
    const problem = validateTenant(value);
    if (problem !== undefined)
      ctx.addIssue({ code: "custom", message: problem });
  })
  .meta({
    description:
      "The tenant id: lowercase words joined by single dashes, each starting with a letter, 2 to 32 characters, like `support` or `release-notes`. The Worker, the directory, every class and binding, and the id a gate registers the agent under derive from it, so it is awkward to change later.",
    // For an editor, which reads no refinement: the same rule's first half.
    pattern: TENANT_RE.source,
    minLength: TENANT_MIN,
    maxLength: TENANT_MAX
  });

/** A card skill's id, as the card takes one. */
const CARD_SKILL_ID = /^[a-z0-9][a-z0-9-]*$/;

const CARD_SKILL = z
  .strictObject({
    id: authored("the skill's id")
      .superRefine((value, ctx) => {
        if (value.trim().startsWith(PLACEHOLDER) || value.trim() === "") return;
        if (!CARD_SKILL_ID.test(value)) {
          ctx.addIssue({
            code: "custom",
            message:
              "Lowercase letters, digits and dashes, like `answer-questions`."
          });
        }
      })
      .meta({
        description:
          "Unique on the card: lowercase letters, digits and dashes, like `answer-questions`.",
        pattern: CARD_SKILL_ID.source
      }),
    name: authored("the skill's name").meta({
      description: "What the skill is called, in a few words."
    }),
    description: authored("what the skill does").meta({
      description: "What the agent does when asked for this skill."
    }),
    tags: z
      .array(z.string())
      .meta({ description: "Words a caller might search for. May be empty." }),
    examples: z.array(z.string()).meta({
      description: "Requests a person might send for this skill. May be empty."
    })
  })
  .meta({ description: "One thing the agent can be asked to do." });

const CARD = z
  .strictObject({
    displayName: authored("the name on the agent's card")
      .superRefine((value, ctx) => {
        const problem = lineBreakProblem(value);
        if (problem !== undefined) {
          ctx.addIssue({ code: "custom", message: problem });
        }
      })
      .meta({
        description:
          "The name a gate shows for this agent, on one line, like `Support Agent`.",
        pattern: ONE_LINE.source
      }),
    description: authored("one line saying what the agent does")
      .superRefine((value, ctx) => {
        const problem = oneLineProblem(value);
        if (problem !== undefined) {
          ctx.addIssue({ code: "custom", message: problem });
        }
      })
      .meta({
        description: `One line, up to ${DESCRIPTION_MAX} characters, saying what the agent does. It goes on the card and in the deployment's stub card.`,
        pattern: ONE_LINE.source,
        maxLength: DESCRIPTION_MAX
      }),
    skills: z
      .array(CARD_SKILL)
      .min(1, "List at least one skill: the card says what the agent does.")
      .superRefine((skills, ctx) => {
        const ids = skills.map((skill) => skill.id);
        const twice = ids.find((id, i) => ids.indexOf(id) !== i);
        if (twice !== undefined) {
          ctx.addIssue({
            code: "custom",
            message: `Two skills have the id \`${twice}\`.`
          });
        }
      })
      .meta({
        description:
          "What the agent advertises it can do. A capability below that comes with a skill adds it itself."
      })
  })
  .meta({ description: "The agent's A2A card: what a gate shows for it." });

/** An MCP server's name, as core checks it: `MCP_NAME` in its `definition.ts`. */
const FOLDER_NAME = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

/** A value of one line, which may not be blank. */
const oneLine = (what: string) =>
  z.string().superRefine((value, ctx) => {
    if (value.trim() === "") {
      ctx.addIssue({ code: "custom", message: `Write ${what}.` });
    } else if (!ONE_LINE.test(value)) {
      ctx.addIssue({
        code: "custom",
        message: "One line, with no line breaks."
      });
    }
  });

/**
 * What the `skills` library reads as a pattern rather than a name (its
 * `isSkillGlob`), which would select every skill it matches.
 */
const SKILL_PATTERN = /[*?[\]{}]|[!+@]\(/;

const SKILL_SOURCE = z
  .strictObject({
    source: oneLine("where the skill is")
      .superRefine((value, ctx) => {
        // A token in a URL would be in a file that is shared, and the `skills`
        // library records no URL that has one, so `npx skills update` could
        // never find the skill again. git's own sign-in reaches a private one.
        if (!/^https?:\/\//i.test(value.trim())) return;
        try {
          const url = new URL(value.trim());
          if (url.username !== "" || url.password !== "") {
            ctx.addIssue({
              code: "custom",
              message:
                "No username or token in it: git's own sign-in, or `gh`'s, reaches a private repository."
            });
          }
        } catch {
          ctx.addIssue({ code: "custom", message: "Not a URL." });
        }
      })
      .meta({
        description:
          "Where the skill is, in any form `npx skills add` takes: `owner/repo`, `owner/repo@skill`, a GitHub or GitLab URL (a folder's `/tree/<ref>/<path>` too), any git URL, or a folder on this machine, relative to this file, like `./skills/release-notes`. One from a repository is fetched as `npx skills add` fetches it, and `skills-lock.json` in the agent's folder records where from, so `npx skills update` updates it there. A folder is copied, and the project owns it from then on.",
        pattern: ONE_LINE.source
      }),
    skill: oneLine("the skill's name")
      .refine((name) => !SKILL_PATTERN.test(name), {
        error:
          "One skill's name, not a pattern: `*` or a glob would take several. Add an entry for each one you want."
      })
      .optional()
      .meta({
        description:
          "Which skill, by its name, when the source holds more than one: a name, not `*` or a glob. Left out, the source holds exactly one.",
        pattern: ONE_LINE.source
      }),
    ref: oneLine("a branch, tag or commit").optional().meta({
      description:
        "For a repository: the branch, tag or commit to fetch, and the one `npx skills update` follows. Left out, its default branch. A folder has none.",
      pattern: ONE_LINE.source
    })
  })
  .meta({
    description:
      "A skill the agent starts with: fetched when the project is created, into the agent's folder, and checked the way core checks one."
  });

/** One entry of a blueprint's `definition.skills`. */
export type SkillEntry = z.infer<typeof SKILL_SOURCE>;

const MCP_SERVER = z
  .strictObject({
    name: z
      .string()
      .regex(
        FOLDER_NAME,
        "1 to 64 lowercase letters, digits and dashes, not starting or ending with a dash."
      )
      .meta({ description: "What the agent and its people call the server." }),
    url: z
      .string()
      .superRefine((value, ctx) => {
        let url: URL;
        try {
          url = new URL(value);
        } catch {
          ctx.addIssue({ code: "custom", message: "Not a URL." });
          return;
        }
        if (url.protocol !== "https:") {
          ctx.addIssue({ code: "custom", message: "An https URL." });
        } else if (url.username !== "" || url.password !== "") {
          ctx.addIssue({
            code: "custom",
            message:
              "No username or password in it: anybody talking to the agent can read its Definition."
          });
        }
      })
      .meta({
        description:
          "An https URL with no credential in it: anybody talking to the agent can read its Definition."
      }),
    transport: z
      .enum(["streamable-http", "sse"])
      .meta({ description: "`streamable-http`, or `sse` for an older server." })
  })
  .meta({ description: "An MCP server the agent's sessions connect to." });

const DEFINITION = z
  .strictObject({
    soul: authored("who the agent is").meta({
      description:
        "Who the agent is and how it works, in its own words. Short: the tools describe themselves, so the soul need not. It is the agent's starting point, which it and its people can edit live once it runs."
    }),
    skills: z
      .array(SKILL_SOURCE)
      .superRefine((entries, ctx) => {
        const keys = entries.map((entry) =>
          JSON.stringify([entry.source.trim(), entry.skill?.trim() ?? ""])
        );
        keys.forEach((key, i) => {
          const first = keys.indexOf(key);
          if (first !== i) {
            ctx.addIssue({
              code: "custom",
              path: [i],
              message: `The same skill as \`definition.skills[${first}]\`. List each one once.`
            });
          }
        });
      })
      .meta({
        description:
          "Skills it starts with, in Agent Skills format, each fetched or copied when the project is created. Often none: an agent writes its own as it works."
      }),
    mcpServers: z
      .array(MCP_SERVER)
      .superRefine(uniqueNames("MCP servers"))
      .meta({ description: "MCP servers it starts connected to. Often none." })
  })
  .meta({
    description:
      "What the agent *is* when it first starts: core's Definition defaults. The agent edits them live from there, and an unedited part follows each deploy."
  });

function uniqueNames(what: string) {
  return (items: readonly { name: string }[], ctx: z.RefinementCtx): void => {
    const names = items.map((item) => item.name);
    const twice = names.find((name, i) => names.indexOf(name) !== i);
    if (twice !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: `Two ${what} are named \`${twice}\`.`
      });
    }
  };
}

/** The recommended models for `harness`, as a comment lists them. */
const recommended = (harness: Harness): string =>
  MODELS[harness]
    .map(
      (model, i) =>
        `\`${model.id}\`${"effort" in model ? ` at effort \`${model.effort}\`` : ""}, ${model.note}${i === 0 ? " (this file's default)" : ""}`
    )
    .join("; ");

/** What naming a family gets, against naming an id: `source` is what moves it. */
const familyOrId = (source: string): string =>
  `A family moves to its newest model when the project updates ${source}, and a full id stays on that model.`;

const MODEL = {
  think: z
    .strictObject({
      id: z
        .string()
        .regex(MODEL_ID_RE.think, MODEL_ID_HINT.think)
        .meta({
          description: `${MODEL_ID_HINT.think} ${familyOrId("`@dynamicagents/agents-harnesses`")} Recommended: ${recommended("think")}. Every id is at ${MODELS_URL}`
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
    }),
  "claude-code": z.strictObject({
    id: z
      .string()
      .regex(MODEL_ID_RE["claude-code"], MODEL_ID_HINT["claude-code"])
      .meta({
        description: `${MODEL_ID_HINT["claude-code"]} ${familyOrId("its Claude Code version")} Recommended: ${recommended("claude-code")}. Every id is at ${PROVIDER_MODELS_URL["claude-code"]}`
      }),
    effort: z.enum(["low", "medium", "high", "xhigh", "max"]).optional().meta({
      description:
        "Claude Code's `--effort`: `low`, `medium`, `high`, `xhigh` or `max`. A model without the level runs at `high`."
    })
  }),
  codex: z.strictObject({
    id: z
      .string()
      .regex(MODEL_ID_RE.codex, MODEL_ID_HINT.codex)
      .meta({
        description: `${MODEL_ID_HINT.codex} ${familyOrId("`@dynamicagents/agents-harnesses`")} An id has to be one AI Gateway serves: a model the API does not serve yet is refused (error 2049). Recommended: ${recommended("codex")}. Every id is at ${PROVIDER_MODELS_URL.codex}`
      }),
    effort: z
      .string()
      .regex(/^[a-z]+$/, "One word, like `high`.")
      .optional()
      .meta({
        description:
          "Codex's `model_reasoning_effort`: one of the levels the model lists, like `low`, `medium`, `high` or `xhigh`. Left out, the model's default."
      })
  })
} as const;

/** A token count as a person reads it: `400,000`. */
const tokens = (count: number): string => count.toLocaleString("en-US");

const COMPACTION = z
  .strictObject({
    afterTokens: z
      .number()
      .int()
      .positive()
      .optional()
      .meta({
        description: `Compact an A2A context's history once it passes this many tokens: a long history is re-sent on every call of a turn. Keep it under the model's context window. Left out, ${tokens(COMPACTION_DEFAULTS.afterTokens)}.`,
        default: COMPACTION_DEFAULTS.afterTokens
      }),
    keepRecentTokens: z
      .number()
      .int()
      .positive()
      .optional()
      .meta({
        description: `How much of an A2A context's most recent history a compaction keeps word for word. Less than \`afterTokens\`. Left out, ${tokens(COMPACTION_DEFAULTS.keepRecentTokens)}.`,
        default: COMPACTION_DEFAULTS.keepRecentTokens
      })
  })
  .superRefine((compaction, ctx) => {
    const { afterTokens, keepRecentTokens } = {
      ...COMPACTION_DEFAULTS,
      ...compaction
    };
    if (keepRecentTokens < afterTokens) return;
    // Said at the field the blueprint wrote, against the default it did not.
    ctx.addIssue(
      compaction.keepRecentTokens === undefined
        ? {
            code: "custom",
            path: ["afterTokens"],
            message: `More than \`keepRecentTokens\`, which is ${tokens(keepRecentTokens)} when left out, or every compaction keeps everything.`
          }
        : {
            code: "custom",
            path: ["keepRecentTokens"],
            message:
              compaction.afterTokens === undefined
                ? `Less than \`afterTokens\`, which is ${tokens(afterTokens)} when left out, or every compaction keeps everything.`
                : "Less than `afterTokens`, or every compaction keeps everything."
          }
    );
  })
  .optional()
  .meta({
    description:
      "When an A2A context's history compacts. Leave it out for the defaults, and add a field only to change it."
  });

const INSTANCE = z
  .union([
    z.enum(["lite", "standard-1", "standard-2", "standard-3", "standard-4"]),
    z.strictObject({
      vcpu: z.number().positive(),
      memoryMib: z.number().int().positive(),
      diskMb: z.number().int().positive()
    })
  ])
  .meta({
    description:
      "A container size: a named instance type (`lite`, `standard-1` to `standard-4`), or `{ vcpu, memoryMib, diskMb }`. Sizes and limits: https://developers.cloudflare.com/containers/platform-details/limits/"
  });

const CONTAINER = z.strictObject({ instance: INSTANCE }).meta({
  description:
    "The container each session runs in: one per A2A context, holding its checkout."
});

const CAPABILITIES = {
  think: z
    .strictObject({
      browser: z.boolean().meta({
        description:
          "Drive a real browser through Browser Rendering, writing code against a session that keeps its tabs, cookies and logins. Adds a `browse` skill to the card."
      })
    })
    .meta({ description: "What it can do beyond its own workspace." }),
  cli: z
    .strictObject({
      github: z.boolean().meta({
        description:
          "Reach GitHub as one account: `git` and `gh` in the container, the token added at egress so the container never holds it. Needs a `GITHUB_TOKEN` secret."
      })
    })
    .meta({ description: "What it can do beyond its container." })
} as const;

const COMMON = {
  $schema: z
    .string()
    .optional()
    .meta({ description: "The schema editors check this file against." }),
  kind: z
    .literal("agent")
    .meta({ description: "What this blueprint creates." }),
  name: NAME,
  card: CARD,
  definition: DEFINITION
};

const HARNESS_NOTE: Record<Harness, string> = {
  think:
    "The loop the agent runs in. `think`: Think's own loop, in a Durable Object, its files in that object's workspace. No container.",
  "claude-code":
    "The loop the agent runs in. `claude-code`: Claude Code, in a container per A2A context, its model reached through AI Gateway.",
  codex:
    "The loop the agent runs in. `codex`: Codex, in a container per A2A context, its model reached through AI Gateway."
};

/** The blueprint schema for an agent on `harness`. */
export function agentSchema(harness: Harness) {
  const fixed = z.literal(harness).meta({ description: HARNESS_NOTE[harness] });
  if (harness === "think") {
    return z
      .strictObject({
        ...COMMON,
        harness: fixed,
        model: MODEL.think.meta({ description: "The model its turns run on." }),
        capabilities: CAPABILITIES.think,
        compaction: COMPACTION
      })
      .meta({ title: "A Dynamic Agent on think" });
  }
  return z
    .strictObject({
      ...COMMON,
      harness: fixed,
      model: MODEL[harness].meta({ description: "The model the CLI runs." }),
      capabilities: CAPABILITIES.cli,
      container: CONTAINER
    })
    .meta({ title: `A Dynamic Agent on ${harness}` });
}

/** What a valid blueprint for `harness` parses to. */
export type AgentBlueprint = z.infer<ReturnType<typeof agentSchema>>;

/** The JSON Schema a blueprint for `harness` is checked against in an editor. */
export const jsonSchemaOf = (harness: Harness): Record<string, unknown> =>
  z.toJSONSchema(agentSchema(harness)) as Record<string, unknown>;

/** Every published schema, by the file name it ships under. */
export const SCHEMA_FILES = HARNESSES.map((harness) => ({
  harness,
  file: `agent.${harness}.schema.json`
}));
