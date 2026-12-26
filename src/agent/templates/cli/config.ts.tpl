import type { Reconcile } from "@dynamicagents/agents-core/workflow";
import type { SandboxObjectConfig } from "@dynamicagents/agents-harnesses/sandbox";

/**
 * What this agent runs with: its model, the container each session runs in, and
 * how long a task waits on its run. What the agent *is* lives in its Definition
 * instead (`./defaults.ts`), which it and its people edit live; this file is
 * what only a deploy changes.
 *
 * The container's daemon reads it too (`./driver.ts`), so it imports types
 * only: a value import here would be bundled into the container.
 */

/**
 * The model $LABEL runs, and its effort: a family, or a full id to stay on
 * that model. The families are $MODEL_FAMILIES,
 * and each moves to its newest model with `@dynamicagents/agents-harnesses`, in
 * the A2A contexts already open too. Every id is at
 * $PROVIDER_MODELS_URL
 *
 * It reaches the model through AI Gateway, which holds the provider's key or
 * bills the account; there is no model credential in this project.
 */
// $block MODEL

/**
 * The container each session runs in: a named instance type, or a size of its
 * own. A checkout's install and build beside the CLI are what size it.
 */
// $block INSTANCE

/**
 * How long a task's workflow waits for its run's next event before it asks the
 * agent, and how long it keeps asking before it fails the task. A CLI run can
 * go quiet for minutes inside one tool call.
 */
export const RECONCILE: Reconcile = {
  afterMs: 5 * 60_000,
  maxMs: 30 * 60_000
};
