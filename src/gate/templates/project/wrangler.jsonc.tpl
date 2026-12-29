/**
 * One Worker, one gate, on one Slack workspace.
 *
 * `src/index.ts` exports every class this file names, and `src/config.ts` holds
 * what a deploy changes that isn't here.
 *
 * https://developers.cloudflare.com/workers/wrangler/configuration/
 */
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "$NAME",
  "main": "src/index.ts",
  // The date is the runtime: a workerd version *is* a release date, and this is
  // the one the pinned wrangler version installs. `nodejs_compat` is on by
  // default from 2026-08-04, so declaring it here would say nothing this date
  // does not already say.
  "compatibility_date": "$COMPATIBILITY_DATE",
  // Every `fetch` goes out as anybody's on the internet would. Without this,
  // Cloudflare answers a call between two Workers of one account on
  // `workers.dev` with a 404 (error 1042), so this gate and an agent there could
  // not reach each other. Nothing local shows it missing.
  "compatibility_flags": ["global_fetch_strictly_public"],

  // **One address, and keep it.** Agents trust the gate by it, and Slack posts to
  // it. It is `PUBLIC_ORIGIN` below, so the two change together, and changing them
  // is a move: README.md has the steps.
  // $when workersDev
  "workers_dev": true,
  // $end
  // $when !workersDev
  "workers_dev": false,
  "routes": [
    {
      "pattern": "$HOST",
      "custom_domain": true
    }
  ],
  // $end

  // No public link to an uploaded version, which would be an address of its own.
  "preview_urls": false,

  "observability": {
    "enabled": true
  },

  // Each of these is read when the Worker starts, which fails on a value that
  // cannot be one.
  "vars": {
    // The gate's address: `https://` and its host, with nothing after it. It is
    // the issuer of every token the gate sends an agent, and where the agent
    // fetches the key that verifies one.
    "PUBLIC_ORIGIN": "$ADDRESS",
    // The one Slack workspace this gate serves, for good: every id it stores
    // belongs to it, so another workspace is another gate.
    "SLACK_TEAM_ID": "$TEAM_ID",
    // Whoever can post in this channel administers the gate and every agent on
    // it. By id, so renaming the channel changes nothing.
    "ADMIN_CHANNEL_ID": "$ADMIN_CHANNEL_ID"
  },

  // What an operator fills in; `.env.example` says what each one is.
  "secrets": {
    "required": [
      "SLACK_BOT_TOKEN",
      "SLACK_SIGNING_SECRET",
      "GATE_JWT_PRIVATE_KEY",
      "A2A_SIGNING_KEY"
    ]
  },

  // The gate's own agents reach their models through this binding and AI Gateway.
  // There is no model credential in this project: Cloudflare authenticates the
  // binding for the Worker, and AI Gateway holds or bills the provider's key.
  // `remote: true` reflects reality, since the binding has no local execution
  // mode; the test pool turns it off (vitest.config.ts).
  "ai": {
    "binding": "AI",
    "remote": true
  },

  // Every document one of its agents writes is a repository here, served from
  // this Worker under `/a/`. Cloudflare Artifacts creates the namespace on first
  // use, and its own keeps this gate's documents apart from other Workers'.
  "artifacts": [
    {
      "binding": "ARTIFACTS",
      "namespace": "$NAME"
    }
  ],

  // `GateRegistry` is everything the gate knows: its agents, their channels, the
  // tasks and the open questions. Then, for each of its own agents, a host, which
  // holds its tasks, and an identity, which runs them. `AvatarStore` holds the
  // avatars Agents Admin makes. The packages reach each one by the name here.
  //
  // `AdminSession` and `OnboardingSession` are deliberately absent: a session
  // lives inside its identity, so it needs only its export from src/index.ts.
  "durable_objects": {
    "bindings": [
      { "class_name": "GateRegistry", "name": "GATE_REGISTRY" },
      { "class_name": "AdminHost", "name": "AdminHost" },
      { "class_name": "AdminIdentity", "name": "AdminIdentity" },
      { "class_name": "OnboardingHost", "name": "OnboardingHost" },
      { "class_name": "OnboardingIdentity", "name": "OnboardingIdentity" },
      { "class_name": "AvatarStore", "name": "AvatarStore" }
    ]
  },

  // **A tag is applied once, ever.** Anything appended to a tag already deployed
  // is simply never applied, and the failure surfaces far from this file, at the
  // first request or at deploy. Always add a new tag.
  "migrations": [
    {
      "tag": "v1",
      "new_sqlite_classes": [
        "GateRegistry",
        "AdminHost",
        "AdminIdentity",
        "OnboardingHost",
        "OnboardingIdentity",
        "AvatarStore"
      ]
    }
  ],

  "triggers": {
    // Hourly: the names of the workspace's people and channels, from Slack.
    "crons": ["0 * * * *"]
  },

  // A workflow's name is unique across the Cloudflare account, and a deploy takes
  // over a name another Worker owns without a word, so each is named for this
  // Worker. Keep the names: a renamed workflow is a new one that starts empty.
  "workflows": [
    {
      "name": "$NAME-message-workflow",
      "binding": "MESSAGE_WORKFLOW",
      "class_name": "MessageWorkflow"
    },
    {
      "name": "$NAME-cancel-workflow",
      "binding": "CANCEL_WORKFLOW",
      "class_name": "CancelWorkflow"
    },
    {
      "name": "$NAME-sync-names-workflow",
      "binding": "SYNC_NAMES_WORKFLOW",
      "class_name": "SyncNamesWorkflow"
    },
    // Both of its own agents run their tasks on this one: which agent a task
    // belongs to travels in its params.
    {
      "name": "$NAME-one-step-workflow",
      "binding": "ONE_STEP_WORKFLOW",
      "class_name": "OneStepWorkflow"
    }
  ]
}
