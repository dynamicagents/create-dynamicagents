import type { AgentSpec, DefinitionSkill, McpServer } from "../../spec";
import { render } from "../render";
import {
  expandedObject,
  objectArrayProp,
  quoted,
  stringProp,
  templateLiteral
} from "../text";
import source from "./defaults.ts.tpl";

/** One file of a skill, laid out at `indent`. */
const skillFile = (
  file: DefinitionSkill["files"][number],
  indent: number
): string => {
  const pad = " ".repeat(indent + 2);
  return expandedObject(
    [
      stringProp("path", file.path, indent + 2),
      `${pad}content: ${templateLiteral(file.content)}`,
      ...(file.encoding === undefined
        ? []
        : [`${pad}encoding: ${quoted(file.encoding)}`])
    ],
    indent
  );
};

const skill = (it: DefinitionSkill, indent: number): string =>
  expandedObject(
    [
      stringProp("name", it.name, indent + 2),
      objectArrayProp("files", it.files, skillFile, indent + 2)
    ],
    indent
  );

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
 * blueprint. The soul and each skill file are template literals, so a reader
 * sees the prose as it was written rather than as escapes; the lists are a
 * block, since how many elements they hold is the blueprint's.
 */
export const defaultsTs = (spec: AgentSpec): string =>
  render(source, {
    tokens: {
      SOUL: templateLiteral(spec.defaults.soul),
      // The whole body, `soul` included: a block cannot follow a property
      // that needs a trailing comma (`../render.ts`).
      DEFINITION_BODY: [
        "  soul: SOUL",
        objectArrayProp("skills", spec.defaults.skills, skill),
        objectArrayProp("mcpServers", spec.defaults.mcpServers, mcpServer)
      ].join(",\n")
    }
  });
