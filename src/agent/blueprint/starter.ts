/**
 * A blueprint to start from: every field written out, a comment on each saying
 * what it takes, and a placeholder wherever only its author can say what goes.
 *
 * Written for whoever fills it in, and that is as often a coding agent as a
 * person, so an agent reading this file sees every field it can set and what
 * each one means, without the schema or this package's source. A field there
 * only to override a default is not written, and is said in a comment where it
 * would go instead. The comments are the schema's own descriptions
 * (`./schema.ts`), printed from its JSON Schema, so the two cannot disagree.
 *
 * A starter is never valid as written: `./read.ts` refuses each placeholder by
 * name, so the run that would create a project from an untouched starter
 * says what is left to write instead.
 */
import { MODELS } from "../../train";
import type { Harness } from "../spec";
import { jsonSchemaOf, type BlueprintKind } from "./schema";
import { PLACEHOLDER } from "./text";

/** The file a starter is written to, whatever folder it goes in. */
export const starterFile = (kind: BlueprintKind, harness: Harness): string =>
  `${kind}.${harness}.blueprint.jsonc`;

/** Where the published schema for `harness` is, for this version of the CLI. */
export const schemaUrl = (version: string, harness: Harness): string => {
  const [major, minor] = version.split(".");
  return `https://unpkg.com/create-dynamicagents@${major}.${minor}/schemas/agent.${harness}.schema.json`;
};

/** The values a starter holds: placeholders, and the recommended rest. */
export function starterValue(
  harness: Harness,
  version: string
): Record<string, unknown> {
  const [model] = MODELS[harness];
  const common = {
    $schema: schemaUrl(version, harness),
    kind: "agent",
    harness,
    name: `${PLACEHOLDER} the tenant id, like support`,
    card: {
      displayName: `${PLACEHOLDER} the name on its card, like Support Agent`,
      description: `${PLACEHOLDER} one line saying what it does`,
      skills: [
        {
          id: `${PLACEHOLDER} an id, like answer-questions`,
          name: `${PLACEHOLDER} the skill's name`,
          description: `${PLACEHOLDER} what it does when asked for this`,
          tags: [],
          examples: []
        }
      ]
    },
    definition: {
      soul: `${PLACEHOLDER} who the agent is and how it works, in a few short paragraphs`,
      skills: [],
      mcpServers: []
    },
    model: {
      id: model.id,
      ...("effort" in model ? { effort: model.effort } : {})
    }
  };
  if (harness === "think") {
    return { ...common, capabilities: { browser: false } };
  }
  return {
    ...common,
    capabilities: { github: false },
    container: { instance: { vcpu: 2, memoryMib: 6144, diskMb: 8000 } }
  };
}

/** The starter for an agent on `harness`, as the text of its file. */
export function starterBlueprint(harness: Harness, version: string): string {
  const file = starterFile("agent", harness);
  const header = [
    `A blueprint for one Dynamic Agent on ${harness}: what it is, as data.`,
    "",
    `Replace every "${PLACEHOLDER}" below, and change anything else you want to.`,
    "Then create the project from it:",
    "",
    `  npm create dynamicagents@latest agent ${harness} -- --blueprint ${file}`,
    "",
    "Add --dry-run to check it without writing anything: every problem is",
    "listed with its line and column. The comment above each field says what",
    'it takes, and so does the schema named in "$schema", which editors read.',
    "This file is written to be filled in by a person or by a coding agent."
  ];
  const body = printValue(
    starterValue(harness, version),
    jsonSchemaOf(harness),
    0
  );
  return `${header.map((line) => `//${line === "" ? "" : ` ${line}`}`).join("\n")}\n${body}\n`;
}

type Schema = Record<string, unknown> & {
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
};

/**
 * Comment text wrapped to the print width at `indent`, its text `hang` spaces
 * in from the `//`: an element's fields are listed indented inside the comment
 * of the list that would hold them.
 */
function comment(text: string, indent: number, hang = 0): string[] {
  const pad = `${" ".repeat(indent)}// ${" ".repeat(hang)}`;
  const width = 80 - pad.length;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (line !== "" && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line === "" ? word : `${line} ${word}`;
    }
  }
  if (line !== "") lines.push(line);
  // A field listed inside a comment hangs its continuation under its text.
  const cont = hang > 0 ? "  " : "";
  return lines.map((text, i) =>
    `${pad}${i === 0 ? "" : cont}${text}`.trimEnd()
  );
}

/**
 * What an element of an empty list would hold, field by field, so the starter
 * shows every field a blueprint can set even where it writes none.
 */
function shape(schema: Schema, indent: number, hang: number): string[] {
  const lines: string[] = [];
  const required = new Set(schema.required ?? []);
  for (const [key, property] of Object.entries(schema.properties ?? {})) {
    const optional = required.has(key) ? "" : " (optional)";
    lines.push(
      ...comment(
        `${key}${optional}: ${property.description ?? ""}`,
        indent,
        hang
      )
    );
    if (property.properties !== undefined) {
      lines.push(...shape(property, indent, hang + 2));
    }
    const items = property.items;
    if (items?.properties !== undefined) {
      lines.push(
        ...comment(`each of its ${key} is an object:`, indent, hang + 2),
        ...shape(items, indent, hang + 4)
      );
    }
  }
  return lines;
}

/** A value as JSONC, with each object key's description above it. */
function printValue(value: unknown, schema: Schema, indent: number): string {
  const pad = " ".repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const items = value.map(
      (item) => `${pad}  ${printValue(item, schema.items ?? {}, indent + 2)}`
    );
    return `[\n${items.join(",\n")}\n${pad}]`;
  }
  if (typeof value !== "object" || value === null) return JSON.stringify(value);

  const record = value as Record<string, unknown>;
  // A value with no described fields of its own, a container's size say, is
  // written on one line: there is nothing to say about each part of it.
  if (schema.properties === undefined) {
    return `{ ${Object.entries(record)
      .map(([key, item]) => `${JSON.stringify(key)}: ${JSON.stringify(item)}`)
      .join(", ")} }`;
  }
  const entries = Object.entries(record).map(([key, item], i) => {
    const property = schema.properties?.[key] ?? {};
    const lines: string[] = [];
    // A blank line between the top-level fields, so each reads as a section.
    if (indent === 0 && i > 0) lines.push("");
    if (property.description !== undefined) {
      lines.push(...comment(property.description, indent + 2));
    }
    if (
      Array.isArray(item) &&
      item.length === 0 &&
      property.items?.properties
    ) {
      lines.push(
        ...comment("Each one is an object:", indent + 2),
        ...shape(property.items, indent + 2, 2)
      );
    }
    lines.push(
      `${pad}  ${JSON.stringify(key)}: ${printValue(item, property, indent + 2)}`
    );
    return lines.join("\n");
  });
  // An optional field the starter leaves out, there only to override a
  // default, is said where it would go, with its own fields.
  const required = new Set(schema.required ?? []);
  const absent = Object.entries(schema.properties)
    .filter(([key]) => !(key in record) && !required.has(key))
    .map(([key, property]) =>
      [
        ...(indent === 0 ? [""] : []),
        ...shape({ properties: { [key]: property } }, indent + 2, 0)
      ].join("\n")
    );
  return `{\n${[entries.join(",\n"), ...absent].join("\n")}\n${pad}}`;
}
