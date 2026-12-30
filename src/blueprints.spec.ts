import { describe, expect, it } from "vitest";
import { Validator, type Schema } from "@cfworker/json-schema";
import { readBlueprint as readAgent } from "@/agent/blueprint/read";
import { jsonSchemaOf as agentSchema } from "@/agent/blueprint/schema";
import { starterBlueprint as agentStarter } from "@/agent/blueprint/starter";
import { blueprintFor as agentBlueprint } from "@/agent/fixtures";
import { HARNESSES } from "@/agent/spec";
import { readBlueprint as readGate } from "@/gate/blueprint/read";
import { jsonSchemaOf as gateSchema } from "@/gate/blueprint/schema";
import { starterBlueprint as gateStarter } from "@/gate/blueprint/starter";
import {
  blueprintFor as gateBlueprint,
  maximalBlueprint
} from "@/gate/fixtures";
import { ADAPTERS } from "@/gate/spec";
import { PLACEHOLDER } from "@/shared/blueprint/fields";
import { schemaFile, schemaUrl, starterFile } from "@/shared/blueprint/starter";
import {
  commentsIn,
  descriptionOf,
  fieldsOf,
  withValue
} from "@/shared/testing/blueprint";
import { applyEdits, modify } from "jsonc-parser";
import { version } from "../package.json";

/**
 * What every blueprint holds, whatever its kind: its published schema is the one
 * in source, its starter says every field and is refused until somebody fills it
 * in, and an editor refuses what the CLI does. What only one kind's holds is
 * beside it, in `src/agent/blueprint/` and `src/gate/blueprint/`.
 *
 * The published schemas are committed and shipped, and a blueprint's `$schema`
 * names them, so one edited in source and not regenerated is an editor saying
 * one thing and the CLI another. `npm run schemas` writes them: it runs this
 * spec with `-u`. Without it, and always on CI, a stale file fails here.
 */

type Path = (string | number)[];
type Refused = [what: string, at: Path, value: unknown];

/** What somebody writes for each of a starter's placeholders, in its order. */
const AGENT: [Path, string][] = [
  [["name"], "support"],
  [["card", "displayName"], "Support Agent"],
  [["card", "description"], "Answers product questions from the handbook."],
  [["card", "skills", 0, "id"], "answer-questions"],
  [["card", "skills", 0, "name"], "Answer questions"],
  [["card", "skills", 0, "description"], "Answer from the handbook."],
  [["definition", "soul"], "You answer product questions."]
];
const GATE: [Path, string][] = [
  [["name"], "acme-gate"],
  [["address"], "https://acme-gate.acme.workers.dev"],
  [["slack", "appName"], "Acme Agents"],
  [["slack", "teamId"], "T0123456789"],
  [["slack", "adminChannelId"], "C0123456789"]
];

const AGENT_REFUSES: Refused[] = [
  ["a tenant id with a capital", ["name"], "Support"],
  ["a tenant id too short", ["name"], "a"],
  ["a tenant id too long", ["name"], "a".repeat(33)],
  ["a display name on two lines", ["card", "displayName"], "A\nB"],
  ["a description on two lines", ["card", "description"], "One.\nTwo."],
  ["a description too long", ["card", "description"], "a".repeat(201)],
  ["a card skill id with a space", ["card", "skills", 0, "id"], "answer it"],
  [
    "a skill's source on two lines",
    ["definition", "skills"],
    [{ source: "acme/\nskills" }]
  ],
  [
    "a skill entry with a key it does not take",
    ["definition", "skills"],
    [{ source: "acme/skills", files: [] }]
  ]
];
const GATE_REFUSES: Refused[] = [
  ["a name with a capital", ["name"], "Acme"],
  ["a name too long", ["name"], "a".repeat(33)],
  ["the root of workers.dev", ["address"], "https://workers.dev"],
  ["an account's own host", ["address"], "https://acme.workers.dev"],
  ["an address with a path", ["address"], "https://agents.example.com/"],
  ["an app's name past Slack's limit", ["slack", "appName"], "a".repeat(36)],
  ["an app's name on two lines", ["slack", "appName"], "A\nB"],
  ["a workspace by its name", ["slack", "teamId"], "acme"],
  ["a channel by its name", ["slack", "adminChannelId"], "#agents-admin"],
  [
    "a direct message for a channel",
    ["slack", "adminChannelId"],
    "D0123456789"
  ],
  ["a model that isn't one", ["builtins", "admin", "model", "id"], "luna"],
  [
    "an avatar model that isn't one",
    ["builtins", "admin", "avatarModel"],
    { id: "flux" }
  ],
  [
    "a list in its input",
    ["builtins", "admin", "avatarModel"],
    { id: "a/b", input: { sizes: [1] } }
  ],
  ["a third built-in", ["builtins", "other"], {}],
  ["a field it doesn't have", ["deadline"], 60]
];

