import { describe, expect, it } from "vitest";
import { projectFiles } from "./files";
import { variants } from "./fixtures";
import { isCli, type AgentSpec } from "./spec";
import { BUILD, RUNTIME, TRAIN } from "../train";

/**
 * The generated `package.json`, read as a manifest rather than as text.
 *
 * `src/train.ts` is only a set of pins until something writes them out, and
 * `dependenciesFor()` decides which of them a given agent gets. A pin added
 * there and not added here is dead: it reads as a declaration of what a project
 * runs on while every generated manifest leaves it out. That has happened, with
 * `just-bash`, which is why this file exists.
 *
 * Every assertion runs against every fixture, because what varies here is
 * exactly which dependencies a spec earns.
 */

const manifest = (spec: AgentSpec): Record<string, unknown> => {
  const file = projectFiles(spec).find(
    (entry) => entry.path === "package.json"
  );
  return JSON.parse(file!.contents) as Record<string, unknown>;
};

const deps = (spec: AgentSpec): Record<string, string> =>
  manifest(spec).dependencies as Record<string, string>;

describe.each(variants())("$label", ({ spec }) => {
  it("declares every pin the project runs on, at the range the train names", () => {
    // Against `src/train.ts` itself rather than literals: a range that drifts
    // from the pin is the failure this catches, and a literal here would drift
    // with it.
    expect(deps(spec)).toMatchObject({
      "@dynamicagents/agents-core": TRAIN.core,
      "@dynamicagents/agents-harnesses": TRAIN.harnesses,
      agents: RUNTIME.agents,
      ai: RUNTIME.ai,
      "@a2a-js/sdk": RUNTIME["@a2a-js/sdk"]
    });
  });

  it("declares what its harness runs on, exactly where a pin is exact", () => {
    const declared = deps(spec);
    if (isCli(spec.harness)) {
      // The sandbox's version is the `Dockerfile`'s shim tag, and the MCP
      // server's the one `agents` admits: neither may float.
      expect(declared).toMatchObject({
        "@cloudflare/sandbox": RUNTIME["@cloudflare/sandbox"],
        "@modelcontextprotocol/server": RUNTIME["@modelcontextprotocol/server"]
      });
      expect(declared["@cloudflare/sandbox"]).toMatch(/^\d+\.\d+\.\d+$/);
      expect(
        (manifest(spec).devDependencies as Record<string, string>).esbuild
      ).toBe(BUILD.esbuild);
    } else {
      expect(declared).toMatchObject({
        "@cloudflare/think": RUNTIME["@cloudflare/think"],
        "@cloudflare/computer": RUNTIME["@cloudflare/computer"],
        // `src/model.ts` builds an `openai/*` model with it.
        "@ai-sdk/openai": RUNTIME["@ai-sdk/openai"]
      });
    }
  });

  it("declares `just-bash` on `think`, which no import of its own would ever reveal", () => {
    // Think reaches `agents/skills/runner`, which imports it, and both `agents`
    // and `@cloudflare/computer` declare it as an optional peer, so nothing
    // installs it unless a manifest asks. A project that omits it builds only
    // while npm happens to pull a peer nobody named. A CLI agent's module
    // graph never reaches Think, so it names neither.
    expect(deps(spec)["just-bash"]).toBe(
      isCli(spec.harness) ? undefined : RUNTIME["just-bash"]
    );
  });

  it("leaves out what the agent has not earned", () => {
    // `dependenciesFor()` is a function of the spec so that what an agent does
    // not run leaves no dependency behind.
    const cli = isCli(spec.harness);
    expect("@dynamicagents/agents-plugins" in deps(spec)).toBe(
      spec.capabilities.length > 0
    );
    expect("@cloudflare/sandbox" in deps(spec)).toBe(cli);
    expect("@cloudflare/think" in deps(spec)).toBe(!cli);
    expect("@ai-sdk/openai" in deps(spec)).toBe(!cli);
    expect("esbuild" in (manifest(spec).devDependencies as object)).toBe(cli);
    expect("zod" in deps(spec)).toBe(false);
    expect("workers-ai-provider" in deps(spec)).toBe(false);
  });

  it("checks the whole project, types first", () => {
    const check = (manifest(spec).scripts as Record<string, string>).check!;
    // Each step in the order it depends on the last: stale runtime types and a
    // stale `skills.ts` fail first, and the specs, which vitest does not
    // typecheck, are typechecked.
    expect(check.split(" && ").slice(0, 6)).toEqual([
      "wrangler types --check",
      "node scripts/skills.mjs --check",
      "prettier --check .",
      "eslint .",
      "tsc",
      "tsc -p test/tsconfig.json"
    ]);
  });

  it("keeps both dependency maps sorted, as npm would", () => {
    // npm rewrites an unsorted map on the first install, so an unsorted one
    // here is a diff in the user's first commit that they did not make.
    for (const key of ["dependencies", "devDependencies"] as const) {
      const keys = Object.keys(manifest(spec)[key] as Record<string, string>);
      expect(keys, key).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
    }
  });
});
