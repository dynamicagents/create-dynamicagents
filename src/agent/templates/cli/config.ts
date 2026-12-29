import { MODEL_FAMILIES, PROVIDER_MODELS_URL } from "../../../train";
import type { AgentSpec, CliHarness } from "../../spec";
import { render } from "../../../shared/templates/render";
import { oneOf, quoted, stringProp } from "../../../shared/templates/text";
import { grouped } from "../think/config";
import { CLI_KINDS } from "./kinds";
import source from "./config.ts.tpl";

/** `<dir>/config.ts` on a CLI: the model and the container, which only a deploy changes. */
export function cliConfigTs(spec: AgentSpec & { harness: CliHarness }): string {
  const instance = spec.instance ?? "standard-2";
  const { id, effort } = spec.model;
  const model = [
    stringProp("model", id, 2, effort === undefined),
    ...(effort === undefined ? [] : [stringProp("effort", effort, 2, true)])
  ].join(",\n");
  return render(source, {
    tokens: {
      LABEL: CLI_KINDS[spec.harness].label,
      PROVIDER_MODELS_URL: PROVIDER_MODELS_URL[spec.harness],
      MODEL_FAMILIES: oneOf(MODEL_FAMILIES[spec.harness]),
      FAMILY_MOVES_WITH: CLI_KINDS[spec.harness].familyMovesWith,
      // Written expanded, which prettier keeps: a computed number of keys.
      MODEL: `export const MODEL = {\n${model}\n} as const;`,
      INSTANCE:
        typeof instance === "string"
          ? `export const INSTANCE: SandboxObjectConfig["instance"] = ${quoted(instance)};`
          : [
              'export const INSTANCE: SandboxObjectConfig["instance"] = {',
              `  vcpu: ${instance.vcpu},`,
              `  memoryMib: ${grouped(instance.memoryMib)},`,
              `  diskMb: ${grouped(instance.diskMb)}`,
              "};"
            ].join("\n")
    }
  });
}
