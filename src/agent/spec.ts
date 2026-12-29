/**
 * What one `npm create dynamicagents agent` run decides, and the names derived
 * from it. Pure data: every template is a function of this, so a spec can build
 * one and read what would be written without a process.
 *
 * A run decides it from a blueprint file (`./blueprint/`), which is where every
 * answer comes from: `./blueprint/to-spec.ts` is the one thing that builds an
 * {@link AgentSpec}.
 */

/** The loop an agent runs in. Its computer follows from it. */
export type Harness = "think" | "claude-code" | "codex";

/** Every harness, in the order the CLI offers them. */
export const HARNESSES = ["think", "claude-code", "codex"] as const;

/** A harness whose model runs in a CLI, in a container per session. */
export type CliHarness = Exclude<Harness, "think">;

export const isCli = (harness: Harness): harness is CliHarness =>
  harness !== "think";

/**
 * A capability the scaffold installs whole: its code, its bindings or secrets,
 * and on `think` its skill on the card. `browser` is `think`'s and `github` a
 * CLI's.
 */
export type Capability = "browser" | "github";

/** One skill on the agent's A2A card. */
export interface CardSkill {
  id: string;
  name: string;
  description: string;
  tags: readonly string[];
  examples: readonly string[];
}

/** One file of a skill, as its folder holds it: copied, never generated. */
export interface SkillFile {
  /** Relative to the skill's folder, `/`-separated. */
  path: string;
  bytes: Uint8Array;
  /** Whether it carries the execute bit, as a skill's script may. */
  executable: boolean;
}

/**
 * A skill the agent starts with, as its project carries it: a folder in the
 * agent's `.agents/skills/`, where the `skills` CLI reads and updates it.
 */
export interface Skill {
  /** The folder's name, which its `SKILL.md` names too. */
  name: string;
  files: readonly SkillFile[];
}

/** An MCP server, as core's `McpServerEntry` takes it. */
export interface McpServer {
  name: string;
  url: string;
  transport: "streamable-http" | "sse";
}

/**
 * What the agent *is* when it first starts: core's `DefinitionDefaults`. The
 * agent edits it live from there, and an unedited part follows each deploy.
 */
export interface Defaults {
  soul: string;
  skills: readonly Skill[];
  mcpServers: readonly McpServer[];
}

/** A container size: a named instance type, or a custom one. */
export type ContainerInstance =
  | "lite"
  | "standard-1"
  | "standard-2"
  | "standard-3"
  | "standard-4"
  | { vcpu: number; memoryMib: number; diskMb: number };

/** When a `think` agent compacts an A2A context's history, in tokens. */
export interface Compaction {
  /** Compact once the history's estimate passes this. */
  afterTokens: number;
  /** The recent tail a compaction keeps word for word. */
  keepRecentTokens: number;
}

/**
 * What a `think` agent compacts at where its blueprint says nothing.
 * `afterTokens` stays under the context window of every model `MODELS.think`
 * recommends (`src/train.ts`), or an A2A context's history overflows it before
 * it compacts. The tail is the one Looping-AI/coding-agents keeps.
 */
export const COMPACTION_DEFAULTS: Compaction = {
  afterTokens: 400_000,
  keepRecentTokens: 12_000
};

export interface AgentSpec {
  /**
   * The tenant id: a **public identifier**. A gate registers against it and it
   * rides in a JWT claim, so renaming one later is a re-registration, not a
   * refactor. Every class, binding and workflow name derives from it.
   */
  tenant: string;
  harness: Harness;
  /** The name on the agent card, e.g. `Support Agent`. */
  name: string;
  /** One line: what it does. Goes on the card. */
  description: string;
  /** The skills on the card, as the blueprint lists them. */
  cardSkills: readonly CardSkill[];
  defaults: Defaults;
  /**
   * The `skills-lock.json` the `skills` library wrote for the skills it tracks,
   * as it wrote it: those fetched from a repository. A skill copied from a
   * folder is the project's own and is not in it.
   */
  skillsLock?: string;
  /** The model id as the harness takes it, and its reasoning effort. */
  model: { id: string; effort?: string };
  /** Installed capabilities, in the order they are offered. */
  capabilities: readonly Capability[];
  /** A CLI harness's container size. */
  instance?: ContainerInstance;
  /**
   * When a `think` agent compacts an A2A context's history: what its blueprint changed of
   * `COMPACTION_DEFAULTS`.
   */
  compaction?: Partial<Compaction>;
}

/**
 * Every identifier a generated project spells more than once, derived from the
 * tenant id in one place.
 *
 * Deriving them rather than asking is what keeps a later merge of two generated
 * projects mechanical: two agents with different tenant ids cannot collide, and
 * nothing in a merge has to be renamed. `names()` in `./names.ts` is the only
 * thing that builds one.
 */
export interface AgentNames {
  /** The tenant id, as given. */
  tenant: string;
  /** `release-notes` → `ReleaseNotes`. */
  pascal: string;
  /** `release-notes` → `releaseNotes`. The `defineAgent` export. */
  camel: string;
  /** `release-notes` → `RELEASE_NOTES`. */
  screaming: string;
  /** Where the agent's own files live, relative to the project root. */
  dir: string;
  /** The task host class, and its Durable Object binding. */
  hostClass: string;
  /** The step agent class, and its Durable Object binding. */
  agentClass: string;
  /**
   * The session class. On `think` a facet of the step agent, exported and
   * never bound; on a CLI the Durable Object its container belongs to.
   */
  sessionClass: string;
  /** A CLI session's binding, which its egress names as `self`. */
  sessionBinding: string;
  /** A CLI session's egress entrypoint. */
  egressClass: string;
  /** The workflow's name in the account, which is unique across it. */
  workflowName: string;
  /** The R2 bucket a CLI session's disk is backed up to. */
  bucketName: string;
}
