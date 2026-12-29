import type { AgentNames, CliHarness } from "../../spec";
import { render } from "../../../shared/templates/render";
import { objectProp, quoted } from "../../../shared/templates/text";
import { CLI_KINDS } from "./kinds";
import source from "./agent.ts.tpl";

/** `<dir>/agent.ts` on a CLI: core's `StepAgent`, running the CLI's harness. */
export const cliAgentTs = (harness: CliHarness, n: AgentNames): string =>
  render(source, {
    tokens: {
      AGENT_CLASS: n.agentClass,
      HARNESS_FN: CLI_KINDS[harness].harnessFn,
      LABEL: CLI_KINDS[harness].label,
      HARNESS: CLI_KINDS[harness].harness,
      // A block, since a long tenant id breaks `identity` one property per
      // line, and a block owns every property after the one it follows.
      HARNESS_OPTIONS: [
        `      namespace: this.env.${n.sessionBinding},`,
        "      // The binding the host names this agent by, which a session reports to.",
        objectProp(
          "identity",
          [
            ["binding", quoted(n.agentClass)],
            ["name", "this.name"]
          ],
          6,
          true
        )
      ].join("\n")
    }
  });
