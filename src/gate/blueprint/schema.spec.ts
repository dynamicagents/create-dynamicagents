import { describe, expect, it } from "vitest";
import { Validator, type Schema } from "@cfworker/json-schema";
import { blueprintFor, maximalBlueprint } from "@/gate/fixtures";
import { ADAPTERS } from "@/gate/spec";
import { descriptionOf, fieldsOf, withValue } from "@/shared/testing/blueprint";
import { readBlueprint } from "./read";
import { SCHEMA_FILES, jsonSchemaOf } from "./schema";

/**
 * The published JSON Schemas of a gate's blueprint, held to `./schema.ts` byte
 * for byte, as an agent's are: `npm run schemas` writes them.
 */
describe.each(SCHEMA_FILES)("schemas/$file", ({ adapter, file }) => {
  it("is what the schema in source says", async () => {
    await expect(
      `${JSON.stringify(jsonSchemaOf(adapter), null, 2)}\n`
    ).toMatchFileSnapshot(`../../../schemas/${file}`);
  });
});

describe("the schemas", () => {
  it("are one per adapter", () => {
    expect(SCHEMA_FILES.map((entry) => entry.adapter)).toEqual([...ADAPTERS]);
  });

  it("describe every field, for the editor and the starter alike", () => {
    for (const adapter of ADAPTERS) {
      const undescribed = fieldsOf(jsonSchemaOf(adapter))
        .filter(([, field]) => descriptionOf(field) === undefined)
        .map(([path]) => path);
      expect(undescribed, adapter).toEqual([]);
    }
  });
});

describe.each(ADAPTERS)("what an editor checks on %s", (adapter) => {
  // An editor reads no refinement, so it may show less than `--dry-run` does,
  // and never a field clean that the CLI refuses for that field alone.
  const validator = new Validator(
    jsonSchemaOf(adapter) as Schema,
    "2020-12",
    false
  );
  const taken = (blueprint: Record<string, unknown>) => ({
    cli: readBlueprint(JSON.stringify(blueprint), adapter).ok,
    editor: validator.validate(blueprint).valid
  });

  it("takes a filled-in blueprint, as the CLI does", () => {
    for (const blueprint of [
      blueprintFor(adapter),
      maximalBlueprint(adapter)
    ]) {
      expect(taken(blueprint)).toEqual({ cli: true, editor: true });
    }
  });

  it.each<[string, (string | number)[], unknown]>([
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
  ])("refuses %s, as the CLI does", (_, path, value) => {
    expect(taken(withValue(blueprintFor(adapter), path, value))).toEqual({
      cli: false,
      editor: false
    });
  });
});
