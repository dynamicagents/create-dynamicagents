/**
 * Taking a generated agent into another Worker, as data.
 *
 * In `templates/` beside `text.ts` rather than in `agent/`: this folder is what
 * a template reads, and `templates/agent|project|test/` is what a template
 * writes. `project/agents-md.ts` is the one caller, which is where this is
 * rendered for the person — or the coding agent — doing the merge.
 *
 * The creator makes one agent per Worker, and that is the isolation it is for:
 * one wrangler config, one bundle, one deployment, nothing shared with anybody
 * else's agent. A dev who later wants several in one Worker should find that
 * easy rather than a refactor, and easy is a property of the **layout** — so
 * what makes it easy is decided when the project is generated, not when the
 * merge happens:
 *
 * - the agent's own directory holds everything specific to it, the numbers
 *   included, so a merge moves one folder;
 * - outside it, the support files are tenant-independent and byte-identical in
 *   every generated project that has them: the toolchain config, `src/copy.ts`,
 *   a `think` agent's `src/model.ts`, the container files, the test tsconfig.
 *   So a merge has nothing to reconcile there but whether to copy one across.
 *   What is left is wiring, and short: the Worker entry, the deployment card,
 *   the wrangler and vitest configs, the dependency list, the secrets, the
 *   suite and the two guides. Each one of them is a step below, and
 *   `merge-notes.spec.ts` derives that set rather than trusting this list;
 * - every class and binding name derives from the tenant id, so two agents
 *   cannot collide and a merge renames nothing.
 *
 * The recipe lives here as data because it is rendered into the generated
 * AGENTS.md — the file the coding agent doing the merge will read — and because
 * a spec can then hold it to naming every wiring point the templates write.
 * That spec generates projects that differ and compares them: a file outside
 * the agent's directory whose contents depend on the tenant id or on an answer
 * is a wiring point by definition, and it fails until a step here names it.
 */

/** One step of the merge, and what it touches. */
export interface MergeStep {
  /** The file or directory the step is about, relative to the project root. */
  path: string;
  /** What to do with it, as one sentence. */
  what: string;
}

export const mergeSteps = (dir: string): readonly MergeStep[] => [
  {
    path: `${dir}/`,
    what: "Copy the whole directory across, its daemon and driver included for a CLI agent, and its hidden `.agents/` folder, which holds its skills: a copy of the folder itself brings it, a copy of the files a glob lists may not. Nothing in it reaches outside itself except `@/copy` and, on `think`, `@/model`."
  },
  {
    path: "src/index.ts",
    what: "Add the `definition` import, the agent to the `agents` array of `createA2AWorker`, and its class exports: host, agent and session, and its egress for a CLI agent. `OneStepWorkflow`, and `DirectoryBackupGateway` once there is a container, are exported once, whatever the number of agents."
  },
  {
    path: "src/host-manifest.ts",
    what: "Name the arriving tenant in the description. It is the only place the deployment's card says what is here."
  },
  {
    path: "src/model.ts",
    what: "The same in every `think` project: copy it across when a `think` agent arrives in a Worker that has none."
  },
  {
    path: "wrangler.jsonc",
    what: "Add its Durable Object bindings, and create its classes in a **new** migration tag, never one already deployed. Do not copy its `workflows` entry: its host names `ONE_STEP_WORKFLOW`, which this Worker already binds, under this Worker's own workflow name. Keep the one `artifacts` entry this Worker has."
  },
  {
    path: "wrangler.jsonc",
    what: "Then copy every capability binding the arriving config declares, `browser` and `worker_loaders` for the browser, with its settings as they stand: a plugin declares the bindings it needs and core checks them when the agent starts. For a CLI agent, copy its `containers` entry as it stands; its `build_vars` name its CLI and its daemon, so a second CLI is only that entry. A Worker that had no container also takes `build`, `limits` and one `SANDBOX_BACKUPS` bucket, keeping its own bucket name: each agent backs up under a prefix of its own."
  },
  {
    path: "Dockerfile",
    what: "The same in every CLI project: copy it across when the Worker has none, and never edit it for a merge, since each container's `build_vars` choose its CLI and its daemon."
  },
  {
    path: ".dockerignore",
    what: "The same in every CLI project: copy it across with the `Dockerfile`."
  },
  {
    path: "scripts/",
    what: "`build-daemon.mjs` and `verify-container-env.mjs` are the same in every CLI project and read each container from `wrangler.jsonc`: copy them across when the Worker has none, and never edit them for a merge."
  },
  {
    path: "package.json",
    what: "Union the dependencies, and end `check` with `node scripts/verify-container-env.mjs` once there is a container. Both projects were generated against the same train, so the ranges agree unless one has been bumped."
  },
  {
    path: ".env.example",
    what: "Union the secrets, and add any the arriving agent requires, `GITHUB_TOKEN` and its author's for the `github` capability, to `secrets.required` in wrangler.jsonc."
  },
  {
    path: "test/",
    what: "Rename the arriving specs as they come across. Every generated project calls them `wiring.spec.ts`, `edge.spec.ts`, `card.spec.ts` and so on, so copying them in overwrites the suite that is already here: `wiring.<tenant>.spec.ts`, or a directory per tenant, either reads fine."
  },
  {
    path: "test/worker.ts",
    what: "Merge rather than copy: the suite runs one test Worker. A `think` agent brings its `Test*` classes, their bindings in `TestEnv`, its `manifest` import under an alias, and a `defineAgent({ tenant, manifest, agent })` in the `agents` array of the test Worker's `createA2AWorker`, without which its turn specs call a tenant the test Worker does not serve. A CLI project's test Worker re-exports `default` from `@/index` and has no such array: replace that line with the `think` project's `TestEnv`, `createA2AWorker` and `default`, and put the CLI agent's own `definition` in the array beside the arriving one."
  },
  {
    path: "test/worker.ts",
    what: "A CLI agent brings its session, re-exported under its class name over `stoppedContainer()`, which a `think` project's test Worker has to copy across, and its egress among the named exports, beside `DirectoryBackupGateway` once: its wiring spec reads both from `ctx.exports`, which lists only what the module exports by name. In a `think` project's test Worker, add its `definition` to the `agents` array too."
  },
  {
    path: "vitest.config.ts",
    what: "Add a `think` agent's test-only Durable Object bindings, and the test defaults of any secret the arriving agent requires."
  },
  {
    path: "README.md",
    what: "It was written for one agent: add the arriving tenant to the registration table and to the list of files worth editing, and stop calling the deployment one agent. A reader who believes the old sentence will register one tenant and wonder where the other went."
  },
  {
    path: "AGENTS.md",
    what: "The same, starting with the heading and the tenant id in its first lines, and keep this recipe in it, because the next merge is read from there."
  }
];

/**
 * What nothing in the code hints at, so the merge recipe has to say it.
 *
 * A Durable Object belongs to the script that declares its class: an agent
 * merged into another Worker is a new namespace there, and the objects it had
 * stay in the old script, reachable only by redeploying it.
 */
export const MERGE_CAVEAT =
  "A merge does not move state. Every task, conversation and memory the agent had belongs to the Worker it was deployed as; in the merged Worker it starts empty. Finish or drain what is running before you cut over, and keep the old script deployed until you have.";
