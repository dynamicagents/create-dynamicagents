/**
 * The blueprints the gate's specs generate projects from, read through the same
 * path the CLI reads a file through, as `src/agent/fixtures.ts` does for an
 * agent's and for the same reasons.
 *
 * Not a `.spec.ts` file, and nothing but a spec imports it, so the bundle cannot
 * reach it; `scripts/verify-package.mjs` checks that it didn't.
 */
import { MODELS } from "@/train";
import { readBlueprint } from "./blueprint/read";
import { specOf } from "./blueprint/to-spec";
import type { Adapter, GateSpec } from "./spec";

const [{ id, effort }] = MODELS.think;

/** A blueprint as a person would fill the starter: on `workers.dev`. */
export const blueprintFor = (
  adapter: Adapter,
  name = "acme-gate"
): Record<string, unknown> => ({
  kind: "gate",
  adapter,
  name,
  address: `https://${name}.acme.workers.dev`,
  slack: {
    appName: "Acme Agents",
    teamId: "T0123456789",
    adminChannelId: "C0123456789"
  },
  builtins: {
    admin: { model: { id, effort } },
    onboarding: { model: { id, effort } }
  }
});

/**
 * Every field a blueprint can set, each unlike the starter's, with text long
 * enough to wrap: a domain of its own, a private channel's older `G…` id, a
 * model without an effort, and an avatar model with every type `input` takes.
 */
export const maximalBlueprint = (
  adapter: Adapter
): Record<string, unknown> => ({
  ...blueprintFor(adapter, "people-and-places"),
  address: "https://agents.people-and-places.example.com",
  slack: {
    appName: 'The "People & Places" Agents',
    teamId: "T9876543210",
    adminChannelId: "G9876543210"
  },
  builtins: {
    admin: {
      model: { id: MODELS.think[1].id },
      addToSoul:
        "Every agent's name starts with its team, like `design-review`.\n\nAsk before deleting one: ${not} a placeholder, and a \\ stays.",
      avatarModel: {
        id: "google/nano-banana-3",
        input: {
          aspect_ratio: "1:1",
          output_format: "jpg",
          prompt_upsampling: true,
          seed: 42
        }
      }
    },
    onboarding: {
      model: { id, effort: "medium" },
      addToSoul: "To reach the people who run the agents, write in #it-help."
    }
  }
});

/** A blueprint as the CLI would read it, or a throw naming every problem. */
export function specFrom(blueprint: Record<string, unknown>): GateSpec {
  const read = readBlueprint(
    JSON.stringify(blueprint),
    blueprint.adapter as Adapter
  );
  if (!read.ok) {
    throw new Error(
      `fixture: ${read.problems.map((p) => `${p.path}: ${p.message}`).join("; ")}`
    );
  }
  return specOf(read.blueprint);
}

export const specs = {
  slack: specFrom(blueprintFor("slack")),
  maximalSlack: specFrom(maximalBlueprint("slack"))
} as const;

/** Each fixture with a label, for `describe.each`. */
export const variants = (): { label: string; spec: GateSpec }[] =>
  Object.entries(specs).map(([label, spec]) => ({ label, spec }));
