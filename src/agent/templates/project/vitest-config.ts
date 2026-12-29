import { isCli, type AgentNames, type AgentSpec } from "../../spec";
import { render } from "../../../shared/templates/render";
import source from "./vitest.config.ts.tpl";

/** `vitest.config.ts`: one pool, in the real Workers runtime. */
export function vitestConfigTs(spec: AgentSpec, n: AgentNames): string {
  const T = `Test${n.pascal}`;
  const durableObject = (className: string): string =>
    `          ${className}: {\n            className: "${className}",\n            useSQLite: true\n          }`;

  return render(source, {
    when: {
      think: !isCli(spec.harness),
      github: spec.capabilities.includes("github")
    },
    tokens: {
      // A computed list of names, so a block: which element is last decides
      // where the commas go.
      DURABLE_OBJECTS: isCli(spec.harness)
        ? ""
        : [`${T}Host`, `${T}Agent`, `${T}Session`]
            .map(durableObject)
            .join(",\n")
    }
  });
}
