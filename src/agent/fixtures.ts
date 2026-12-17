/**
 * The blueprints the specs generate projects from, read through the same path
 * the CLI reads a file through, so a fixture the CLI would refuse cannot reach
 * a template.
 *
 * Shared rather than written out per spec so that every spec covers the same
 * combinations: each harness with its capability and without it, a multi-word
 * tenant id, which is where a derived class or binding name goes wrong, and a
 * blueprint that fills every field the schema has.
 *
 * Not a `.spec.ts` file, and it does not need to be: a user installs one
 * bundle, and nothing but a spec imports this, so the bundle rooted at the bin
 * cannot reach it. `scripts/verify-package.mjs` skips it for the same reason.
 */
import { MODELS } from "../train";
import { readBlueprint } from "./blueprint/read";
import { specOf, type FetchedSkills } from "./blueprint/to-spec";
import { HARNESSES, type AgentSpec, type Harness, type Skill } from "./spec";

/**
 * A blueprint for `harness`, filled in as a person would fill a starter. The
 * model is the starter's own, read from `src/train.ts` rather than copied: a
 * fixture carrying its own model id is a spec that compares the pins with
 * themselves.
 */
export function blueprintFor(
  harness: Harness,
  tenant: string,
  capability: boolean
): Record<string, unknown> {
  const [model] = MODELS[harness];
  return {
    kind: "agent",
    harness,
    name: tenant,
    card: {
      displayName: "Support Agent",
      description: "Answers product questions from the handbook.",
      skills: [
        {
          id: "answer-questions",
          name: "Answer questions",
          description: "Answer a question about the product from the handbook.",
          tags: ["support"],
          examples: ["How do I reset my password?"]
        }
      ]
    },
    definition: {
      soul: "You answer product questions from the handbook.\n\nSay where in the handbook an answer comes from.",
      skills: [],
      mcpServers: []
    },
    model: {
      id: model.id,
      ...("effort" in model ? { effort: model.effort } : {})
    },
    ...(harness === "think"
      ? {
          capabilities: { browser: capability },
          compaction: { afterTokens: 100_000, keepRecentTokens: 20_000 }
        }
      : {
          capabilities: { github: capability },
          container: { instance: { vcpu: 2, memoryMib: 6144, diskMb: 8000 } }
        })
  };
}

/**
 * A blueprint as the CLI would read it, or a throw naming every problem, with
 * the skills its entries would have fetched: a spec reaches no network, and
 * `../cli/skills.spec.ts` is where fetching is held to what it fetched.
 */
export function specFrom(
  blueprint: Record<string, unknown>,
  fetched?: FetchedSkills
): AgentSpec {
  const harness = blueprint.harness as Harness;
  const read = readBlueprint(JSON.stringify(blueprint), {
    kind: "agent",
    harness
  });
  if (!read.ok) {
    throw new Error(
      `fixture: ${read.problems.map((p) => `${p.path}: ${p.message}`).join("; ")}`
    );
  }
  return specOf(read.blueprint, fetched);
}

/**
 * What a maximal blueprint sets per harness, each value unlike the starter's,
 * so a template that wrote the starter's value instead of the blueprint's is
 * told apart: another model or another effort, a CLI with no effort, sizes of
 * its own, and the capability on one CLI and off on the other.
 */
const MAXIMAL_RUN: Record<Harness, Record<string, unknown>> = {
  think: {
    model: { id: MODELS.think[1]!.id },
    capabilities: { browser: true },
    compaction: { afterTokens: 123_456, keepRecentTokens: 7_890 }
  },
  "claude-code": {
    model: { id: MODELS["claude-code"][1]!.id },
    capabilities: { github: true },
    container: { instance: "standard-3" }
  },
  codex: {
    model: { id: MODELS.codex[0].id, effort: "medium" },
    capabilities: { github: false },
    container: { instance: { vcpu: 4, memoryMib: 12_288, diskMb: 20_000 } }
  }
};

