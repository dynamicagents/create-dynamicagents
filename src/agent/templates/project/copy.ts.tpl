import type { A2ACopy } from "@dynamicagents/agents-core/task";

/**
 * The words this Worker's agents say that core refuses to write: what a person
 * reads when a task ends without an answer.
 *
 * At the top level rather than inside the agent's directory because nothing
 * here names an agent, which is also what lets a second agent share it
 * unchanged.
 */

/** What a person reads when a task ends with no answer to give them. */
export const copy: A2ACopy = {
  /** A task whose steps failed. The diagnostic is logged, not shown. */
  failed: "Sorry, something went wrong handling that request.",
  /** A task that finished with nothing to say. */
  emptyReply:
    "I finished, but had nothing to report. Ask again if you expected an answer."
};
