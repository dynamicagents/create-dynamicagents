/**
 * A blueprint file, read: parsed as JSONC, held to the schema for what the
 * command creates, and every problem in it reported at once with the line and
 * column it is at.
 *
 * At once rather than the first, because a blueprint is filled in by people
 * and by agents, and an agent fixing one problem per run is a loop of runs.
 * Each problem names its path and its place in the file, so whoever reads it
 * can go straight there.
 *
 * Which schema, and what else the file has to agree with the command about, is
 * the kind's to say: see {@link Expected}.
 *
 * Pure: the CLI reads the file, and this reads its text.
 */
import {
  findNodeAtLocation,
  getNodeValue,
  parseTree,
  printParseErrorCode,
  type Node,
  type ParseError
} from "jsonc-parser";
import type { z } from "zod";
import { KINDS, type BlueprintKind } from "./kinds";

/** One thing wrong with a blueprint, and where. */
export interface Problem {
  /** The value's path, `card.skills[0].id`, or `""` for the file as a whole. */
  path: string;
  /** 1-based, as an editor shows them. */
  line: number;
  column: number;
  message: string;
}

export type BlueprintRead<T> =
  { ok: true; blueprint: T } | { ok: false; problems: Problem[] };

/** A key of the file that does not say what the command needs it to. */
export interface Mismatch {
  key: string;
  message: string;
}

/** What the command creates, which the file has to agree with. */
export interface Expected<T> {
  kind: BlueprintKind;
  /**
   * What the file says it is for, past its `kind`, when that is not what this
   * run creates: another harness, on an agent.
   */
  mismatch: (record: Readonly<Record<string, unknown>>) => Mismatch | undefined;
  schema: z.ZodType<T>;
}

/** `file.jsonc:12:18 card.description: …`, as one line. */
export const formatProblem = (file: string, problem: Problem): string =>
  `${file}:${problem.line}:${problem.column} ${problem.path === "" ? "" : `${problem.path}: `}${problem.message}`;

/** A blueprint's text, parsed, and held to nothing yet but being an object. */
interface Opened {
  ok: true;
  record: Readonly<Record<string, unknown>>;
  tree: Node;
  place: Place;
  /** A key's problem, at its value, or at the object that should hold it. */
  at: (mismatch: Mismatch) => Problem;
}

/** Parse `file`, or say everywhere it is not JSONC. */
export function openBlueprint(
  file: string
): Opened | { ok: false; problems: Problem[] } {
  // A byte order mark, which some Windows editors write first, is no part of
  // the JSON, and an editor counts no column for it.
  const text = file.startsWith("\uFEFF") ? file.slice(1) : file;
  const errors: ParseError[] = [];
  const tree = parseTree(text, errors, {
    allowTrailingComma: true,
    disallowComments: false
  });
  const place = locator(text);

  if (errors.length > 0 || tree === undefined) {
    return {
      ok: false,
      problems:
        errors.length > 0
          ? errors.map((error) => ({
              path: "",
              ...place(error.offset),
              message: parseMessage(printParseErrorCode(error.error))
            }))
          : [{ path: "", line: 1, column: 1, message: "The file is empty." }]
    };
  }

  const value: unknown = getNodeValue(tree);
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {
      ok: false,
      problems: [
        {
          path: "",
          ...place(tree.offset),
          message: "A blueprint is one JSON object."
        }
      ]
    };
  }

  return {
    ok: true,
    record: value as Record<string, unknown>,
    tree,
    place,
    at: ({ key, message }) => ({
      path: key,
      ...place((findNodeAtLocation(tree, [key]) ?? tree).offset),
      message
    })
  };
}

/** Read `file` as a blueprint for what `expected` names. */
export function readAs<T>(
  file: string,
  expected: Expected<T>
): BlueprintRead<T> {
  const opened = openBlueprint(file);
  if (!opened.ok) return opened;
  const { record, tree, place, at } = opened;
  // Said as that rather than as a schema's complaint about a literal: the fix
  // is a different command or a different starter, not an edit.
  const mismatch =
    kindMismatch(record, expected.kind) ?? expected.mismatch(record);
  if (mismatch !== undefined) return { ok: false, problems: [at(mismatch)] };

  // `reportInput` so a missing key can be told from a wrong one.
  const parsed = expected.schema.safeParse(record, { reportInput: true });
  const problems = [
    ...setTwice(tree, [], place),
    ...(parsed.success
      ? []
      : parsed.error.issues.flatMap((issue) => problemsOf(issue, tree, place)))
  ].sort((a, b) => a.line - b.line || a.column - b.column);
  if (parsed.success && problems.length === 0) {
    return { ok: true, blueprint: parsed.data };
  }
  return { ok: false, problems };
}

/** A problem found after reading: where in the blueprint, and what. */
export interface Found {
  path: readonly (string | number)[];
  message: string;
}

/**
 * Problems found once the blueprint was read, by fetching what it names, each
 * placed at its line and column in `file` as a reading problem is.
 */
