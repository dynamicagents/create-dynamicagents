import { describe, expect, it } from "vitest";
import * as prettier from "prettier";
import { projectFiles } from "./files";
import { maximalBlueprint, specFrom, specs, variants } from "./fixtures";
import { TENANT_MAX, TENANT_MIN } from "./names";
import { readBlueprint } from "./blueprint/read";
import { specOf } from "./blueprint/to-spec";
import { HARNESSES, type AgentSpec, type Harness } from "./spec";

/**
 * Everything this CLI writes is already formatted.
 *
 * It has to be: a generated project runs `prettier --check .` as the first half
 * of its own `npm run check`, so output that merely parses would hand every new
 * project a failing check on its first run. Prettier is a devDependency and
 * cannot be imported at runtime, since nothing a user installs would have it, so
 * the layout rules the templates follow are implemented in
 * `./templates/text.ts` and held to the real prettier here.
 *
 * The sweeps matter as much as the cases: the rules are about **width**, and a
 * value one column either side of the print width is where a hand-rolled layout
 * goes wrong. So every length is swept, one at a time, and every field a
 * blueprint writes as text is swept with characters prettier counts
 * differently. A fixture set alone would only prove the lengths somebody
 * happened to pick.
 */

const options = { trailingComma: "none" } as const;

/**
 * A sweep formats a few thousand files and takes seconds, where vitest's
 * default is for a unit test.
 */
const SWEEP = 60_000;

/**
 * Prettier's verdict on one file, by path and contents. A sweep changes one
 * value, which reaches a few files, so the rest are answered from here.
 */
const verdicts = new Map<string, Promise<boolean>>();

function isFormatted(path: string, contents: string): Promise<boolean> {
  const key = `${path}\0${contents}`;
  let verdict = verdicts.get(key);
  if (verdict === undefined) {
    verdict = (async () => {
      const { inferredParser } = await prettier.getFileInfo(path);
      if (inferredParser === null) return true;
      const output = await prettier.format(contents, {
        ...options,
        filepath: path
      });
      return output === contents;
    })();
    verdicts.set(key, verdict);
  }
  return verdict;
}

/**
 * What the project's `.prettierignore` leaves to its writer: an agent's
 * `skills.ts`, which `JSON.stringify` lays out (`./skills.ts`). The other
 * entries there are files this CLI copies rather than writes.
 */
const leftAlone = (path: string): boolean =>
  /^src\/agents\/[^/]+\/skills\.ts$/.test(path);

/** The files of `spec`'s project that prettier would change, labelled. */
async function unformatted(spec: AgentSpec, label: string): Promise<string[]> {
  const offenders: string[] = [];
  for (const file of projectFiles(spec)) {
    if (leftAlone(file.path)) continue;
    if (!(await isFormatted(file.path, file.contents))) {
      offenders.push(`${label}: ${file.path}`);
    }
  }
  return offenders;
}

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

/** `length` characters of tenant id, as one word and as words of two. */
const tenantsOf = (length: number): string[] => [
  `a${"b".repeat(length - 1)}`,
  Array.from({ length }, (_, i) =>
    i % 3 === 2 && i < length - 1 ? "-" : "a"
  ).join("")
];

describe("across the print width", () => {
  it(
    "stays formatted at every tenant id length",
    async () => {
      const offenders: string[] = [];
      for (let length = TENANT_MIN; length <= TENANT_MAX; length++) {
        for (const tenant of tenantsOf(length)) {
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

/** Set one field of a blueprint, deep: `["card", "skills", 0, "name"]`. */
function withValue(
  blueprint: Record<string, unknown>,
  path: readonly (string | number)[],
  value: unknown
): Record<string, unknown> {
  const copy = structuredClone(blueprint);
  let at: Record<string | number, unknown> = copy;
  for (const key of path.slice(0, -1)) {
    at = at[key] as Record<string | number, unknown>;
  }
  at[path.at(-1)!] = value;
  return copy;
}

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

/**
 * What a field is swept with: a narrow character and a wide one, at every
 * count from well inside the width to past it, and the texts that pick a
 * quote, need an escape or mean something to markdown. Every other kind of
 * character is a width `./templates/text.spec.ts` holds to prettier's.
 */
const TEXTS = [
  ...Array.from({ length: 71 }, (_, i) => "a".repeat(i + 20)),
  ...Array.from({ length: 36 }, (_, i) => "日".repeat(i + 10)),
  `It's "S"`,
  `Answers "how do I" questions; it's fast.`,
  `'''""`,
  `""''`,
  "back\\slash and `tick` and ${dollar}",
  "*x* and __y__ and [link](u) and <b>",
  "+ plus",
  "1) one",
  "a  double  space",
  "carriage\r\nreturn",
  "tab\there"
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
        const read = readBlueprint(JSON.stringify(blueprint), {
          kind: "agent",
          harness: "think"
        });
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
