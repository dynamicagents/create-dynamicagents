import { describe, expect, it } from "vitest";
import { HARNESSES } from "../spec";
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
