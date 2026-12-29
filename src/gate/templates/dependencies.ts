/**
 * What a generated gate's `package.json` asks for: the pins in `src/train.ts`
 * that a gate runs on. The same for every gate, since every one comes with its
 * own two agents, and they run on Think.
 */
import { sorted } from "@/shared/templates/dependencies";
import { GATES, RUNTIME, TOOLCHAIN, TRAIN } from "@/train";

/** The runtime half, in the order npm will keep it. */
export const dependencies: Record<string, string> = sorted({
  "@dynamicagents/gates-core": GATES.core,
  "@dynamicagents/gates-adapters": GATES.adapters,
  "@dynamicagents/gates-builtins": GATES.builtins,
  // What gates-builtins leaves to the Worker that runs its agents.
  "@dynamicagents/agents-core": TRAIN.core,
  "@dynamicagents/agents-harnesses": TRAIN.harnesses,
  "@cloudflare/think": RUNTIME["@cloudflare/think"],
  "@cloudflare/computer": RUNTIME["@cloudflare/computer"],
  "@ai-sdk/openai": RUNTIME["@ai-sdk/openai"],
  "just-bash": RUNTIME["just-bash"],
  agents: RUNTIME.agents,
  ai: RUNTIME.ai,
  zod: RUNTIME.zod
});

/** The toolchain half: what the generated config files are written against. */
export const devDependencies: Record<string, string> = sorted(TOOLCHAIN);
