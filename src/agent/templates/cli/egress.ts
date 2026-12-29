import type { AgentNames, AgentSpec, CliHarness } from "../../spec";
import { render } from "../../../shared/templates/render";
import { CLI_KINDS } from "./kinds";
import source from "./egress.ts.tpl";

/** `<dir>/egress.ts`: what a session's container reaches as the deployment. */
export function cliEgressTs(
  spec: AgentSpec & { harness: CliHarness },
  n: AgentNames
): string {
  const kind = CLI_KINDS[spec.harness];
  return render(source, {
    when: { github: spec.capabilities.includes("github") },
    tokens: {
      EGRESS_CLASS: n.egressClass,
      EGRESS_FN: kind.egressFn,
      LABEL: kind.label,
      HARNESS: kind.harness
    }
  });
}
