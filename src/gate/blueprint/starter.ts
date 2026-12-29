/**
 * The blueprint a gate starts from: what it holds, printed by
 * `src/shared/blueprint/starter.ts` with the schema's descriptions as its
 * comments.
 */
import type { Adapter } from "@/gate/spec";
import { PLACEHOLDER } from "@/shared/blueprint/fields";
import { printStarter, schemaUrl } from "@/shared/blueprint/starter";
import { MODELS } from "@/train";
import { jsonSchemaOf } from "./schema";

/** The values a starter holds: placeholders, and the recommended rest. */
function starterValue(
  adapter: Adapter,
  version: string
): Record<string, unknown> {
  // Both agents run on Think's loop, so what it recommends is theirs too.
  const [{ id, effort }] = MODELS.think;
  return {
    $schema: schemaUrl(version, "gate", adapter),
    kind: "gate",
    adapter,
    name: `${PLACEHOLDER} the gate's name, like acme-gate`,
    address: `${PLACEHOLDER} its address, like https://acme-gate.acme.workers.dev`,
    slack: {
      appName: `${PLACEHOLDER} the app's name in Slack, like Acme Agents`,
      teamId: `${PLACEHOLDER} the workspace's id, like T0123456789`,
      adminChannelId: `${PLACEHOLDER} the admin channel's id, like C0123456789`
    },
    builtins: {
      admin: { model: { id, effort } },
      onboarding: { model: { id, effort } }
    }
  };
}

/** The starter for a gate on `adapter`, as the text of its file. */
export const starterBlueprint = (adapter: Adapter, version: string): string =>
  printStarter({
    kind: "gate",
    on: adapter,
    title: `A blueprint for a Dynamic Agents gate on ${adapter}: what it is, as data.`,
    value: starterValue(adapter, version),
    schema: jsonSchemaOf(adapter)
  });
