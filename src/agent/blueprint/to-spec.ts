/**
 * A blueprint that `./read.ts` accepted, as the {@link AgentSpec} every
 * template reads. The one place an `AgentSpec` is built, so the CLI and the
 * specs scaffold from a blueprint the same way.
 */
import type { AgentSpec, Capability, Skill } from "@/agent/spec";
import type { AgentBlueprint } from "./schema";

/**
 * The skills a blueprint's `definition.skills` named, as `src/cli/skills.ts`
 * fetched them, and the lock the `skills` library wrote for those it tracks.
 * Data the blueprint only points at, so it arrives beside it.
 */
export interface FetchedSkills {
  skills: readonly Skill[];
  lock?: string;
}

const NONE: FetchedSkills = { skills: [] };

export function specOf(
  blueprint: AgentBlueprint,
  fetched: FetchedSkills = NONE
): AgentSpec {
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
      skills: fetched.skills,
      mcpServers: blueprint.definition.mcpServers
    },
    ...(fetched.lock === undefined ? {} : { skillsLock: fetched.lock }),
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
