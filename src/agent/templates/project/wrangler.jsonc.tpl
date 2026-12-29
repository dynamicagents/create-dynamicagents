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
  // the one the pinned wrangler version installs. `nodejs_compat` is on by
  // default from 2026-08-04, so declaring it here would say nothing this date
  // does not already say.
  "compatibility_date": "$COMPATIBILITY_DATE",
  // Every `fetch` goes out as anybody's on the internet would. Without this,
  // Cloudflare answers a call between two Workers of one account on
  // `workers.dev` with a 404 (error 1042), so this agent and a gate there could
  // not reach each other. Nothing local shows it missing.
  "compatibility_flags": ["global_fetch_strictly_public"],
  // $when cli

  // The daemon each container runs, bundled before every deploy, dev run and
  // type generation. `scripts/build-daemon.mjs` says why it is built rather
  // than committed.
  "build": { "command": "node scripts/build-daemon.mjs" },

  // Core's artifact tools write each version with isomorphic-git, and an
  // artifact made from a file in a session's container is that whole file:
  // the default CPU limit cuts a large one off mid-write.
  "limits": { "cpu_ms": 300000 },
  // $end

  // **One origin, and keep it.**
  //
  // Core derives the card's interface URL, its `jku` and the token audience it
  // verifies from `new URL(request.url).origin`. A second origin therefore
  // advertises a second audience, and a gate token minted for one does not
  // verify against the other: it could only ever serve a card nobody can call.
  //
  // `workers_dev` is on so the first deploy is reachable at a URL you already
  // have. Moving to a domain of your own is one change: turn it off, declare
  // the route, deploy, and re-register the tenant with your gate against the
  // new origin.
  //
  //   "workers_dev": false,
  //   "routes": [{ "pattern": "agents.example.com", "custom_domain": true }]
  "workers_dev": true,

  // No public link to an uploaded version, which would be an address of its own.
  "preview_urls": false,

  "observability": {
    "enabled": true
  },

  // --- required by core -----------------------------------------------------

  // Models are reached through this binding and AI Gateway, whatever runs
  // them: a `think` session's turns, and a CLI's calls through its egress.
  // There is no model credential in this project: Cloudflare authenticates
  // this binding for the Worker, and AI Gateway holds or bills the provider's
  // key. `remote: true` reflects reality, since the binding has no local
  // execution mode; the test pool turns it off (vitest.config.ts).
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
  // $when cli

  // The container each session runs in: one per caller per A2A context,
  // belonging to that session's Durable Object. Every entry builds from the one
  // `Dockerfile`, and its `build_vars` say which CLI it installs, at the
  // version its plugin verified, and which agent's daemon it runs.
  // `npm run check` fails when a pin and its plugin disagree.
  //
  // Each application takes wrangler's default name, the Worker's and the
  // class's. `observability` is per entry and carries the daemon's own output.
  "containers": [
    // $block CONTAINER
  ],

  // Where each session's disk is kept between runs: its checkout and its
  // uncommitted work survive the container stopping. Wrangler creates the
  // bucket at the first deploy if it does not exist.
  "r2_buckets": [
    // $block BUCKET
  ],
  // $end

  // The agent's task host, which holds a caller's A2A tasks, and its step
  // agent, which holds the caller's Definition, memory and sessions. Both are
  // keyed by the verified caller, which is what makes a task unreachable from
  // any other caller by construction. A host's and a step agent's binding is
  // named as its class: `$DIR/host.ts` names both.
  //
  // $when think
  // The session class (`$SESSION_CLASS`) is deliberately absent. It is a facet
  // created beneath its step agent, so it needs no binding and no
  // `new_sqlite_classes` entry, only its export from src/index.ts. It does need
  // a test-only binding; see vitest.config.ts.
  // $end
  // $when cli
  // The session class (`$SESSION_CLASS`) is bound because its container is: a
  // container belongs to a Durable Object class, and its egress reaches it back
  // through this binding.
  // $end
  "durable_objects": {
    "bindings": [
      // $block DO_BINDINGS
    ]
  },

  // `ARTIFACTS` is **not optional**. The agent's documents and the transcript
  // of every run are artifacts, and a step agent that starts without this
  // binding throws `ArtifactsNotBoundError` naming every part of the wiring:
  // the route delegation at the top of `fetch` in src/index.ts included, since
  // without it an artifact link falls through to routes that know nothing
  // about it. Cloudflare Artifacts creates the namespace on first use.
  // $block ARTIFACTS

  // **A tag is applied once, ever.** Anything appended to a tag already
  // deployed is simply never applied: the class is never created, and the
  // failure surfaces far from this file, at the first request to the agent, or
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

  // Core's one-step workflow runs every task: an instance per task, its id the
  // task's. Every agent in this Worker shares this one binding, since which
  // agent a task runs on travels in its params. A workflow's name is unique
  // across the Cloudflare account, and a deploy takes over a name another
  // Worker owns without a word, so it is named for this Worker, and a merge
  // keeps it.
  "workflows": [
    {
      "name": "$WORKFLOW_NAME",
      "binding": "ONE_STEP_WORKFLOW",
      "class_name": "OneStepWorkflow"
    }
  ],

  // What an operator fills in; `.env.example` says what each one is. Declared
  // here because `secrets.required` is what drives type generation and
  // `wrangler dev`'s missing-secret warnings, so a name left here and unset is
  // typed as a definite string that is undefined at runtime.
  "secrets": {
    // $block SECRETS
  }
}
