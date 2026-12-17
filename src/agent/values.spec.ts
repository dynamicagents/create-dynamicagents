import { describe, expect, it } from "vitest";
import ts from "typescript";
import { projectFiles } from "./files";
import {
  MAXIMAL_SKILLS,
  blueprintFor,
  maximalBlueprint,
  specFrom
} from "./fixtures";
import type { FetchedSkills } from "./blueprint/to-spec";
import { names } from "./names";
import {
  COMPACTION_DEFAULTS,
  HARNESSES,
  isCli,
  type Compaction,
  type Harness
} from "./spec";

/**
 * Every value a blueprint holds arrives in the project it generates, as that
 * value: read back out of the generated source with the compiler, so a value a
 * template dropped, replaced with the starter's, or escaped wrongly is a
 * different value here.
 *
 * Read rather than run, because a generated module imports the train, which a
 * spec here does not install: a string or template literal is cooked exactly
 * as the runtime cooks it, and anything that is not a literal is a failure
 * rather than a guess.
 */

/**
 * The value of one top-level `const` in `source`, with what it imports given
 * by name.
 */
function constant(
  source: string,
  name: string,
  imported: Record<string, unknown> = {}
): unknown {
  const file = ts.createSourceFile("m.ts", source, ts.ScriptTarget.Latest);
  const declared = new Map<string, ts.Expression>();
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) {
        declared.set(declaration.name.text, declaration.initializer);
      }
    }
  }
  const value = (node: ts.Expression): unknown => {
    if (
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isParenthesizedExpression(node)
    ) {
      return value(node.expression);
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      return node.text;
    }
    if (ts.isNumericLiteral(node)) return Number(node.text.replace(/_/g, ""));
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(value);
    if (ts.isObjectLiteralExpression(node)) {
      return Object.fromEntries(
        node.properties.map((property) => {
          if (!ts.isPropertyAssignment(property)) {
            throw new Error(`not a plain property: ${property.kind}`);
          }
          return [
            (property.name as ts.Identifier).text,
            value(property.initializer)
          ];
        })
      );
    }
    if (ts.isIdentifier(node)) {
      if (node.text === "undefined") return undefined;
      const initializer = declared.get(node.text);
      if (initializer !== undefined) return value(initializer);
      if (node.text in imported) return imported[node.text];
    }
    throw new Error(`not a literal: ${ts.SyntaxKind[node.kind]}`);
  };
  const initializer = declared.get(name);
  if (initializer === undefined) throw new Error(`no const ${name}`);
  return value(initializer);
}

/** Each blueprint the specs scaffold, by a label. */
const BLUEPRINTS: {
  label: string;
  blueprint: Record<string, unknown>;
  fetched?: FetchedSkills;
}[] = [
  ...HARNESSES.flatMap((harness) => [
    {
      label: `${harness}, capability`,
      blueprint: blueprintFor(harness, "support", true)
    },
    {
      label: `${harness}, bare`,
      blueprint: blueprintFor(harness, "support", false)
    },
    {
      label: `${harness}, maximal`,
      blueprint: maximalBlueprint(harness),
      fetched: MAXIMAL_SKILLS
    }
  ]),
  {
    label: "think, one compaction field changed",
    blueprint: {
      ...blueprintFor("think", "support", false),
      compaction: { keepRecentTokens: 7_890 }
    }
  }
];

interface Card {
  displayName: string;
  description: string;
  skills: {
    id: string;
    name: string;
    description: string;
    tags: string[];
    examples: string[];
  }[];
}
interface Definition {
  soul: string;
  mcpServers: unknown[];
}

/**
 * What core is given for fetched skills, written out rather than derived from
 * the code under test: each folder's files by path, the one binary fixture as
 * base64 and the rest as the text they are.
 */
const given = (fetched: FetchedSkills | undefined): unknown[] =>
  (fetched?.skills ?? []).map((skill) => ({
    name: skill.name,
    files: [...skill.files]
      .sort((a, b) => (a.path < b.path ? -1 : 1))
      .map((file) =>
        file.path.endsWith(".png")
          ? {
              path: file.path,
              content: Buffer.from(file.bytes).toString("base64"),
              encoding: "base64"
            }
          : { path: file.path, content: new TextDecoder().decode(file.bytes) }
      )
  }));
interface Model {
  id: string;
  effort?: string;
}

describe.each(BLUEPRINTS)("$label", ({ blueprint, fetched }) => {
  const spec = specFrom(blueprint, fetched);
  const files = new Map(
    projectFiles(spec).map((file) => [file.path, file.contents])
  );
  const { dir } = names(spec.tenant);
  const read = (
    path: string,
    name: string,
    imported?: Record<string, unknown>
  ): unknown => {
    const source = files.get(path);
    if (source === undefined) throw new Error(`no ${path}`);
    return constant(source, name, imported);
  };
  const card = blueprint.card as Card;
  const definition = blueprint.definition as Definition;
  const model = blueprint.model as Model;
  const harness = blueprint.harness as Harness;

  it("puts its Definition in defaults.ts, as written", () => {
    const skills = read(`${dir}/skills.ts`, "SKILLS");
    expect(skills).toEqual(given(fetched));
    expect(read(`${dir}/defaults.ts`, "DEFAULTS", { SKILLS: skills })).toEqual({
      soul: definition.soul.trim(),
      skills,
      mcpServers: definition.mcpServers
    });
  });

  it("puts its card in manifest.ts, as written", () => {
    const manifest = read(`${dir}/manifest.ts`, "manifest") as Record<
      string,
      unknown
    >;
    expect(manifest.name).toBe(card.displayName.trim());
    expect(manifest.description).toBe(card.description.trim());
    const skills = manifest.skills as Record<string, unknown>[];
    expect(skills.slice(0, card.skills.length)).toEqual(
      card.skills.map((skill) => ({
        ...skill,
        inputModes: [],
        outputModes: [],
        securityRequirements: []
      }))
    );
    // Only a capability adds to the card, and only the skill it brings.
    expect(skills.slice(card.skills.length).map((skill) => skill.id)).toEqual(
      spec.capabilities.includes("browser") &&
        !card.skills.some((skill) => skill.id === "browse")
        ? ["browse"]
        : []
    );
    expect(read("test/edge.spec.ts", "NAME")).toBe(card.displayName.trim());
  });

  it("runs on its model, at its effort", () => {
    const config = `${dir}/config.ts`;
    if (isCli(harness)) {
      expect(read(config, "MODEL")).toEqual({
        model: model.id,
        ...(model.effort === undefined ? {} : { effort: model.effort })
      });
    } else {
      expect(read(config, "MODEL_ID")).toBe(model.id);
      expect(read(config, "REASONING_EFFORT")).toBe(model.effort);
    }
  });

  it("is sized as it says", () => {
    const config = `${dir}/config.ts`;
    if (isCli(harness)) {
      const container = blueprint.container as { instance: unknown };
      expect(read(config, "INSTANCE")).toEqual(container.instance);
    } else {
      const compaction = {
        ...COMPACTION_DEFAULTS,
        ...(blueprint.compaction as Partial<Compaction> | undefined)
      };
      expect(read(config, "COMPACT_AFTER_TOKENS")).toBe(compaction.afterTokens);
      expect(read(config, "KEEP_RECENT_TOKENS")).toBe(
        compaction.keepRecentTokens
      );
    }
  });
});
