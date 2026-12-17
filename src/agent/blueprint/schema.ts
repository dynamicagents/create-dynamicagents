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
import { MODEL_ID_RE, PROVIDER_MODEL_ID_RE, validateTenant } from "../names";
import { HARNESSES, type Harness } from "../spec";
import {
  DESCRIPTION_MAX,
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
      "The tenant id: lowercase words joined by single dashes, 2 to 32 characters, like `support` or `release-notes`. The Worker, the directory, every class and binding, and the id a gate registers the agent under derive from it, so it is awkward to change later."
  });

const CARD_SKILL = z
  .strictObject({
    id: authored("the skill's id")
      .superRefine((value, ctx) => {
        if (value.trim().startsWith(PLACEHOLDER) || value.trim() === "") return;
        if (!/^[a-z0-9][a-z0-9-]*$/.test(value)) {
          ctx.addIssue({
            code: "custom",
            message:
              "Lowercase letters, digits and dashes, like `answer-questions`."
          });
        }
      })
      .meta({
        description:
          "Unique on the card: lowercase letters, digits and dashes, like `answer-questions`."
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
          "The name a gate shows for this agent, on one line, like `Support Agent`."
      }),
    description: authored("one line saying what the agent does")
      .superRefine((value, ctx) => {
        const problem = oneLineProblem(value);
        if (problem !== undefined) {
          ctx.addIssue({ code: "custom", message: problem });
        }
      })
      .meta({
        description: `One line, up to ${DESCRIPTION_MAX} characters, saying what the agent does. It goes on the card and in the deployment's stub card.`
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

const SKILL_FILE = z.strictObject({
  path: z.string().meta({
    description:
      "Relative to the skill's folder, with no `..`, `.`, empty segment or backslash in it. One file is `SKILL.md`."
  }),
  content: z.string().meta({ description: "The file's text, or base64." }),
  encoding: z
    .enum(["text", "base64"])
    .optional()
    .meta({ description: "`text` unless it is `base64`. `SKILL.md` is text." })
});

/**
 * What the Agent Skills spec takes as a skill's name, which core holds a
 * stored skill to (`skillProblem` in its `agent/definition.ts`, through
 * `agents/skills`): lowercase letters, digits and single hyphens.
 */
const SKILL_NAME = /^[a-z0-9](?:-?[a-z0-9]){0,63}$/;

/** A resource path as `agents/skills` takes one: inside the folder, plainly. */
const resourcePathProblem = (path: string): string | undefined =>
  path === "" ||
  path.startsWith("/") ||
  path.includes("\0") ||
  path.includes("\\") ||
  path.split("/").some((part) => part === "" || part === "." || part === "..")
    ? "A path inside the skill's folder: no leading `/`, no `..`, `.` or empty segment, no backslash."
    : undefined;

/**
 * The frontmatter of a `SKILL.md`, as far as it matters here: the top-level
 * `name` and `description`. Read line by line rather than as YAML, which would
 * be a parser to bundle for two keys; core parses it whole when the agent
 * starts, and a project's wiring spec runs that start.
 */
function frontmatterProblem(content: string, name: string): string | undefined {
  const block = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content)?.[1];
  if (block === undefined) {
    return "`SKILL.md` starts with YAML frontmatter between `---` lines, setting `name` and `description`.";
  }
  const lines = block.split(/\r?\n/);
  const value = (key: string): string | undefined => {
    const at = lines.findIndex((line) => line.startsWith(`${key}:`));
    if (at === -1) return undefined;
    const inline = lines[at]!.slice(key.length + 1).trim();
    // A block scalar, `>` or `|`, holds its text on the indented lines after it.
    if (/^[>|][+-]?$/.test(inline)) {
      const rest: string[] = [];
      for (const line of lines.slice(at + 1)) {
        if (!/^\s+\S/.test(line)) break;
        rest.push(line.trim());
      }
      return rest.join(" ");
    }
    return inline.replace(/^(["'])(.*)\1$/, "$2");
  };
  const declared = value("name");
  if (declared !== name) {
    return `\`SKILL.md\`'s frontmatter sets \`name: ${name}\`, the skill's own name.`;
  }
  if (!value("description")) {
    return "`SKILL.md`'s frontmatter sets a `description`: what the skill is for, which the model reads.";
  }
  return undefined;
}

/** Whether `content` decodes as base64, the way core checks it. */
function decodes(content: string): boolean {
  try {
    atob(content);
    return true;
  } catch {
    return false;
  }
}

const DEFINITION_SKILL = z
  .strictObject({
    name: z
      .string()
      .max(64, "At most 64 characters.")
      .regex(
        SKILL_NAME,
        "Lowercase letters and digits, single hyphens between them."
      )
      .meta({
        description:
          "The skill's folder name: lowercase letters and digits, single hyphens between them."
      }),
    files: z.array(SKILL_FILE).min(1).meta({
      description:
        "The skill's files. One is `SKILL.md`: text, its YAML frontmatter setting `name` to the skill's name and a `description`."
    })
  })
  .superRefine((skill, ctx) => {
    const seen = new Set<string>();
    let markdown = false;
    skill.files.forEach((file, i) => {
      const at = (key: string) => ["files", i, key];
      if (seen.has(file.path)) {
        ctx.addIssue({
          code: "custom",
          path: at("path"),
          message: `Two files are at \`${file.path}\`.`
        });
      }
      seen.add(file.path);
      if (file.encoding === "base64" && !decodes(file.content)) {
        ctx.addIssue({
          code: "custom",
          path: at("content"),
          message: "Not base64."
        });
      }
      if (file.path === "SKILL.md") {
        markdown = true;
        const problem =
          file.encoding === "base64"
            ? "`SKILL.md` is text."
            : frontmatterProblem(file.content, skill.name);
        if (problem !== undefined) {
          ctx.addIssue({
            code: "custom",
            path: at(file.encoding === "base64" ? "encoding" : "content"),
            message: problem
          });
        }
        return;
      }
      const problem = resourcePathProblem(file.path);
      if (problem !== undefined) {
        ctx.addIssue({ code: "custom", path: at("path"), message: problem });
      }
    });
    if (!markdown) {
      ctx.addIssue({
        code: "custom",
        path: ["files"],
        message: "A skill needs a `SKILL.md`."
      });
    }
  })
  .meta({ description: "A skill in Agent Skills format." });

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
    skills: z.array(DEFINITION_SKILL).superRefine(uniqueNames("skills")).meta({
      description:
        "Skills it starts with, in Agent Skills format. Often none: an agent writes its own as it works."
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

const MODEL = {
  think: z
    .strictObject({
      id: z
        .string()
        .regex(
          MODEL_ID_RE,
          "A catalogue slug, `<provider>/<model>`, or `@cf/<org>/<model>` for Workers AI."
        )
        .meta({
          description: `A catalogue slug, \`<provider>/<model>\`, or \`@cf/<org>/<model>\` for Workers AI. Recommended: ${recommended("think")}. Every one is at ${MODELS_URL}`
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
      .regex(
        PROVIDER_MODEL_ID_RE,
        "Anthropic's own id, like `claude-opus-5-5`."
      )
      .meta({
        description: `Anthropic's own model id, which Claude Code is started with. Recommended: ${recommended("claude-code")}. Every one is at ${PROVIDER_MODELS_URL["claude-code"]}`
      }),
    effort: z.enum(["low", "medium", "high", "xhigh", "max"]).optional().meta({
      description:
        "Claude Code's `--effort`: `low`, `medium`, `high`, `xhigh` or `max`. A model without the level runs at `high`."
    })
  }),
  codex: z.strictObject({
    id: z
      .string()
      .regex(PROVIDER_MODEL_ID_RE, "OpenAI's own id, like `gpt-6-luna`.")
      .meta({
        description: `OpenAI's own model id, one AI Gateway serves: a model the API does not serve yet is refused (error 2049). Recommended: ${recommended("codex")}. Every one is at ${PROVIDER_MODELS_URL.codex}`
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

const COMPACTION = z
  .strictObject({
    afterTokens: z.number().int().positive().meta({
      description:
        "Compact the conversation once it passes this many tokens: a long history is re-sent on every call of a turn."
    }),
    keepRecentTokens: z.number().int().positive().meta({
      description:
        "How much of the most recent conversation a compaction keeps word for word. Less than `afterTokens`."
    })
  })
  .superRefine((compaction, ctx) => {
    if (compaction.keepRecentTokens >= compaction.afterTokens) {
      ctx.addIssue({
        code: "custom",
        path: ["keepRecentTokens"],
        message:
          "Less than `afterTokens`, or every compaction keeps everything."
      });
    }
  })
  .meta({ description: "When the conversation compacts." });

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
    "The container each session runs in: one per conversation, holding its checkout."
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
    "The loop the agent runs in. `claude-code`: Claude Code, in a container per conversation, its model reached through AI Gateway.",
  codex:
    "The loop the agent runs in. `codex`: Codex, in a container per conversation, its model reached through AI Gateway."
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
