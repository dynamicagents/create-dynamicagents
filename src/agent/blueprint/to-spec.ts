/**
 * A blueprint that `./read.ts` accepted, as the {@link AgentSpec} every
 * template reads. The one place an `AgentSpec` is built, so the CLI and the
 * specs scaffold from a blueprint the same way.
 */
import type { AgentSpec, Capability } from "../spec";
import type { AgentBlueprint } from "./schema";

export function specOf(blueprint: AgentBlueprint): AgentSpec {
  const capabilities: Capability[] = [];
  if ("browser" in blueprint.capabilities && blueprint.capabilities.browser) {
    capabilities.push("browser");
  }
  if ("github" in blueprint.capabilities && blueprint.capabilities.github) {
    capabilities.push("github");
  }
  return {
    tenant: blueprint.name.trim(),
    harness: blueprint.harness,
    name: blueprint.card.displayName.trim(),
    description: blueprint.card.description.trim(),
    cardSkills: blueprint.card.skills.map((skill) => ({
      id: skill.id.trim(),
      name: skill.name.trim(),
      description: skill.description.trim(),
      tags: skill.tags,
      examples: skill.examples
    })),
    defaults: {
      soul: blueprint.definition.soul.trim(),
      skills: blueprint.definition.skills,
      mcpServers: blueprint.definition.mcpServers
    },
    model: {
      id: blueprint.model.id.trim(),
      ...(blueprint.model.effort === undefined
        ? {}
        : { effort: blueprint.model.effort })
    },
    capabilities,
    ...("container" in blueprint
      ? { instance: blueprint.container.instance }
      : {}),
    ...("compaction" in blueprint ? { compaction: blueprint.compaction } : {})
  };
}
