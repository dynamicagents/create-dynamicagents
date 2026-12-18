import { createA2AWorker } from "@dynamicagents/agents-core/worker";
import { handleArtifactRoute } from "@dynamicagents/agents-core/artifacts";

import { hostManifest } from "./host-manifest";
import { $CAMEL } from "./agents/$TENANT/definition";

// Durable Objects, Workflows and entrypoints must be exported from the Worker
// entry so the runtime can resolve them by class name: the task host, the step
// agent its tasks run on, and the session class each A2A context runs in.
// $when think
//
// The session class is a **facet**: it is created beneath its step agent, so it
// needs no wrangler binding and no `new_sqlite_classes` entry, only this export.
// $end
export { $HOST_CLASS } from "./agents/$TENANT/host";
export { $AGENT_CLASS } from "./agents/$TENANT/agent";
export { $SESSION_CLASS } from "./agents/$TENANT/session";
// $when cli
// What a session's container reaches as the deployment. An entrypoint, so it is
// on `ctx.exports`, where the session's config finds it.
export { $EGRESS_CLASS } from "./agents/$TENANT/egress";
// $end

// Core's workflow, re-exported unmodified: it runs every task in this Worker,
// on whichever agent its params name, so every agent shares one binding of it.
export { OneStepWorkflow } from "@dynamicagents/agents-core/workflow";
// $when cli

// Where a session's container disk is backed up to R2. Not optional: a session
// reaches it through `ctx.exports`, which lists only what this module exports.
export { DirectoryBackupGateway } from "@dynamicagents/agents-harnesses/sandbox";
// $end

/**
 * One Worker, one agent, addressed by A2A `tenant`.
 *
 * ```
 * /.well-known/agent-card.json   the stub card for this deployment
 * /.well-known/jwks.json         the public key, verifying every card it signs
 * /a2a                           the agent, picked by params.tenant
 * ```
 *
 * A tenant is required on every request: there is no default agent and no
 * implicit routing, and that holds with one agent exactly as it would with
 * twenty. `AgentInterface.tenant` is the A2A mechanism for it, and §8.3.2
 * requires a client to send the value the interface it selected declared.
 *
 * The card is why it is a tenant rather than a path prefix: its location is a
 * **well-known URI**, which RFC 8615 defines per-authority, so this origin
 * serves exactly one card and a gate pins one key for whatever is behind
 * it. That card is a stub (`./host-manifest.ts`); the agent's own comes from
 * `GetExtendedAgentCard`.
 *
 * **A second agent in this Worker** is another directory under `./agents/`,
 * another `defineAgent` imported above, another name in `agents` below, and its
 * own bindings and migration tag — AGENTS.md carries the whole recipe.
 */
const a2a = createA2AWorker<Env>({
  manifest: hostManifest,
  agents: [$CAMEL]
});

export default {
  /**
   * The artifact links first, everything else after — and the order is the
   * requirement, not a preference.
   *
   * `handleArtifactRoute` answers `null` for every path it does not claim, so
   * in front it costs the A2A router nothing and takes nothing from it. Behind
   * it, `/a/<token>` reaches a router that knows nothing about the prefix, and
   * what that costs is a link that opens onto the wrong answer rather than a
   * failure anyone notices. The artifact routes are not A2A and deliberately
   * sit outside it: no gate token, no tenant, and the token in the path is
   * the whole credential.
   */
  async fetch(request: Request, env: Env): Promise<Response> {
    return (await handleArtifactRoute(request, env)) ?? a2a(request, env);
  }
} satisfies ExportedHandler<Env>;
