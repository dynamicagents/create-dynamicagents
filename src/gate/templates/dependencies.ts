/**
 * What a generated gate's `package.json` asks for: the pins in `src/train.ts` of
 * the packages its code imports, and no others.
 *
 * Its own two agents run on more, on Think among them, and gates-builtins
 * declares every one of those as a peer, which npm installs with it. Named here
 * they would be held at the ranges of the day the gate was created, and an
 * update of gates-builtins past one would stop at an `ERESOLVE`.
 */
import { sorted } from "@/shared/templates/dependencies";
import { GATES, TOOLCHAIN, TRAIN } from "@/train";

/** The runtime half, in the order npm will keep it. */
export const dependencies: Record<string, string> = sorted({
  "@dynamicagents/gates-core": GATES.core,
  "@dynamicagents/gates-adapters": GATES.adapters,
  "@dynamicagents/gates-builtins": GATES.builtins,
  "@dynamicagents/agents-core": TRAIN.core
});

/** The toolchain half: what the generated config files are written against. */
export const devDependencies: Record<string, string> = sorted(TOOLCHAIN);
