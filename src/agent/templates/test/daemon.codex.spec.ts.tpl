import { describe, expect, it } from "vitest";
import { codexModel } from "@dynamicagents/agents-harnesses/codex";
import { API_PROVIDER } from "@dynamicagents/agents-harnesses/codex/daemon";
import type {
  RunPrelude,
  SessionFs
} from "@dynamicagents/agents-harnesses/sandbox/daemon";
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

/** Enough of a filesystem for a driver to render a home into. */
function memoryFs(): SessionFs & { text(path: string): string | undefined } {
  const files = new Map<string, Uint8Array>();
  const encoder = new TextEncoder();
  return {
    files: async (dir) =>
      [...files.keys()].filter((path) => path.startsWith(`${dir}/`)),
    stat: async (path) => {
      const file = files.get(path);
      return file ? { size: file.length, mtimeMs: 0 } : null;
    },
    read: async (path, from = 0) =>
      (files.get(path) ?? new Uint8Array()).slice(from),
    write: async (path, data, offset = 0) => {
      const bytes = typeof data === "string" ? encoder.encode(data) : data;
      const kept = (files.get(path) ?? new Uint8Array()).slice(0, offset);
      const next = new Uint8Array(kept.length + bytes.length);
      next.set(kept);
      next.set(bytes, kept.length);
      files.set(path, next);
    },
    rm: async (path) => {
      for (const key of [...files.keys()])
        if (key === path || key.startsWith(`${path}/`)) files.delete(key);
    },
    text: (path) => {
      const file = files.get(path);
      return file ? new TextDecoder().decode(file) : undefined;
    }
  };
}

describe("the container's daemon", () => {
  it("runs Codex on the model config.ts names, through AI Gateway", async () => {
    const fs = memoryFs();
    await driver().render(PRELUDE, HOME, fs);
    const config = fs.text(`${HOME}/.codex/config.toml`) ?? "";
    // The provider the egress forwards: AI Gateway, with no key of its own.
    expect(config).toContain(`model_provider = "${API_PROVIDER.id}"`);
    expect(config).toContain(`model = "${codexModel(MODEL.model)}"`);
    // $when effort
    expect(config).toContain(`model_reasoning_effort = "${MODEL.effort}"`);
    // $end
  });
});
