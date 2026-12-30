import { describe, expect, it } from "vitest";
import { buildOf } from "./build";
import { READY, type ReadyKind } from "./kinds";
import { namedIn } from "./named";

/**
 * What a blueprint says of itself, read before anything decides which schema it
 * is held to. How a file is parsed, and where a problem is placed, is
 * `src/shared/blueprint/read.ts`'s.
 */

const kindCalled = (value: string): ReadyKind =>
  READY.find((kind) => kind.value === value)!;

/** The one problem a file has, as `line path message`. */
const problemIn = (source: string, given?: ReadyKind): string => {
  const named = namedIn(source, given);
  if (named.ok) throw new Error("expected a refusal");
  expect(named.problems).toHaveLength(1);
  const { line, path, message } = named.problems[0]!;
  return `${line} ${path} ${message}`;
};

const EVERY = READY.flatMap((kind) =>
  kind.offers.map((offer) => ({ kind, on: offer.value }))
);

describe("namedIn", () => {
  it.each(EVERY)(
    "reads what a $kind.value on $on is from its starter",
    ({ kind, on }) => {
      // The starter is written from the schema, so this holds the key each kind
      // is said to have to the one its blueprint does.
      const starter = buildOf(kind.value, on).starter("1.2.3");
      const named = { ok: true, creates: { kind: kind.value, on } };
      expect(namedIn(starter)).toEqual(named);
      expect(namedIn(starter, kind)).toEqual(named);
    }
  );

  it("says where a kind goes, and which there are, in a file without one", () => {
    expect(problemIn('// mine\n{ "adapter": "slack" }')).toBe(
      "2 kind Missing, and the command does not say it either. Name one of: `gate`, `agent`."
    );
  });

  it.each([
    ["a kind no blueprint is for yet", '"leader"', "`leader`"],
    ["one spelled another way", '"Gate"', "`Gate`"],
    ["what is no name at all", "[1]", "`[1]`"]
  ])("refuses %s, at the value", (_, value, quoted) => {
    expect(problemIn(`{\n  "kind": ${value}\n}`)).toBe(
      `2 kind ${quoted} is not something to build. Name one of: \`gate\`, \`agent\`.`
    );
  });

  it("says the same of what it runs on, by the key its kind has", () => {
    expect(problemIn('{ "kind": "agent" }')).toMatch(
      /^1 harness Missing.*`think`, `claude-code`, `codex`\.$/
    );
    expect(problemIn('{ "kind": "gate",\n"adapter": "teams" }')).toBe(
      "2 adapter `teams` is not an adapter a gate has. Name one of: `slack`."
    );
  });

  it("refuses a file of another kind than the command's, as that", () => {
    // Not as a gate with no adapter, which is what is missing from it.
    expect(
      problemIn('{ "kind": "agent", "harness": "think" }', kindCalled("gate"))
    ).toBe(
      "1 kind This blueprint creates an `agent`, and this command creates a `gate`."
    );
  });

  it("leaves a missing kind to the reader, where the command said it", () => {
    // Which then reports it with every other problem the file has.
    expect(namedIn('{ "harness": "codex" }', kindCalled("agent"))).toEqual({
      ok: true,
      creates: { kind: "agent", on: "codex" }
    });
  });

  it("says where a file that is not JSONC stops parsing", () => {
    expect(problemIn('{\n  "kind": "gate"\n  "adapter": "slack"\n}')).toMatch(
      /^3 {2}Not valid JSONC/
    );
  });
});
