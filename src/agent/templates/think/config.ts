import { MODELS_URL } from "../../../train";
import type { AgentSpec } from "../../spec";
import { render } from "../render";
import { assigned } from "../text";
import source from "./config.ts.tpl";

/** `1_000_000`, as a number reads in source. */
export const grouped = (value: number): string =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "_");

/** `<dir>/config.ts` on `think`: the numbers only a deploy changes. */
export function thinkConfigTs(spec: AgentSpec): string {
  const compaction = spec.compaction ?? {
    afterTokens: 100_000,
    keepRecentTokens: 20_000
  };
  return render(source, {
    tokens: {
      MODELS_URL,
      // A long slug breaks after the `=`, so it keeps `assigned`.
      MODEL_ID: assigned("export const MODEL_ID", spec.model.id, 0),
      REASONING_EFFORT:
        spec.model.effort === undefined
          ? "export const REASONING_EFFORT: string | undefined = undefined;"
          : `export const REASONING_EFFORT: string | undefined = ${JSON.stringify(spec.model.effort)};`,
      COMPACT_AFTER_TOKENS: grouped(compaction.afterTokens),
      KEEP_RECENT_TOKENS: grouped(compaction.keepRecentTokens)
    }
  });
}
