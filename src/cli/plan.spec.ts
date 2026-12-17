import { describe, expect, it } from "vitest";
import { specs } from "../agent/fixtures";
import { plan, type Target } from "./plan";

/**
 * What a run decides before it writes anything. The answers themselves were
 * judged on the way in, the blueprint by its reader, so what is left to decide
 * here is where the project goes.
 *
 * Every refusal is one somebody will hit, and has to say what to do instead
 * rather than what went wrong, which is what the assertions check.
 */

const target: Target = { named: "support", dir: "/tmp/support", state: "free" };

describe("plan", () => {
  it("plans the whole project for a free directory", () => {
    const result = plan(specs.thinkFull, target);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.files.length).toBeGreaterThan(20);
    expect(result.plan.target).toBe(target);
    expect(result.plan.spec).toBe(specs.thinkFull);
  });

  it("plans into a directory that exists and is empty", () => {
    // Somebody made it before running this, which is normal.
    expect(plan(specs.claudeFull, { ...target, state: "empty" }).ok).toBe(true);
  });

  it("plans into one holding nothing but a .git", () => {
    // `mkdir demo && cd demo && git init` before running this is normal too,
    // and as far as this CLI is concerned that directory is empty. Which
    // entries count is `./existing.spec.ts`'s.
    expect(plan(specs.codexBare, { ...target, state: "ignorable" }).ok).toBe(
      true
    );
  });

  it("refuses a directory with something in it", () => {
    const result = plan(specs.thinkFull, { ...target, state: "occupied" });
    if (result.ok) throw new Error("expected a refusal");
    expect(result.problem).toContain("support");
    expect(result.problem).toMatch(/does not exist yet|empty/);
  });
});
