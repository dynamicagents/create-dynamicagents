import { isCli, type AgentNames, type AgentSpec } from "../../spec";
import { render } from "../../../shared/templates/render";
import source from "./index.ts.tpl";

/**
 * `src/index.ts`: the Worker entry, its exports, the mount and the routes.
 *
 * Every `export … from` here names one class, and `namedFrom` never breaks a
 * single specifier however long the path, so these are written out in
 * `./index.ts.tpl` rather than laid out, and the tenant in each path is a
 * token.
 */
export const indexTs = (spec: AgentSpec, n: AgentNames): string =>
  render(source, {
    when: { think: !isCli(spec.harness), cli: isCli(spec.harness) },
    tokens: {
      TENANT: spec.tenant,
      CAMEL: n.camel,
      HOST_CLASS: n.hostClass,
      AGENT_CLASS: n.agentClass,
      SESSION_CLASS: n.sessionClass,
      EGRESS_CLASS: n.egressClass
    }
  });