/** Every field a blueprint can set, filled, with text long enough to wrap. */
export const maximalBlueprint = (harness: Harness): Record<string, unknown> => {
  const base = blueprintFor(harness, "handbook-desk", true);
  return {
    ...base,
    card: {
      displayName: 'The "Handbook" Desk',
      description:
        "Answers product questions from the handbook, and says which page of it each answer comes from, so a reader can check it.",
      skills: [
        {
          id: "answer-questions",
          name: "Answer questions about the product, from the handbook",
          description:
            "Answer a question about the product from the handbook, quoting the passage it rests on and naming its page.",
          tags: ["support", "handbook", "product", "questions", "answers"],
          examples: [
            "How do I reset my password?",
            "Which plans include single sign-on, and what does it cost?",
            // Quotes and a line break, which a single-quoted literal has to
            // escape: prettier refuses the file a raw newline would leave.
            'Say "hello"\non the next line'
          ]
        },
        {
          id: "browse",
          name: "Read the status page",
          description: "Read the live status page.",
          tags: [],
          examples: []
        }
      ]
    },
    definition: {
      soul: "You answer product questions from the handbook.\n\nQuote what you rely on: `code` stays code, ${not} a placeholder, and a \\ stays.",
      skills: [
        { source: "./skills/cite-pages" },
        { source: "acme/handbook-skills", skill: "quote-pages", ref: "v1.2.0" }
      ],
      mcpServers: [
        {
          name: "handbook",
          url: "https://handbook.example.com/mcp",
          transport: "streamable-http"
        },
        {
          name: "status",
          url: "https://status.example.com/sse",
          transport: "sse"
        }
      ]
    },
    ...MAXIMAL_RUN[harness]
  };
};

const text = (value: string): Uint8Array => new TextEncoder().encode(value);

/**
 * What the maximal blueprint's skills fetch to: one copied from a folder, with
 * a file of each kind a skill may hold, and one from a repository, in the lock
 * the `skills` library writes for it.
 */
export const MAXIMAL_SKILLS: FetchedSkills = {
  skills: [
    {
      name: "cite-pages",
      files: [
        {
          path: "SKILL.md",
          bytes: text(
            "---\nname: cite-pages\ndescription: Cite the handbook page an answer comes from.\n---\n\nName the page, then quote it: `code`, ${not} a placeholder, and a \\ stays.\n"
          ),
          executable: false
        },
        // Line endings a resource may depend on, which have to reach core as
        // they are.
        {
          path: "codes.csv",
          bytes: text("city,code\r\nLisbon,LIS\r\n"),
          executable: false
        },
        // Not text: core takes it as base64.
        {
          path: "assets/logo.png",
          bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0x0a]),
          executable: false
        },
        {
          path: "scripts/cite.sh",
          bytes: text('#!/bin/sh\necho "page $1"\n'),
          executable: true
        }
      ]
    } satisfies Skill,
    {
      name: "quote-pages",
      files: [
        {
          path: "SKILL.md",
          bytes: text(
            "---\nname: quote-pages\ndescription: Quote the passage an answer rests on.\n---\n\nQuote it word for word.\n"
          ),
          executable: false
        }
      ]
    }
  ],
  lock: `${JSON.stringify(
    {
      skills: {
        "quote-pages": {
          commit: "0123456789abcdef0123456789abcdef01234567",
          computedHash:
            "da31516184cf47c8e8b5007fab19b85f8a372c59c653c23845b29c96e392f69c",
          installMode: "copy",
          ref: "v1.2.0",
          skillPath: "skills/quote-pages/SKILL.md",
          source: "acme/handbook-skills",
          sourceType: "github"
        }
      },
      version: 2
    },
    null,
    2
  )}\n`
};

export const specs = {
  thinkFull: specFrom(blueprintFor("think", "support", true)),
  thinkBare: specFrom(blueprintFor("think", "support", false)),
  claudeFull: specFrom(blueprintFor("claude-code", "support", true)),
  claudeBare: specFrom(blueprintFor("claude-code", "support", false)),
  codexFull: specFrom(blueprintFor("codex", "support", true)),
  codexBare: specFrom(blueprintFor("codex", "support", false)),
  /** A multi-word tenant id, which every derived name has to handle. */
  multiWord: specFrom(blueprintFor("think", "release-notes", true)),
  multiWordCli: specFrom(blueprintFor("claude-code", "release-notes", true)),
  maximal: specFrom(maximalBlueprint("think"), MAXIMAL_SKILLS),
  maximalClaude: specFrom(maximalBlueprint("claude-code"), MAXIMAL_SKILLS),
  maximalCodex: specFrom(maximalBlueprint("codex"), MAXIMAL_SKILLS)
} as const;

/** Each fixture with a label, for `describe.each`. */
export const variants = (): { label: string; spec: AgentSpec }[] =>
  Object.entries(specs).map(([label, spec]) => ({ label, spec }));

/** The fixtures of one harness, for a spec about what only it writes. */
export const variantsOf = (harness: Harness) =>
  variants().filter((variant) => variant.spec.harness === harness);

export { HARNESSES };
