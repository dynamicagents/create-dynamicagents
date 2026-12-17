import { describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import type { Harness } from "@dynamicagents/agents-core";

/**
 * How `$TENANT` is wired into core, read off the objects themselves: its host
 * runs its tasks on core's one workflow, on its own agent, and the agent runs
 * them on Think. Starting the agent is also where core checks its Definition's
 * defaults, so a soul, skill or server it cannot hold fails here, by name,
 * rather than on every request once deployed.
 */

/** What a spec reads of a task host and its step agent. */
interface HostFields {
  stepAgentBinding: string;
  workflowBinding: string;
}
interface StepAgentHooks {
  harness(): Harness;
  onStart(): Promise<void>;
}

/** One of this Worker's Durable Object bindings, by name. */
const namespace = (binding: string): DurableObjectNamespace => {
  const found = (env as unknown as Record<string, unknown>)[binding];
  if (!found) throw new Error(`this Worker binds no ${binding}`);
  return found as DurableObjectNamespace;
};

describe("$TENANT as deployed", () => {
  it("runs its tasks on core's one workflow, on its own agent, in Think's harness", async () => {
    const fields = await runInDurableObject(
      namespace("$HOST_CLASS").getByName("wiring"),
      (instance) => ({ ...(instance as unknown as HostFields) })
    );
    expect(fields).toMatchObject({
      workflowBinding: "ONE_STEP_WORKFLOW",
      stepAgentBinding: "$AGENT_CLASS"
    });
    const kind = await runInDurableObject(
      namespace(fields.stepAgentBinding).getByName("wiring"),
      (agent) => (agent as unknown as StepAgentHooks).harness().kind
    );
    expect(kind).toBe("think");
  });

  it("starts, on the Definition its blueprint wrote", async () => {
    // Started by hand: the pool hands a spec the object without starting it.
    await runInDurableObject(
      namespace("$AGENT_CLASS").getByName("starts"),
      (agent) => (agent as unknown as StepAgentHooks).onStart()
    );
  });
});
