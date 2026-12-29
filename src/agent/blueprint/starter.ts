/**
 * The blueprint an agent starts from: what it holds, printed by
 * `../../shared/blueprint/starter.ts` with the schema's descriptions as its
 * comments.
 */
import { PLACEHOLDER } from "../../shared/blueprint/fields";
import { printStarter, schemaUrl } from "../../shared/blueprint/starter";
import { MODELS } from "../../train";
import type { Harness } from "../spec";
import { jsonSchemaOf } from "./schema";

/** The values a starter holds: placeholders, and the recommended rest. */
function starterValue(
  harness: Harness,
  version: string
): Record<string, unknown> {
  const [model] = MODELS[harness];
  const common = {
    $schema: schemaUrl(version, "agent", harness),
    kind: "agent",
    harness,
    name: `${PLACEHOLDER} the tenant id, like support`,
    card: {
      displayName: `${PLACEHOLDER} the name on its card, like Support Agent`,
      description: `${PLACEHOLDER} one line saying what it does`,
      skills: [
        {
          id: `${PLACEHOLDER} an id, like answer-questions`,
          name: `${PLACEHOLDER} the skill's name`,
          description: `${PLACEHOLDER} what it does when asked for this`,
          tags: [],
          examples: []
        }
      ]
    },
    definition: {
      soul: `${PLACEHOLDER} who the agent is and how it works, in a few short paragraphs`,
      skills: [],
      mcpServers: []
    },
    model: {
      id: model.id,
      ...("effort" in model ? { effort: model.effort } : {})
    }
  };
  if (harness === "think") {
    return { ...common, capabilities: { browser: false } };
  }
  return {
    ...common,
    capabilities: { github: false },
    container: { instance: { vcpu: 2, memoryMib: 6144, diskMb: 8000 } }
  };
}

/** The starter for an agent on `harness`, as the text of its file. */
export const starterBlueprint = (harness: Harness, version: string): string =>
  printStarter({
    kind: "agent",
    on: harness,
    title: `A blueprint for one Dynamic Agent on ${harness}: what it is, as data.`,
    value: starterValue(harness, version),
    schema: jsonSchemaOf(harness)
  });
