import { describe, expect, it } from "vitest";
import { Validator, type Schema } from "@cfworker/json-schema";
import { blueprintFor } from "../fixtures";
import { HARNESSES } from "../spec";
import { readBlueprint } from "./read";
import { jsonSchemaOf, SCHEMA_FILES } from "./schema";

/**
 * The published JSON Schemas are what `z.toJSONSchema()` makes of
 * `./schema.ts`, byte for byte. They are committed and shipped (`files` in
 * `package.json`), and a blueprint's `$schema` names them, so a schema edited in
 * `./schema.ts` and not regenerated is an editor telling a person one thing and
 * the CLI telling them another.
 *
 * `npm run schemas` writes them: it runs this spec with `-u`. Without `-u`, and
 * always on CI, a stale file fails here.
 */
describe.each(SCHEMA_FILES)("schemas/$file", ({ harness, file }) => {
  it("is what the schema in source says", async () => {
    await expect(
      `${JSON.stringify(jsonSchemaOf(harness), null, 2)}\n`
    ).toMatchFileSnapshot(`../../../schemas/${file}`);
  });
});

describe("the schemas", () => {
  it("are one per harness", () => {
    expect(SCHEMA_FILES.map((entry) => entry.harness)).toEqual([...HARNESSES]);
  });

  it("describe every field, for the editor and the starter alike", () => {
    // A field with no description is a field an editor shows bare and a
    // starter writes with no comment above it: the one place the person or the
    // agent filling it in would learn what it takes.
    for (const harness of HARNESSES) {
      const undescribed: string[] = [];
      const walk = (schema: Record<string, unknown>, at: string): void => {
        const properties = schema.properties as
          Record<string, Record<string, unknown>> | undefined;
        for (const [key, property] of Object.entries(properties ?? {})) {
          if (typeof property.description !== "string") {
            undescribed.push(`${at}${key}`);
          }
          walk(property, `${at}${key}.`);
          const items = property.items as Record<string, unknown> | undefined;
          if (items !== undefined) walk(items, `${at}${key}[].`);
        }
      };
      walk(jsonSchemaOf(harness), "");
      expect(undescribed, harness).toEqual([]);
    }
  });
});

describe.each(HARNESSES)("what an editor checks on %s", (harness) => {
  /**
   * An editor reads the published schema and no refinement, so it shows less
   * than `--dry-run` does. What it must never do is show a field clean that
   * the CLI then refuses for a rule of that field alone.
   */
  const validator = new Validator(
    jsonSchemaOf(harness) as Schema,
    "2020-12",
    false
  );
  const base = blueprintFor(harness, "support", false);
  const card = base.card as Record<string, unknown>;
  const skill = (card.skills as Record<string, unknown>[])[0]!;
  const definition = base.definition as Record<string, unknown>;
  const refusedByBoth = (blueprint: Record<string, unknown>) => ({
    cli: readBlueprint(JSON.stringify(blueprint), { kind: "agent", harness })
      .ok,
    editor: validator.validate(blueprint).valid
  });

  it("takes a filled-in blueprint, as the CLI does", () => {
    expect(refusedByBoth(base)).toEqual({ cli: true, editor: true });
    expect(
      refusedByBoth({
        ...base,
        definition: {
          ...definition,
          skills: [
            { source: "acme/skills", skill: "cite", ref: "v1.2.0" },
            { source: "./skills/quote" }
          ]
        }
      })
    ).toEqual({ cli: true, editor: true });
  });

  it.each([
    ["a tenant id with a capital", { name: "Support" }],
    ["a tenant id too short", { name: "a" }],
    ["a tenant id too long", { name: "a".repeat(33) }],
    ["a display name on two lines", { card: { ...card, displayName: "A\nB" } }],
    [
      "a description on two lines",
      { card: { ...card, description: "One.\nTwo." } }
    ],
    [
      "a description too long",
      { card: { ...card, description: "a".repeat(201) } }
    ],
    [
      "a card skill id with a space",
      { card: { ...card, skills: [{ ...skill, id: "answer questions" }] } }
    ],
    [
      "a skill's source on two lines",
      { definition: { ...definition, skills: [{ source: "acme/\nskills" }] } }
    ],
    [
      "a skill entry with a key it does not take",
      {
        definition: {
          ...definition,
          skills: [{ source: "acme/skills", files: [] }]
        }
      }
    ]
  ])("refuses %s, as the CLI does", (_, change) => {
    expect(refusedByBoth({ ...base, ...change })).toEqual({
      cli: false,
      editor: false
    });
  });
});
