import type { DefinitionDefaults } from "@dynamicagents/agents-core";
import { SKILLS } from "./skills";

/**
 * Who this agent is when it first starts: the defaults of its Definition,
 * written from the blueprint it was created from.
 *
 * The agent and the people talking to it edit its Definition live, with core's
 * `definition_*` tools, and an edit is stored over these: an unedited part
 * follows each deploy, and an edited one keeps its edit. So a change here
 * reaches the agent at its next deploy, unless somebody already changed that
 * part through it.
 *
 * Its skills are folders in `.agents/skills/`, which `skills.ts` carries as
 * data: AGENTS.md says how to add, update and remove one.
 */
export const SOUL = $SOUL;

export const DEFAULTS: DefinitionDefaults = {
  // $block DEFINITION_BODY
};
