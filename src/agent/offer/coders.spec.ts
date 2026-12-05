import { describe, expect, it } from "vitest";
import { BLUEPRINTS } from "./blueprints";
import { CODERS, coderOf } from "./coders";

describe("CODERS", () => {
  it("finds a coder by what is typed, in any case", () => {
    expect(coderOf("Claude-Code")?.value).toBe("claude-code");
    expect(coderOf(" claude-code ")?.value).toBe("claude-code");
    expect(coderOf("codex")).toBeUndefined();
  });

  it("offers every coder a blueprint names", () => {
    const offered = CODERS.map((coder) => coder.value);
    for (const blueprint of BLUEPRINTS) {
      for (const coder of blueprint.coders ?? []) {
        expect(offered, blueprint.value).toContain(coder);
      }
    }
  });

  // Only a blueprint whose sub-agent is a coding CLI's session has a CLI to choose.
  it("is named by the coding-cli alone", () => {
    expect(
      BLUEPRINTS.filter((blueprint) => blueprint.coders !== undefined).map(
        (blueprint) => blueprint.value
      )
    ).toEqual(["coding-cli"]);
  });
});
