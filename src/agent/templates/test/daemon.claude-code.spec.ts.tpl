import { describe, expect, it } from "vitest";
import type { RunPrelude } from "@dynamicagents/agents-harnesses/sandbox/daemon";
import { MODEL } from "@/agents/$TENANT/config";
import { driver } from "@/agents/$TENANT/driver";

/**
 * What the container's daemon runs: the driver its entry serves, read without
 * serving it. Nothing else ties the entry to the session that drives it, so a
 * driver that lost its model would pass every other check and fail every run.
 */

const HOME = "/sessions/test";
const PRELUDE: RunPrelude = {
  version: "v1",
  definition: { soul: "s", skills: [], mcpServers: [] },
  memory: null
};

describe("the container's daemon", () => {
  it("runs Claude Code on the model config.ts names", () => {
    const { argv } = driver().command({ home: HOME, prelude: PRELUDE });
    expect(argv).toEqual(expect.arrayContaining(["--model", MODEL.model]));
    // $when effort
    expect(argv).toEqual(expect.arrayContaining(["--effort", MODEL.effort]));
    // $end
  });
});
