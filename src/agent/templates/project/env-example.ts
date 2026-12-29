import { isCli, type AgentSpec } from "../../spec";
import { render } from "../../../shared/templates/render";
import source from "./env.example.tpl";

/**
 * `.env.example`: the secrets, and why there is none for a model.
 *
 * A bare `.tpl`, which prettier has no parser for and skips, the same thing it
 * does with the `.env.example` a generated project holds, so nothing is lost.
 */
export const envExample = (spec: AgentSpec): string =>
  render(source, {
    when: { github: spec.capabilities.includes("github") },
    tokens: {
      TENANT: spec.tenant,
      CONTAINER_NOTE: isCli(spec.harness)
        ? ", and its CLI's container\n# reaches it through the egress, which holds a placeholder in its place"
        : ""
    }
  });
