import { describe, expect, it } from "vitest";
import { asHarness, asKind, replyTo, whyNot, type Judged } from "./answers";
import { noTerminal } from "./messages";

/**
 * What an answer has to be, and what to do about one that is not.
 *
 * The kind and the harness are the only answers now, the rest being the
 * blueprint's, and the decision is here rather than in the bin so that this
 * spec is the whole of it.
 */

const problemIn = <T>(judged: Judged<T>): string => {
  if (!("problem" in judged)) throw new Error("expected a refusal");
  return judged.problem;
};

const valueIn = <T>(judged: Judged<T>): T => {
  if ("problem" in judged) throw new Error(`refused: ${judged.problem}`);
  return judged.value;
};

describe("the judges", () => {
  it("name a kind in any case, and a harness as it is spelled", () => {
    expect(valueIn(asKind("Agent")).value).toBe("agent");
    expect(valueIn(asHarness("claude-code")).value).toBe("claude-code");
    expect(valueIn(asHarness(" codex ")).value).toBe("codex");
  });

  it("quote what was typed where it names nothing", () => {
    expect(problemIn(asKind("bot"))).toContain('"bot"');
    expect(problemIn(asHarness("generic"))).toContain('"generic"');
    expect(problemIn(asHarness("generic"))).toContain("claude-code");
  });
});

describe("whyNot", () => {
  it("is the judge, as a prompt's validate", () => {
    const validate = whyNot(asHarness);
    expect(validate("think")).toBeUndefined();
    expect(validate("generic")).toBe(problemIn(asHarness("generic")));
  });

  it("treats nothing typed as nothing given", () => {
    // Which is what clack hands a validator for an untouched prompt.
    expect(whyNot(asHarness)(undefined)).toBe(problemIn(asHarness("")));
  });
});

describe("replyTo", () => {
  it("uses a value that will do, and asks nothing", () => {
    expect(replyTo("think", asHarness, { interactive: true })).toMatchObject({
      kind: "use",
      value: { value: "think" }
    });
  });

  it("asks again for a value that will not do, in the prompt's own words", () => {
    expect(replyTo("generic", asHarness, { interactive: true })).toEqual({
      kind: "ask",
      problem: whyNot(asHarness)("generic"),
      initial: "generic"
    });
  });

  it("stops on that same value where there is no terminal", () => {
    const reply = replyTo("generic", asHarness, { interactive: false });
    expect(reply).toEqual({
      kind: "stop",
      problem: problemIn(asHarness("generic"))
    });
  });

  it("asks where nothing was given and somebody can be asked", () => {
    expect(replyTo(undefined, asHarness, { interactive: true })).toEqual({
      kind: "ask"
    });
  });

  it("stops where nothing was given and nobody can be asked", () => {
    expect(replyTo(undefined, asHarness, { interactive: false })).toEqual({
      kind: "stop",
      problem: noTerminal()
    });
  });
});
