import type { DefinitionDefaults } from "@dynamicagents/agents-core";
import { StepAgent } from "@dynamicagents/agents-core/agent";
import { thinkHarness } from "@dynamicagents/agents-harnesses/think";
import { DEFAULTS } from "./defaults";
import { $SESSION_CLASS } from "./session";

/**
 * One caller's agent: its Definition, its memory, and a session per A2A
 * context (`./session.ts`), each a facet of this object running Think's loop.
 *
 * Keyed by the verified caller, so a caller's Definition, memory and sessions
 * are unreachable from any other caller by construction. An agent stays on the
 * harness that first served it: core refuses to open a session on another, so
 * moving it to Claude Code or Codex is a new agent.
 */
export class $AGENT_CLASS extends StepAgent<Env> {
  /** One memory for every session of the caller, kept by core. */
  protected readonly memory = true;

  protected definitionDefaults(): DefinitionDefaults {
    return DEFAULTS;
  }

  protected harness() {
    return thinkHarness(this, $SESSION_CLASS);
  }
}
