/**
 * What a generated `package.json` asks for: the pins in `src/train.ts`, narrowed
 * to what this particular agent imports.
 *
 * In `templates/` beside `text.ts` rather than in `agent/`: this folder is what
 * a template reads, and `templates/agent|project|test/` is what a template
 * writes. `project/package-json.ts` is the one caller.
 *
 * Pure, and a function of the spec rather than a constant, because what an
 * agent does not run should not leave a dependency behind: a `think` agent
 * without the browser does not depend on `@dynamicagents/agents-plugins`, and
 * nothing but a CLI agent depends on `@cloudflare/sandbox`.
 */
import { BUILD, RUNTIME, TOOLCHAIN, TRAIN } from "../../train";
import { isCli, type AgentSpec } from "../spec";

/** npm keeps a manifest's dependency maps sorted, so these are too. */
const sorted = (map: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
  );

/** The runtime half, in the order npm will keep it. */
export function dependenciesFor(
  spec: Pick<AgentSpec, "harness" | "capabilities">
): Record<string, string> {
  const cli = isCli(spec.harness);
  const deps: Record<string, string> = {
    "@dynamicagents/agents-core": TRAIN.core,
    // Core's peers, whatever the harness: its step agent is Think's, and the
    // CLI harnesses run under it.
    "@cloudflare/computer": RUNTIME["@cloudflare/computer"],
    "@cloudflare/think": RUNTIME["@cloudflare/think"],
    agents: RUNTIME.agents,
    ai: RUNTIME.ai,
    // Unconditional, like Think itself: Think imports `agents/skills/runner`,
    // which imports this, so it is in every generated project's module graph.
    // `agents` and `@cloudflare/computer` declare it only as an *optional*
    // peer, so a manifest that leaves it out relies on npm to install a peer
    // nobody named.
    "just-bash": RUNTIME["just-bash"],
    "@a2a-js/sdk": RUNTIME["@a2a-js/sdk"]
  };
  if (!cli) deps["@ai-sdk/openai"] = RUNTIME["@ai-sdk/openai"];
  if (cli || spec.capabilities.length > 0) {
    deps["@dynamicagents/agents-plugins"] = TRAIN.plugins;
  }
  if (cli) {
    deps["@cloudflare/sandbox"] = RUNTIME["@cloudflare/sandbox"];
    deps["@modelcontextprotocol/server"] =
      RUNTIME["@modelcontextprotocol/server"];
  }
  return sorted(deps);
}

/** The toolchain half: what the generated config files are written against. */
export const devDependenciesFor = (
  spec: Pick<AgentSpec, "harness">
): Record<string, string> =>
  sorted({ ...TOOLCHAIN, ...(isCli(spec.harness) ? BUILD : {}) });
