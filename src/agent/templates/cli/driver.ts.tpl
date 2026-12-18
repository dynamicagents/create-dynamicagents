import { $DRIVER_FN } from "@dynamicagents/agents-harnesses/$HARNESS/daemon";
import type { SessionDriver } from "@dynamicagents/agents-harnesses/sandbox/daemon";
import { MODEL } from "./config";

/**
 * The driver this agent's container serves (`./daemon.ts`): $LABEL, on the
 * model `./config.ts` names, reaching it through the egress. Its `id` is the
 * adapter `./session.ts` names. Apart from the entry, which serves on import,
 * so a spec can read what it runs.
 */
export function driver(): SessionDriver {
  return $DRIVER_FN(MODEL);
}
