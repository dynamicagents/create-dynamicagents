/**
 * A gate's blueprint, read: `src/shared/blueprint/read.ts` does the reading, and
 * this says what a gate's has to agree with, its adapter.
 */
import { ADAPTERS, type Adapter } from "@/gate/spec";
import { readAs, type BlueprintRead } from "@/shared/blueprint/read";
import { gateSchema, type GateBlueprint } from "./schema";

/** Read `file` as the blueprint of a gate on `adapter`. */
export const readBlueprint = (
  file: string,
  adapter: Adapter
): BlueprintRead<GateBlueprint> =>
  readAs<GateBlueprint>(file, {
    kind: "gate",
    schema: gateSchema(adapter),
    mismatch: ({ adapter: named }) => {
      if (typeof named !== "string" || named === adapter) return undefined;
      return {
        key: "adapter",
        message: (ADAPTERS as readonly string[]).includes(named)
          ? `This blueprint is for \`${named}\`, and this run creates a gate on \`${adapter}\`. Run it with \`${named}\`, or write a \`${adapter}\` starter with \`--init-blueprint\`.`
          : `\`${named}\` is not an adapter. This run creates a gate on \`${adapter}\`, so its blueprint says \`"adapter": "${adapter}"\`.`
      };
    }
  });