export function problemsAt(file: string, found: readonly Found[]): Problem[] {
  const text = file.startsWith("\uFEFF") ? file.slice(1) : file;
  const tree = parseTree(text, [], {
    allowTrailingComma: true,
    disallowComments: false
  });
  const place = locator(text);
  return found
    .map((problem) => ({
      path: pathText(problem.path),
      ...place(tree === undefined ? 0 : nodeAt(tree, problem.path).offset),
      message: problem.message
    }))
    .sort((a, b) => a.line - b.line || a.column - b.column);
}

/**
 * Every key an object in the file sets more than once, at each later one. A
 * parse keeps the last and says nothing, so the value somebody is looking at
 * may not be the one read.
 */
function setTwice(
  node: Node,
  path: readonly PropertyKey[],
  place: Place
): Problem[] {
  if (node.type === "array") {
    return (node.children ?? []).flatMap((child, i) =>
      setTwice(child, [...path, i], place)
    );
  }
  if (node.type !== "object") return [];
  const seen = new Set<string>();
  return (node.children ?? []).flatMap((property) => {
    const [key, value] = property.children ?? [];
    if (key === undefined) return [];
    const name = String(key.value);
    const twice: Problem[] = seen.has(name)
      ? [
          {
            path: pathText([...path, name]),
            ...place(property.offset),
            message: "Set more than once. Keep one: only the last is read."
          }
        ]
      : [];
    seen.add(name);
    return [
      ...twice,
      ...(value === undefined ? [] : setTwice(value, [...path, name], place))
    ];
  });
}

/** A kind as a sentence names one: "an `agent`", "a `gate`". */
const one = (kind: string): string =>
  `${kind === "agent" ? "an" : "a"} \`${kind}\``;

/** A file written for another kind. */
export function kindMismatch(
  { kind }: Readonly<Record<string, unknown>>,
  expected: BlueprintKind
): Mismatch | undefined {
  if (typeof kind !== "string" || kind === expected) return undefined;
  return {
    key: "kind",
    message: (KINDS as readonly string[]).includes(kind)
      ? `This blueprint creates ${one(kind)}, and this command creates ${one(expected)}.`
      : `\`${kind}\` is not something this creates. This command creates ${one(expected)}, so its blueprint says \`"kind": "${expected}"\`.`
  };
}

type Place = (offset: number) => { line: number; column: number };

/** Offsets to 1-based lines and columns, for one file's text. */
function locator(text: string): Place {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\n") starts.push(i + 1);
  }
  return (offset) => {
    let line = 0;
    while (line + 1 < starts.length && starts[line + 1]! <= offset) line++;
    return { line: line + 1, column: offset - starts[line]! + 1 };
  };
}

/** A path as a reader writes one: `card.skills[0].id`. */
const pathText = (path: readonly PropertyKey[]): string =>
  path
    .map((part, i) =>
      typeof part === "number"
        ? `[${part}]`
        : `${i === 0 ? "" : "."}${String(part)}`
    )
    .join("");

/**
 * Where a path is in the file, or the nearest thing on it that is: a key that
 * is missing is reported at the object that should hold it.
 */
function nodeAt(tree: Node, path: readonly PropertyKey[]): Node {
  for (let length = path.length; length >= 0; length--) {
    const node = findNodeAtLocation(
      tree,
      path.slice(0, length) as (string | number)[]
    );
    if (node !== undefined) return node;
  }
  return tree;
}

function problemsOf(
  issue: z.core.$ZodIssue,
  tree: Node,
  place: Place
): Problem[] {
  if (issue.code === "unrecognized_keys") {
    // One problem per key, each at the key itself, since that is what to delete.
    return issue.keys.map((key) => {
      const value = findNodeAtLocation(tree, [
        ...(issue.path as (string | number)[]),
        key
      ]);
      const at = value?.parent?.offset ?? nodeAt(tree, issue.path).offset;
      return {
        path: pathText([...issue.path, key]),
        ...place(at),
        message: "This takes no such key. Check its spelling, or remove it."
      };
    });
  }
  const node = nodeAt(tree, issue.path);
  return [
    {
      path: pathText(issue.path),
      ...place(node.offset),
      message: messageOf(issue)
    }
  ];
}

/** An issue's message, with a union's alternatives spelled out. */
function messageOf(issue: z.core.$ZodIssue): string {
  if (issue.code === "invalid_union" && issue.errors.length > 0) {
    const forms = issue.errors.map((branch) =>
      branch
        .map((inner) =>
          inner.path.length === 0
            ? inner.message
            : `${pathText(inner.path)}: ${inner.message}`
        )
        .join(", ")
    );
    return `None of the forms this takes: ${forms.join("; or ")}`;
  }
  if (issue.code === "invalid_type" && issue.input === undefined) {
    return "Missing. Every field of a blueprint is written out.";
  }
  return issue.message;
}

/** jsonc-parser's error codes, as a sentence. */
function parseMessage(code: string): string {
  const words = code.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return `Not valid JSONC here: ${words}.`;
}
