import { expect, it } from "vitest";
import { HARNESSES } from "@/agent/spec";
import { commentsIn } from "@/shared/testing/blueprint";
import { starterBlueprint } from "./starter";

/** What every starter holds is in `src/blueprints.spec.ts`. */

it.each(HARNESSES)(
  "says %s has a setting that only overrides a default, and doesn't write it",
  (harness) => {
    const starter = starterBlueprint(harness, "1.2.3");
    expect(starter).not.toContain('"compaction"');
    // Only Think compacts: a CLI's context is the CLI's.
    expect(
      commentsIn(starter).includes(
        "compaction (optional): When an A2A context's history compacts."
      )
    ).toBe(harness === "think");
  }
);
