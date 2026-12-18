import type { ThinkModel } from "@cloudflare/think";
import { handleArtifactRoute } from "@dynamicagents/agents-core/artifacts";
import { thinkHarness } from "@dynamicagents/agents-harnesses/think";
import {
  askUser,
  scriptedModel,
  type MockStep,
  type ModelTurnView
} from "@dynamicagents/agents-harnesses/think/testing";
import {
  createA2AWorker,
  defineAgent
} from "@dynamicagents/agents-core/worker";
import { hostManifest } from "@/host-manifest";
import { $AGENT_CLASS } from "@/agents/$TENANT/agent";
import { $HOST_CLASS } from "@/agents/$TENANT/host";
import { manifest } from "@/agents/$TENANT/manifest";
import { $SESSION_CLASS } from "@/agents/$TENANT/session";

/**
 * The Worker the suite runs: this project's own, plus the agent on a scripted
 * model.
 *
 * The `AI` binding has no local execution mode, so the real `getModel()` cannot
 * finish a turn here. Each `Test*` class below is the real one with only its
 * model swapped, run by the real agent behind the real host, each pointed at
 * the next, so a spec drives the agent's actual Definition, plugins, card and
 * lifecycle through core's A2A edge. They are bound for tests only, in
 * `vitest.config.ts`.
 *
 * Every production class is re-exported, because the runtime resolves a
 * Durable Object by class name and the pool loads this module in place of
 * `src/index.ts`.
 */

export * from "@/index";

export interface TestEnv extends Env {
  $TEST_HOST_CLASS: DurableObjectNamespace<$TEST_HOST_CLASS>;
  $TEST_AGENT_CLASS: DurableObjectNamespace<$TEST_AGENT_CLASS>;
  $TEST_SESSION_CLASS: DurableObjectNamespace<$TEST_SESSION_CLASS>;
}

/** `prefix:rest` → `rest`. */
function after(text: string, prefix: string): string | undefined {
  return text.startsWith(prefix) ? text.slice(prefix.length) : undefined;
}

/**
 * The session's script, keyed on the message that started the turn rather
 * than on a queue: a follow-up turn and a recovered one both consume steps, and
 * which call comes next is not something a spec controls. Anything it does not
 * claim is echoed, which is how an answered question completes: the person's
 * words arrive as the next message.
 */
function script(view: ModelTurnView): MockStep {
  const text = view.lastUserText;
  // Fails every attempt, so the task settles failed in this project's words.
  if (text === "boom") return { error: "told to fail" };
  // `ask:<question>` asks the person, and answers once they have.
  const ask = after(text, "ask:");
  if (ask !== undefined) {
    return view.answered ? { text: "asked" } : askUser(ask, ["Yes", "No"]);
  }
  return { text: after(text, "echo:") ?? text };
}

/** The real session, on the scripted model. */
export class $TEST_SESSION_CLASS extends $SESSION_CLASS {
  override getModel(): ThinkModel {
    return scriptedModel(script);
  }
}

/** The real agent, running its contexts in the scripted session. */
export class $TEST_AGENT_CLASS extends $AGENT_CLASS {
  protected override harness() {
    return thinkHarness(this, $TEST_SESSION_CLASS);
  }
}

/** The real host, naming itself and the scripted agent by their test bindings. */
export class $TEST_HOST_CLASS extends $HOST_CLASS {
  // $block HOST_BINDINGS
}

const a2a = createA2AWorker<TestEnv>({
  manifest: hostManifest,
  agents: [
    defineAgent({
      tenant: "$TENANT",
      manifest,
      agent: (env: TestEnv) => env.$TEST_HOST_CLASS
    })
  ]
});

export default {
  async fetch(request: Request, env: TestEnv): Promise<Response> {
    return (await handleArtifactRoute(request, env)) ?? a2a(request, env);
  }
} satisfies ExportedHandler<TestEnv>;
