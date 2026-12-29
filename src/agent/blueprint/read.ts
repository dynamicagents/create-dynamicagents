/**
 * An agent's blueprint, read: `../../shared/blueprint/read.ts` does the reading,
 * and this says what an agent's has to agree with, its harness.
 */
import { readAs, type BlueprintRead } from "../../shared/blueprint/read";
import { HARNESSES, type Harness } from "../spec";
import { agentSchema, type AgentBlueprint } from "./schema";

/** Read `file` as the blueprint of an agent on `harness`. */
export const readBlueprint = (
  file: string,
  harness: Harness
): BlueprintRead<AgentBlueprint> =>
  readAs<AgentBlueprint>(file, {
    kind: "agent",
    schema: agentSchema(harness),
    mismatch: ({ harness: named }) => {
      if (typeof named !== "string" || named === harness) return undefined;
      return {
        key: "harness",
        message: (HARNESSES as readonly string[]).includes(named)
          ? `This blueprint is for \`${named}\`, and this run creates an agent on \`${harness}\`. Run it with \`${named}\`, or write a \`${harness}\` starter with \`--init-blueprint\`.`
          : `\`${named}\` is not a harness. This run creates an agent on \`${harness}\`, so its blueprint says \`"harness": "${harness}"\`.`
      };
    }
  });
