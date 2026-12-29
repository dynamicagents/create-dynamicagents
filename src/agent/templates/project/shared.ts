/**
 * The module outside the agent's own directory that belongs to no agent in
 * particular: the words every task shares.
 *
 * **A constant, and that is deliberate.** Nothing in it names a tenant, so
 * every project this CLI generates has the same file, which is what makes a
 * later merge of two generated projects have nothing to reconcile here.
 * Anything agent-specific goes in the agent's own directory instead; see
 * `src/agent/templates/merge-notes.ts`. A `think` agent's `src/model.ts` is the
 * same in every `think` project, for the same reason
 * (`src/agent/templates/think/model.ts.tpl`).
 */
import copyTsSource from "./copy.ts.tpl";
import skillsMjsSource from "./skills.mjs.tpl";
import testWranglerConfigSource from "./test-wrangler-config.mjs.tpl";
import modelTsSource from "@/agent/templates/think/model.ts.tpl";

/** `src/copy.ts`: what this Worker's agents say that core refuses to write. */
export const copyTs = copyTsSource;

/** `src/model.ts`, on `think`: the one model a session runs. */
export const modelTs = modelTsSource;

/** `scripts/test-wrangler-config.mjs`: the pool's configuration, derived. */
export const testWranglerConfigMjs = testWranglerConfigSource;

/** `scripts/skills.mjs`: each agent's `skills.ts`, from its skill folders. */
export const skillsMjs = skillsMjsSource;
