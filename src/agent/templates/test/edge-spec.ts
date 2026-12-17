import type { AgentSpec } from "../../spec";
import { render } from "../render";
import { quoted } from "../text";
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
      // With the quote prettier would pick: a card's name may hold a double
      // quote, which `JSON.stringify` would escape instead.
      NAME_LITERAL: quoted(spec.name)
    }
  });
