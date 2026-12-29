import { isCli, type AgentNames, type AgentSpec } from "../../spec";
import { render } from "../../../shared/templates/render";
import { assigned, namedFrom } from "../../../shared/templates/text";
import cliSource from "./worker.cli.ts.tpl";
import thinkSource from "./worker.think.ts.tpl";

/**
 * `test/worker.ts`: the Worker the suite runs.
 *
 * Two files rather than one with regions, because they share almost nothing.
 * On `think` the session's model is swapped for a scripted one and the agent
 * and host pointed at it, so a spec drives a whole turn. On a CLI the pool runs
 * no container, so the session is the real one over a stopped container, and a
 * spec reads what it is configured with.
 */
export function testWorkerTs(spec: AgentSpec, n: AgentNames): string {
  const T = `Test${n.pascal}`;
  if (isCli(spec.harness)) {
    return render(cliSource, {
      tokens: {
        TENANT: spec.tenant,
        SESSION_CLASS: n.sessionClass,
        LIVE_SESSION_CLASS: `Live${n.sessionClass}`,
        // Two names, so a long tenant id breaks it one per line.
        EGRESS_EXPORT: namedFrom(
          "export",
          [n.egressClass, "DirectoryBackupGateway"],
          "@/index"
        )
      }
    });
  }
  return render(thinkSource, {
    tokens: {
      TENANT: spec.tenant,
      AGENT_CLASS: n.agentClass,
      HOST_CLASS: n.hostClass,
      SESSION_CLASS: n.sessionClass,
      TEST_AGENT_CLASS: `${T}Agent`,
      TEST_HOST_CLASS: `${T}Host`,
      TEST_SESSION_CLASS: `${T}Session`,
      // The overrides that break after the `=` past the print width.
      HOST_BINDINGS: [
        assigned("protected override readonly hostBinding", `${T}Host`),
        assigned("protected override readonly stepAgentBinding", `${T}Agent`)
      ].join("\n")
    }
  });
}
