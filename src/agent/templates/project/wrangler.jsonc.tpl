/**
 * One Worker, one agent.
 *
 * The agent is a **tenant** of this deployment, routed by `src/index.ts` on the
 * A2A `params.tenant`. That holds with one agent exactly as it would with
 * several, which is what makes adding a second one additive: another directory
 * under `src/agents/`, another block in each list below, and a new migration
 * tag. AGENTS.md carries the recipe.
 *
 * https://developers.cloudflare.com/workers/wrangler/configuration/
 */
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "$TENANT",
  "main": "src/index.ts",
  // The date is the runtime: a workerd version *is* a release date, and this is
  // the one the pinned wrangler version installs. No `compatibility_flags`
  // beside it, and that is the date's doing — `nodejs_compat` is on by default
  // from 2026-08-04, so declaring it here would say nothing this date does not
  // already say.
  "compatibility_date": "$COMPATIBILITY_DATE",

  // **One origin, and keep it.**
  //
  // Core derives the card's interface URL, its `jku` and the token audience it
  // verifies from `new URL(request.url).origin`. A second origin therefore
  // advertises a second audience, and a gate token minted for one does
  // not verify against the other — it could only ever serve a card nobody can
  // call.
  //
  // `workers_dev` is on so the first deploy is reachable at a URL you already
  // have. Moving to a domain of your own is one change: turn it off, declare
  // the route, deploy, and re-register the tenant with your gate against
  // the new origin.
  //
  //   "workers_dev": false,
  //   "routes": [{ "pattern": "agents.example.com", "custom_domain": true }]
  "workers_dev": true,

  "observability": {
    "enabled": true
  },

  // --- required by core -----------------------------------------------------

  // The agent's model, a Workers AI one or another provider's, is reached
  // through this binding and AI Gateway. There is no model credential in this
  // project: Cloudflare authenticates this binding for the Worker.
  // `remote: true` reflects reality, since the binding has no local execution
  // mode, and suppresses wrangler's per-run warning; the test pool turns it off
  // (vitest.config.ts) so no connection is opened per test file.
  "ai": {
    "binding": "AI",
    "remote": true
  },
  // $when browser

  // `@dynamicagents/agents-plugins/browser`, installed in
  // $DIR/plugins.ts. Browser Rendering is a paid-plan
  // binding, and `remote: true` is required for it under `wrangler dev`.
  "browser": {
    "binding": "BROWSER",
    "remote": true
  },

  // The Dynamic Worker the browser tool runs the model's code in: a fresh one
  // per call, with no network access of its own. The plugin declares this
  // binding alongside `BROWSER`, so an agent that has one and not the other
  // fails at start rather than at its first browser call.
  //
  // Not inherited by a named environment, so each one needs its own entry.
  "worker_loaders": [{ "binding": "LOADER" }],
  // $end

  // The agent's task host, which holds a caller's A2A tasks, and the step agent
  // its pipeline runs on, which holds the SQLite-backed Session — one
  // continuous history plus writable memory. Both are keyed by the verified
  // caller, which is what makes a task unreachable from any other caller by
  // construction.
  //
  // A host's binding is named as its class: `hostBinding` in
  // $DIR/host.ts names it, and the pipeline reaches the
  // host through it.
  //
  // $when subAgent
  // The sub-agent class (`$CHILD_CLASS`) is deliberately absent. It is a
  // facet created beneath its agent, so it needs no binding and no
  // `new_sqlite_classes` entry — only its export from src/index.ts. It does
  // need a test-only binding; see the comment in vitest.config.ts.
  //
  // $end
  // `ARTIFACTS` is **not optional**. Core files every sub-agent note on the
  // task's transcript and posts a link instead of the note, so an agent Durable
  // Object that starts without this binding throws `ArtifactsNotBoundError`
  // naming every part of the wiring — the route delegation at the top of
  // `fetch` in src/index.ts included, since without that one an artifact URL
  // falls through to routes that know nothing about it. The class is core's
  // own, re-exported unchanged from src/index.ts, and one object serves the
  // whole deployment: a reader arrives holding a token and nothing else, so the
  // object it reaches cannot be keyed by task.
  "durable_objects": {
    "bindings": [
      // $block DO_BINDINGS
    ]
  },

  // **A tag is applied once, ever.** Anything appended to a tag already
  // deployed is simply never applied: the class is never created, and the
  // failure surfaces far from this file — at the first request to the agent, or
  // at deploy with "New version of script does not export class 'X' which is
  // depended on by existing Durable Objects". Always add a new tag.
  //
  // Removing a class from the code reclaims nothing on its own either: every
  // object it created keeps its storage, unreachable and still billed.
  // `deleted_classes` in a new tag is the line that frees them, and it is
  // irreversible.
  "migrations": [
    {
      // $block MIGRATION_V1
    }
  ],

  // The agent's pipeline: every task is an instance, its id the task's. The
  // name is derived from the tenant id rather than from this Worker, so moving
  // the agent into another Worker never renames it — a rename would abandon
  // every instance still running under the old name.
  "workflows": [
    {
      "name": "$WORKFLOW_NAME",
      "binding": "$WORKFLOW_BINDING",
      "class_name": "$WORKFLOW_CLASS"
    }
  ],

  // What an operator fills in; `.env.example` says what each one is. Declared
  // here because `secrets.required` is what drives type generation and
  // `wrangler dev`'s missing-secret warnings — so a name left here and unset is
  // typed as a definite string that is undefined at runtime.
  "secrets": {
    "required": ["A2A_SIGNING_KEY", "GATE_ORIGINS"]
  }
}
