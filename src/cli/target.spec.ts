import { describe, expect, it } from "vitest";
import { whyNotTarget, type TargetState } from "./target";

/**
 * Where a project may go. The one refusal is one somebody will hit, and has to
 * say what to do instead rather than what went wrong.
 * Which directories count as empty is `./existing.spec.ts`'s.
 */

const at = (state: TargetState) => ({
  named: "support",
  dir: "/tmp/support",
  state
});

describe("whyNotTarget", () => {
  it.each(["free", "empty", "ignorable"] as const)(
    "takes a directory that is %s",
    (state) => {
      expect(whyNotTarget(at(state))).toBeUndefined();
    }
  );

  it("refuses a directory with something in it", () => {
    const problem = whyNotTarget(at("occupied"));
    expect(problem).toContain("support");
    expect(problem).toMatch(/does not exist yet|empty/);
  });
});
