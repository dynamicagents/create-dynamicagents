import type { AgentSpec } from "../../spec";
import { render } from "../../../shared/templates/render";
import { assigned } from "../../../shared/templates/text";
import source from "./edge.spec.ts.tpl";

/**
 * `test/edge.spec.ts` — the zero-trust edge, with no model involved.
 *
 * It drives the **production** Worker (`src/index.ts`), not the scripted one:
 * nothing here reaches a Durable Object, so there is nothing to stub.
 */
export const edgeSpec = (spec: AgentSpec): string =>
  render(source, {
    tokens: {
      TENANT: spec.tenant,
      // Laid out as prettier lays it: a card's name may be long enough to
      // break after the `=`, and may hold quotes of either kind.
      NAME_CONST: assigned("const NAME", spec.name, 0)
    }
  });
