import type { AgentNames } from "../../spec";
import { render } from "../../../shared/templates/render";
import source from "./agent.ts.tpl";

/** `<dir>/agent.ts` on `think`: core's `StepAgent`, running Think's harness. */
export const thinkAgentTs = (n: AgentNames): string =>
  render(source, {
    tokens: { AGENT_CLASS: n.agentClass, SESSION_CLASS: n.sessionClass }
  });
