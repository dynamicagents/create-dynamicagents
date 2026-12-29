import type { AgentNames, AgentSpec, CliHarness } from "../../spec";
import { render } from "../../../shared/templates/render";
import { CLI_KINDS } from "./kinds";
import source from "./session.ts.tpl";

/** `<dir>/session.ts` on a CLI: one A2A context's container. */
export function cliSessionTs(
  spec: AgentSpec & { harness: CliHarness },
  n: AgentNames
): string {
  const kind = CLI_KINDS[spec.harness];
  return render(source, {
    when: { github: spec.capabilities.includes("github") },
    tokens: {
      EGRESS_CLASS: n.egressClass,
      LABEL: kind.label,
      HARNESS: kind.harness,
      SESSION_ALIAS: `${kind.sessionBase}Base`,
      SESSION_BASE: kind.sessionBase,
      SESSION_BINDING: n.sessionBinding,
      SESSION_CLASS: n.sessionClass,
      TENANT: spec.tenant
    }
  });
}
