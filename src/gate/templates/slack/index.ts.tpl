import { env } from "cloudflare:workers";
import { slackAdapter } from "@dynamicagents/gates-adapters/slack";
import { slackBuiltins } from "@dynamicagents/gates-builtins/slack";
import { createGate } from "@dynamicagents/gates-core/worker";
import { BUILTINS } from "@/config";

/**
 * The gate: gates-core, on Slack, with the two agents of gates-builtins.
 *
 * ```
 * /slack/events, /slack/interactivity   the Slack app's two request URLs
 * /.well-known/jwks.json                the public key agents verify it with
 * /a2a/notifications                    where every agent reports back
 * /agents/a2a, /icons/…, /a/…           its own two agents, the avatars Agents
 *                                       Admin makes, and the documents it writes
 * ```
 *
 * Installed at the top level because every Workflow and Durable Object loads this
 * module too, and reads what is installed here from inside its own isolate.
 */
const gate = createGate<Env>({
  adapter: slackAdapter({ teamId: env.SLACK_TEAM_ID }),
  builtins: slackBuiltins(BUILTINS),
  options: {
    publicOrigin: env.PUBLIC_ORIGIN,
    adminChannelId: env.ADMIN_CHANNEL_ID
    // How long questions and tasks wait, how long a task is kept, and what one
    // session covers have defaults. To change one, add it here:
    // https://github.com/dynamicagents/gates-core#defaults
  }
});

// Cloudflare finds each Workflow's and Durable Object's `class_name` in
// `wrangler.jsonc` among this module's exports.
export {
  CancelWorkflow,
  GateRegistry,
  MessageWorkflow
} from "@dynamicagents/gates-core/worker";
export { SyncNamesWorkflow } from "@dynamicagents/gates-adapters/slack";

// The gate's own agents. For each: the host that keeps its tasks, the identity
// that runs them, and the session a conversation runs in, which nothing binds,
// since it lives inside its identity. One workflow runs the tasks of both.
export {
  AdminHost,
  AdminIdentity,
  AdminSession,
  AvatarStore,
  OnboardingHost,
  OnboardingIdentity,
  OnboardingSession
} from "@dynamicagents/gates-builtins/slack";
export { OneStepWorkflow } from "@dynamicagents/agents-core/workflow";

if (!env.A2A_SIGNING_KEY?.trim()) {
  throw new Error("A2A_SIGNING_KEY is missing or empty");
}

export default {
  fetch: gate.fetch,
  scheduled: gate.scheduled
} satisfies ExportedHandler<Env>;
