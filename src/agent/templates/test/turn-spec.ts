import type { AgentSpec } from "../../spec";
import { render } from "../../../shared/templates/render";
import source from "./turn.spec.ts.tpl";

/**
 * `test/turn.spec.ts`, on `think`: the whole A2A lifecycle on a scripted model.
 *
 * This is the spec that proves the project is wired: a gate-signed request
 * reaches the host, core's workflow runs the agent, the session's turn answers,
 * and the push callback the gate would receive says so. Nothing here touches
 * the network or a real model. A CLI agent's run needs a container, which the
 * pool never starts, so it has no such spec.
 */
export const turnSpec = (spec: AgentSpec): string =>
  render(source, { tokens: { TENANT: spec.tenant } });
