import { describe, expect, it } from "vitest";
import { KINDS as BLUEPRINT_KINDS } from "@/shared/blueprint/kinds";
import { KINDS, READY, kindOf } from "./kinds";

describe("KINDS", () => {
  it("offers a gate, a leader and an agent, in that order", () => {
    expect(KINDS.map((kind) => kind.value)).toEqual([
      "gate",
      "leader",
      "agent"
    ]);
  });

  it("gives every kind a label and a hint", () => {
    for (const kind of KINDS) {
      expect(kind.label).not.toBe("");
      expect(kind.hint).not.toBe("");
    }
  });

  it("says what a kind it cannot build yet is, which is a leader", () => {
    // What `ready` decides: a kind that is not prints its note and exits.
    const planned = KINDS.filter((kind) => !kind.ready);
    expect(planned.map((kind) => kind.value)).toEqual(["leader"]);
    for (const kind of planned) expect(kind.about).not.toBe("");
  });

  it("can build every kind a blueprint describes, each on something", () => {
    expect(READY.map((kind) => kind.value).sort()).toEqual(
      [...BLUEPRINT_KINDS].sort()
    );
    expect(READY).toEqual(KINDS.filter((kind) => kind.ready));
    for (const kind of READY) {
      expect(kind.offers.length, kind.value).toBeGreaterThan(0);
    }
  });
});

describe("kindOf", () => {
  it("finds a kind whatever its case", () => {
    expect(kindOf("Agent")?.value).toBe("agent");
  });

  it("finds nothing for what is not a kind", () => {
    expect(kindOf("bot")).toBeUndefined();
  });
});
