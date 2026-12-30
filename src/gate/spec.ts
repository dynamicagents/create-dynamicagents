/**
 * What one `npm create dynamicagents gate` run decides. Pure data: every
 * template is a function of this, so a spec can build one and read what would be
 * written without a process.
 */
import type { GateBlueprint } from "./blueprint/schema";

/**
 * The adapters a gate can have, in the order the CLI offers them: each is a
 * subpath of `@dynamicagents/gates-adapters`, under its name there.
 */
export const ADAPTERS = ["slack"] as const;

export type Adapter = (typeof ADAPTERS)[number];

/**
 * A gate's blueprint, as `./blueprint/read.ts` accepted it: a gate derives
 * nothing from its own, so what its schema says of a field is what a template
 * reads.
 */
export type GateSpec = GateBlueprint;
