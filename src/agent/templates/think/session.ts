import type { AgentNames, AgentSpec } from "../../spec";
import { render } from "../render";
import source from "./session.ts.tpl";

/** `<dir>/session.ts` on `think`: one A2A context's conversation. */
export const thinkSessionTs = (spec: AgentSpec, n: AgentNames): string =>
  render(source, {
    tokens: { SESSION_CLASS: n.sessionClass, TENANT: spec.tenant }
  });
