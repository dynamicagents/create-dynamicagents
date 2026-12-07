import { defineAgent } from "@dynamicagents/agents-core/worker";
import { manifest } from "./manifest";

/**
 * How this agent is reached: its tenant id, its card and its Durable Object,
 * declared once. `src/index.ts` mounts the tenant from this.
 *
 * The tenant id is a **public identifier**: a gatekeeper registers against it
 * and it rides in a JWT claim, so changing it later is a re-registration rather
 * than a rename. Every class and binding in this project derives from it.
 */
export const $CAMEL = defineAgent({
  tenant: "$TENANT",
  manifest,
  agent: (env: Env) => env.$HOST_CLASS
});
