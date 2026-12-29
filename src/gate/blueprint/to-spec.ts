/**
 * A blueprint that `./read.ts` accepted, as the {@link GateSpec} every template
 * reads. The one place a `GateSpec` is built, so the CLI and the specs scaffold
 * from a blueprint the same way.
 */
import type { BuiltinSpec, GateSpec } from "@/gate/spec";
import type { GateBlueprint } from "./schema";

const builtin = ({ model, addToSoul }: BuiltinSpec): BuiltinSpec => ({
  model,
  ...(addToSoul === undefined ? {} : { addToSoul: addToSoul.trim() })
});

export function specOf(blueprint: GateBlueprint): GateSpec {
  const { slack, builtins } = blueprint;
  const { avatarModel } = builtins.admin;
  return {
    name: blueprint.name.trim(),
    adapter: blueprint.adapter,
    address: blueprint.address,
    slack: { ...slack, appName: slack.appName.trim() },
    builtins: {
      admin: {
        ...builtin(builtins.admin),
        ...(avatarModel === undefined ? {} : { avatarModel })
      },
      onboarding: builtin(builtins.onboarding)
    }
  };
}
