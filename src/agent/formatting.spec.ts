import { describe, expect, it } from "vitest";
import { projectFiles } from "./files";
import { maximalBlueprint, specFrom, specs, variants } from "./fixtures";
import { TENANT_MAX, TENANT_MIN } from "./names";
import { readBlueprint } from "./blueprint/read";
import { specOf } from "./blueprint/to-spec";
import { HARNESSES, type AgentSpec, type Harness } from "./spec";
import { withValue } from "@/shared/testing/blueprint";
import {
  SWEEP,
  TEXTS,
  namesOf,
  unformatted as unformattedIn
} from "@/shared/testing/formatted";

/**
 * Everything this CLI writes is already formatted.
 *
 * It has to be: a generated project runs `prettier --check .` as the first half
 * of its own `npm run check`, so output that merely parses would hand every new
 * project a failing check on its first run. Prettier is a devDependency and
 * cannot be imported at runtime, since nothing a user installs would have it, so
 * the layout rules the templates follow are implemented in
 * `src/shared/templates/text.ts` and held to the real prettier here.
 *
 * The sweeps matter as much as the cases: the rules are about **width**, and a
 * value one column either side of the print width is where a hand-rolled layout
 * goes wrong. So every length is swept, one at a time, and every field a
 * blueprint writes as text is swept with characters prettier counts
 * differently. A fixture set alone would only prove the lengths somebody
 * happened to pick.
 */

/**
 * What the project's `.prettierignore` leaves to its writer: an agent's
 * `skills.ts`, which `JSON.stringify` lays out (`./skills.ts`). The other
 * entries there are files this CLI copies rather than writes.
 */
const leftAlone = (path: string): boolean =>
  /^src\/agents\/[^/]+\/skills\.ts$/.test(path);

/** The files of `spec`'s project that prettier would change, labelled. */
const unformatted = (spec: AgentSpec, label: string): Promise<string[]> =>
  unformattedIn(
    projectFiles(spec).filter((file) => !leftAlone(file.path)),
    label
  );

describe.each(variants())("$label", ({ spec, label }) => {
  it("writes every file already formatted", async () => {
    expect(await unformatted(spec, label)).toEqual([]);
  });
});

/**
 * One fixture per set of templates with a tenant id in them: each harness, with
 * its capability. A region without the capability names no tenant.
 */
const TENANT_SHAPES = [specs.thinkFull, specs.claudeFull, specs.codexFull];

describe("across the print width", () => {
  it(
    "stays formatted at every tenant id length",
    async () => {
      const offenders: string[] = [];
      for (let length = TENANT_MIN; length <= TENANT_MAX; length++) {
        for (const tenant of namesOf(length)) {
          for (const shape of TENANT_SHAPES) {
            offenders.push(
              ...(await unformatted(
                { ...shape, tenant },
                `${shape.harness} ${tenant}`
              ))
            );
          }
        }
      }
      expect(offenders).toEqual([]);
    },
    SWEEP
  );

  it(
    "stays formatted at every description length",
    async () => {
      const offenders: string[] = [];
      for (let length = 40; length <= 200; length++) {
        for (const shape of [specs.thinkFull, specs.claudeFull]) {
          const description = `${"a".repeat(length - 1)}.`;
          offenders.push(
            ...(await unformatted(
              { ...shape, description },
              `${shape.harness} description ${length}`
            ))
          );
        }
      }
      expect(offenders).toEqual([]);
    },
    SWEEP
  );
});

/**
 * Every field a blueprint writes as text, with how a value is put into it: a
 * field that carries a fixed form keeps it around what is swept.
 */
const FIELDS: {
  field: string;
  path: (string | number)[];
  value: (text: string) => string;
}[] = [
  { field: "card.displayName", path: ["card", "displayName"], value: (t) => t },
  { field: "card.description", path: ["card", "description"], value: (t) => t },
  {
    field: "card skill id",
    path: ["card", "skills", 0, "id"],
    value: (t) => t
  },
  {
    field: "card skill name",
    path: ["card", "skills", 0, "name"],
    value: (t) => t
  },
  {
    field: "card skill description",
    path: ["card", "skills", 0, "description"],
    value: (t) => t
  },
  {
    field: "card skill tag",
    path: ["card", "skills", 0, "tags", 0],
    value: (t) => t
  },
  {
    field: "card skill example",
    path: ["card", "skills", 0, "examples", 0],
    value: (t) => t
  },
  { field: "soul", path: ["definition", "soul"], value: (t) => t },
  {
    field: "MCP server name",
    path: ["definition", "mcpServers", 0, "name"],
    value: (t) => t
  },
  {
    field: "MCP server url",
    path: ["definition", "mcpServers", 0, "url"],
    value: (t) => `https://handbook.example.com/${t}`
  }
];

describe("with any text a blueprint accepts", () => {
  it.each(FIELDS)(
    "stays formatted in $field",
    async ({ path, value }) => {
      const offenders: string[] = [];
      let accepted = 0;
      for (const text of TEXTS) {
        const blueprint = withValue(
          maximalBlueprint("think"),
          path,
          value(text)
        );
        const read = readBlueprint(JSON.stringify(blueprint), "think");
        if (!read.ok) continue;
        accepted++;
        offenders.push(
          ...(await unformatted(specOf(read.blueprint), JSON.stringify(text)))
        );
      }
      expect(offenders).toEqual([]);
      // A sweep the schema refused entirely would prove nothing.
      expect(accepted).toBeGreaterThan(20);
    },
    SWEEP
  );

  it.each(HARNESSES)(
    "stays formatted with any %s model id",
    async (harness: Harness) => {
      const offenders: string[] = [];
      const base = maximalBlueprint(harness);
      const prefix = {
        think: "anthropic/",
        "claude-code": "claude-",
        codex: "gpt-"
      }[harness];
      for (let length = 20; length <= 100; length++) {
        const id = `${prefix}${"m".repeat(length - prefix.length)}`;
        const blueprint = withValue(base, ["model", "id"], id);
        offenders.push(...(await unformatted(specFrom(blueprint), id)));
      }
      expect(offenders).toEqual([]);
    },
    SWEEP
  );
});
