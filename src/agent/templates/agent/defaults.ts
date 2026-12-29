import type { AgentSpec, McpServer } from "../../spec";
import { render } from "../../../shared/templates/render";
import {
  expandedObject,
  objectArrayProp,
  stringProp,
  templateLiteral
} from "../../../shared/templates/text";
import source from "./defaults.ts.tpl";

const mcpServer = (it: McpServer, indent: number): string =>
  expandedObject(
    [
      stringProp("name", it.name, indent + 2),
      stringProp("url", it.url, indent + 2),
      stringProp("transport", it.transport, indent + 2, true)
    ],
    indent
  );

/**
 * `<dir>/defaults.ts`: the agent's Definition as it first starts, from the
 * blueprint. The soul is a template literal, so a reader sees the prose as it
 * was written rather than as escapes. The skills are `./skills.ts`'s, which
 * the project writes from their folders; the servers are a block, since how
 * many there are is the blueprint's.
 */
export const defaultsTs = (spec: AgentSpec): string =>
  render(source, {
    tokens: {
      SOUL: templateLiteral(spec.defaults.soul),
      // The whole body, `soul` included: a block cannot follow a property
      // that needs a trailing comma (`../../../shared/templates/render.ts`).
      DEFINITION_BODY: [
        "  soul: SOUL",
        "  skills: SKILLS",
        objectArrayProp("mcpServers", spec.defaults.mcpServers, mcpServer)
      ].join(",\n")
    }
  });
