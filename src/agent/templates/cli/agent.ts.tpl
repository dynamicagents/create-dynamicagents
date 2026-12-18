import type { DefinitionDefaults } from "@dynamicagents/agents-core";
import { StepAgent } from "@dynamicagents/agents-core/agent";
import { $HARNESS_FN } from "@dynamicagents/agents-harnesses/$HARNESS";
import { DEFAULTS } from "./defaults";

/**
 * One caller's agent: its Definition, its memory, and a $LABEL session per A2A
 * context (`./session.ts`), each in a container of its own.
 *
 * Keyed by the verified caller, so a caller's Definition, memory and sessions
 * are unreachable from any other caller by construction. An agent stays on the
 * harness that first served it: core refuses to open a session on another, so
 * moving it to another CLI or to Think is a new agent.
 */
export class $AGENT_CLASS extends StepAgent<Env> {
  /** One memory for every session of the caller, kept by core. */
  protected readonly memory = true;

  protected definitionDefaults(): DefinitionDefaults {
    return DEFAULTS;
  }

  protected harness() {
    return $HARNESS_FN({
      // $block HARNESS_OPTIONS
    });
  }
}
