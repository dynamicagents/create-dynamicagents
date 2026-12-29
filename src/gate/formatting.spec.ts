import { describe, expect, it } from "vitest";
import { withValue } from "@/shared/testing/blueprint";
import {
  SWEEP,
  TEXTS,
  namesOf,
  unformatted as unformattedIn
} from "@/shared/testing/formatted";
import { readBlueprint } from "./blueprint/read";
import { specOf } from "./blueprint/to-spec";
import { projectFiles } from "./files";
import { blueprintFor, maximalBlueprint, variants } from "./fixtures";
import { GATE_NAME_MAX, GATE_NAME_MIN } from "./names";
import type { GateSpec } from "./spec";

/**
 * Everything written for a gate is already formatted, held to the real prettier
 * for the reason `src/agent/formatting.spec.ts` gives, and swept across the print
 * width as it is.
 */

const unformatted = (spec: GateSpec, label: string): Promise<string[]> =>
  unformattedIn(projectFiles(spec), label);

/**
 * The files prettier would change, over every value of one field the schema
 * takes, and how many it took: a sweep it refused entirely would prove nothing.
 */
async function swept(
  path: readonly (string | number)[],
  values: readonly unknown[],
  base = maximalBlueprint("slack")
): Promise<{ offenders: string[]; accepted: number }> {
  const offenders: string[] = [];
  let accepted = 0;
  for (const value of values) {
    const read = readBlueprint(
      JSON.stringify(withValue(base, path, value)),
      "slack"
    );
    if (!read.ok) continue;
    accepted++;
    offenders.push(
      ...(await unformatted(specOf(read.blueprint), JSON.stringify(value)))
    );
  }
  return { offenders, accepted };
}

describe.each(variants())("$label", ({ spec, label }) => {
  it("writes every file already formatted", async () => {
    expect(await unformatted(spec, label)).toEqual([]);
  });
});

describe("across the print width", () => {
  it(
    "stays formatted at every name's length",
    async () => {
      const offenders: string[] = [];
      for (let length = GATE_NAME_MIN; length <= GATE_NAME_MAX; length++) {
        for (const name of namesOf(length)) {
          const read = readBlueprint(
            JSON.stringify(blueprintFor("slack", name)),
            "slack"
          );
          if (!read.ok) throw new Error(`refused: ${name}`);
          offenders.push(...(await unformatted(specOf(read.blueprint), name)));
        }
      }
      expect(offenders).toEqual([]);
    },
    SWEEP
  );

  it.each([
    {
      field: "address",
      path: ["address"],
      of: (n: number) =>
        `https://${"a".repeat(n % 60)}.${"b".repeat(20)}.example.com`
    },
    {
      field: "a model id",
      path: ["builtins", "admin", "model", "id"],
      of: (n: number) => `anthropic/${"m".repeat(n)}`
    },
    {
      field: "the avatar model's id",
      path: ["builtins", "admin", "avatarModel", "id"],
      of: (n: number) => `google/${"m".repeat(n)}`
    },
    {
      field: "a key of its input",
      path: ["builtins", "admin", "avatarModel", "input"],
      of: (n: number) => ({
        [`k${"e".repeat(n)}`]: "a value",
        [`l${"e".repeat(n)}`]: true
      })
    }
  ])(
    "stays formatted at every length of $field",
    async ({ path, of }) => {
      const { offenders, accepted } = await swept(
        path,
        Array.from({ length: 70 }, (_, i) => of(i + 1))
      );
      expect(offenders).toEqual([]);
      expect(accepted).toBeGreaterThan(20);
    },
    SWEEP
  );
});

describe("with any value a blueprint accepts", () => {
  it.each([
    { field: "the app's name", path: ["slack", "appName"], some: 10 },
    {
      field: "what Agents Admin adds to its soul",
      path: ["builtins", "admin", "addToSoul"],
      some: 20
    },
    {
      field: "what onboarding adds to its soul",
      path: ["builtins", "onboarding", "addToSoul"],
      some: 20
    },
    {
      field: "a text the avatar model takes",
      path: ["builtins", "admin", "avatarModel", "input", "style"],
      some: 20
    }
  ])(
    "stays formatted in $field",
    async ({ path, some }) => {
      const { offenders, accepted } = await swept(path, TEXTS);
      expect(offenders).toEqual([]);
      expect(accepted).toBeGreaterThan(some);
    },
    SWEEP
  );

  it("stays formatted with any number the avatar model takes", async () => {
    const numbers = [0, -0, -1, 0.1, -2.5, 1e21, 1.5e-7, 123456789, 1e300];
    const { offenders, accepted } = await swept(
      ["builtins", "admin", "avatarModel", "input", "seed"],
      numbers
    );
    expect(offenders).toEqual([]);
    expect(accepted).toBe(numbers.length);
  });

  it("stays formatted with an avatar model that takes nothing else", async () => {
    const { offenders, accepted } = await swept(
      ["builtins", "admin", "avatarModel"],
      [
        { id: "google/nano-banana-3" },
        { id: "google/nano-banana-3", input: {} }
      ]
    );
    expect(offenders).toEqual([]);
    expect(accepted).toBe(2);
  });
});