const BLUEPRINTS = [
  ...HARNESSES.map((on) => ({
    kind: "agent" as const,
    on,
    schema: agentSchema(on),
    starter: agentStarter(on, version),
    read: (text: string) => readAgent(text, on),
    placeholders: AGENT,
    takes: [
      agentBlueprint(on, "support", false),
      withValue(
        agentBlueprint(on, "support", false),
        ["definition", "skills"],
        [
          { source: "acme/skills", skill: "cite", ref: "v1.2.0" },
          { source: "./skills/quote" }
        ]
      )
    ],
    refuses: AGENT_REFUSES
  })),
  ...ADAPTERS.map((on) => ({
    kind: "gate" as const,
    on,
    schema: gateSchema(on),
    starter: gateStarter(on, version),
    read: (text: string) => readGate(text, on),
    placeholders: GATE,
    takes: [gateBlueprint(on), maximalBlueprint(on)],
    refuses: GATE_REFUSES
  }))
];

describe.each(BLUEPRINTS)("$kind on $on", (blueprint) => {
  const { kind, on, schema, starter, read, placeholders } = blueprint;
  const fields = fieldsOf(schema);

  it("publishes the schema in source, byte for byte", async () => {
    await expect(`${JSON.stringify(schema, null, 2)}\n`).toMatchFileSnapshot(
      `../schemas/${schemaFile(kind, on)}`
    );
  });

  it("describes every field, for the editor and the starter alike", () => {
    // One with no description is bare in an editor, and has no comment in the
    // starter: the one place whoever fills it in would learn what it takes.
    expect(
      fields.filter(([, field]) => descriptionOf(field) === undefined)
    ).toEqual([]);
  });

  describe("its starter", () => {
    it("names its schema, at this version, and how to create from it", () => {
      expect(starter).toContain(`"$schema": "${schemaUrl(version, kind, on)}"`);
      expect(starter).toContain(
        `npm create dynamicagents@latest ${kind} ${on} -- --blueprint ${starterFile(kind, on)}`
      );
      expect(starter).toContain("--dry-run");
    });

    it("is refused, naming each placeholder, until it is filled in", () => {
      const result = read(starter);
      if (result.ok) throw new Error("expected a refusal");
      expect(result.problems.map((problem) => problem.path)).toEqual(
        placeholders.map(([path]) => path.join(".").replace(/\.(\d+)/g, "[$1]"))
      );
      for (const problem of result.problems) {
        expect(problem.message).toContain("placeholder");
      }
      expect(starter.split(`: "${PLACEHOLDER}`).length - 1).toBe(
        placeholders.length
      );
    });

    it("is accepted once they are filled, comments and all", () => {
      const filled = placeholders.reduce(
        (text, [path, value]) =>
          applyEdits(text, modify(text, path, value, {})),
        starter
      );
      const result = read(filled);
      expect(result.ok ? [] : result.problems).toEqual([]);
    });

    it("says above each field what the schema says of it", () => {
      // The ones it leaves out too, so whoever reads only the file learns what
      // an editor would show them.
      const comments = commentsIn(starter);
      expect(
        fields
          .filter(([, field]) => !comments.includes(descriptionOf(field)!))
          .map(([path]) => path)
      ).toEqual([]);
    });
  });

  describe("an editor", () => {
    // It reads no refinement, so it may show less than `--dry-run` does, and
    // never a field clean that the CLI refuses for that field alone.
    const validator = new Validator(schema as Schema, "2020-12", false);
    const taken = (value: Record<string, unknown>) => ({
      cli: read(JSON.stringify(value)).ok,
      editor: validator.validate(value).valid
    });

    it("takes a filled-in blueprint, as the CLI does", () => {
      for (const value of blueprint.takes) {
        expect(taken(value)).toEqual({ cli: true, editor: true });
      }
    });

    it.each(blueprint.refuses)(
      "refuses %s, as the CLI does",
      (_, at, value) => {
        expect(taken(withValue(blueprint.takes[0]!, at, value))).toEqual({
          cli: false,
          editor: false
        });
      }
    );
  });
});

it("names a schema by its kind, what it is on, and this minor version", () => {
  const [major, minor] = version.split(".");
  expect(schemaUrl(version, "agent", "think")).toBe(
    `https://unpkg.com/create-dynamicagents@${major}.${minor}/schemas/agent.think.schema.json`
  );
});
