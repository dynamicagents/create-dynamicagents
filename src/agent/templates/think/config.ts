import { MODEL_FAMILIES, MODELS_URL } from "../../../train";
import { COMPACTION_DEFAULTS, type AgentSpec } from "../../spec";
import { render } from "../../../shared/templates/render";
import { assigned, oneOf } from "../../../shared/templates/text";
import source from "./config.ts.tpl";

/** `1_000_000`, as a number reads in source. */
export const grouped = (value: number): string =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "_");

/** `<dir>/config.ts` on `think`: the numbers only a deploy changes. */
export function thinkConfigTs(spec: AgentSpec): string {
  const compaction = { ...COMPACTION_DEFAULTS, ...spec.compaction };
  return render(source, {
    tokens: {
      MODELS_URL,
      MODEL_FAMILIES: oneOf(MODEL_FAMILIES.codex),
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
