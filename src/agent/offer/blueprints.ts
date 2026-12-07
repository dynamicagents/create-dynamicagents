/**
 * Which agent `npm create dynamicagents agent` writes, one of the menus
 * `./` holds, read by `src/cli.ts` and by nothing a template writes. Pure, so
 * the spec needs no process.
 *
 * An entry is not enough on its own: `../files.ts` writes the generic project
 * for any spec it does not dispatch, so a new entry here needs a dispatch there
 * in the same change, or the menu would offer an agent and write another one.
 * Deliberately nothing listed before it exists, so the menu never offers
 * something that answers with an apology.
 */
import type { CoderName, SubAgentName } from "../spec";

export interface Blueprint {
  /** What a user types: `npm create dynamicagents@latest agent <value>`. */
  value: string;
  label: string;
  /** Shown beside the option the menu has focused. */
  hint: string;
  /** Shown once it is picked. */
  about: string;
  /**
   * The sub-agent it delegates to, by the tool name its model calls: `general`
   * for research, `coding_session` for a session of its coding CLI. `optional` is
   * whether the CLI asks for it (`--no-subagent`), or it is what the agent is
   * for and always written.
   */
  subAgent: { name: SubAgentName; optional: boolean };
  /**
   * The coding CLIs it can hand its tasks to, from `./coders.ts`, the first
   * being the default. Absent: it runs none, and `--coder` is refused.
   */
  coders?: readonly CoderName[];
  /**
   * What the tenant id and the description default to, where a blueprint has
   * an identity of its own. The CLI still takes either, from a flag or a prompt.
   */
  defaults?: { tenant: string; description: string };
}

export const BLUEPRINTS: readonly Blueprint[] = [
  {
    value: "generic",
    label: "Generic",
    hint: "a delegating assistant, and the one to start from",
    about:
      "A delegating assistant: it answers over A2A on a Workers AI model, hands self-contained work to a research sub-agent, and keeps one continuous, self-compacting conversation per caller with a durable memory. Its own Worker, its own wrangler config, its own tenant.",
    subAgent: { name: "general", optional: true }
  },
  {
    value: "coding-cli",
    label: "Coding CLI",
    hint: "hands tasks to a coding CLI in a container",
    about:
      "An agent that hands tasks to a coding CLI, Claude Code, running in a sandbox container with a full shell, and shares the files it makes as links. Needs Containers and at least one `claude setup-token` credential.",
    subAgent: { name: "coding_session", optional: false },
    coders: ["claude-code"],
    defaults: {
      tenant: "coding-cli",
      description:
        "Gets a task done with Claude Code sessions in a Cloudflare container, and shares the files they make."
    }
  }
];

/** The blueprint a command-line argument names, in any case. */
export const blueprintOf = (arg: string): Blueprint | undefined =>
  BLUEPRINTS.find((blueprint) => blueprint.value === arg.toLowerCase());
