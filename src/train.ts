/**
 * The versions a generated project starts on. Pure data, so a spec reads it
 * without a process.
 *
 * At the root beside `cli.ts` rather than inside either half, because both read
 * it: `./cli/` to answer a question and to install, `./agent/templates/` to
 * write the ranges into a project. It belongs to neither.
 *
 * **Everything a generated project runs on is pinned here**, and the reason is
 * not caution. The code this CLI writes *uses* core's classes — `StepAgent`,
 * `TaskHost`, `TaskWorkflow`, `SubAgent`, `defineAgent` — and the config files
 * it writes are read by wrangler, eslint, tsc and vitest, so neither set can
 * honestly ask for "latest": a minor of either moves what the templates were
 * written against. When the train moves, this file moves, and this package
 * follows with a patch of its own.
 *
 * Nothing here is validated by this CLI. `npm install` in the generated project
 * is the check — it owns semver, and a conflict between these pins and the
 * train's own declarations is an `ERESOLVE` before any code runs, which
 * `.github/workflows/scaffold.yml` sees on every pull request.
 *
 * `COMPATIBILITY_DATE` is part of the same set, paired with `wrangler` and with
 * `@cloudflare/vitest-plugin`: a date newer than the runtime either of them
 * installs is a hard error, not a warning.
 */

/** The train itself: what the generated code is written against. */
export const TRAIN = {
  core: ">=0.24.0 <0.25.0",
  plugins: ">=0.24.1 <0.25.0"
} as const;

/**
 * What core needs beside it, and the protocol packages the generated code
 * imports directly. **Never bundled**: two copies of `agents` in one Worker
 * break the `Session` / `SessionMessage` types and every `instanceof`.
 *
 * Each peer range is core's own declaration for that package, copied: a range
 * of our own that core does not allow is an `ERESOLVE` in the generated
 * project, and one narrower than core's denies a user a version that works.
 */
export const RUNTIME = {
  "@cloudflare/think": ">=0.23.0 <0.24.0",
  agents: ">=0.33.0 <0.34.0",
  ai: "^7.0.88",
  /**
   * Think's own non-optional peer, and core's. A generated project gets it
   * whichever way, since npm installs a missing peer, so what naming it buys is
   * a manifest that says what the project runs on.
   */
  "@cloudflare/computer": "^0.8.0",
  /**
   * Nobody's dependency and everybody's import. Think reaches
   * `agents/skills/runner`, which imports this, so it is in the module graph of
   * every generated project; `agents` and `@cloudflare/computer` both declare it
   * as an *optional* peer, so nothing installs it unless a manifest asks. It
   * arrived free until Computer moved it out of its `dependencies`, and the day
   * that happened every build that had not named it failed on an unresolved
   * import. Core declares it for the same reason.
   */
  "just-bash": "^3.0.1",
  "workers-ai-provider": "^4.0.0",
  /**
   * What core's `catalogModel` builds an `openai/*` model with, and an import
   * of `src/model.ts` whatever the agent runs on. Core declares it as an
   * *optional* peer, so a manifest that leaves it out is a project relying on
   * Think's own dependency to bring it.
   */
  "@ai-sdk/openai": "^4.0.91",
  /** The A2A protocol's own package: its constants and types. */
  "@a2a-js/sdk": "^1.2.0",
  /** A sub-agent's spec declares its input schema in zod. */
  zod: "^4.6.5"
} as const;

/**
 * What a generated project builds, lints, formats and tests with.
 *
 * `@types/node` is the major {@link NODE_ENGINE} names, never a newer one, and
 * `src/train.spec.ts` holds the two together. Why they move in one commit or
 * neither moves is the workspace's `AGENTS.md`, under "The Node the train runs
 * on", which is the train-wide home for the Node this scaffolds onto.
 */
export const TOOLCHAIN = {
  /**
   * Paired with {@link WORKERD} as much as `wrangler` is: this pins the
   * miniflare a generated project's tests boot, and that runtime reads the
   * compatibility date too.
   */
  "@cloudflare/vitest-plugin": "^1.11.1",
  "@types/node": "^26.6.11",
  eslint: "^10.14.0",
  prettier: "^3.9.6",
  typescript: "^6.0.3",
  "typescript-eslint": "^8.72.1",
  /**
   * **4 until the Workers pool takes 5**, whatever this package tests itself
   * with. A generated project tests through `@cloudflare/vitest-plugin`, and
   * on vitest 5 that pool crashes workerd mid-run and the test file it was
   * running goes unreported — `cloudflare/workers-sdk#16331`, and core's own
   * `AGENTS.md` is the home of that ceiling and of what to re-check before
   * lifting it. The whole train sits below it or none of it does, so this
   * moves with agents-core and agents-plugins and not before them. The caret is
   * what holds a new project clear in the meantime: an install takes the
   * newest the range allows, and on `^4` that can never be 5.
   */
  vitest: "^4.1.12",
  wrangler: "^4.172.0"
} as const;

/**
 * The workerd that {@link TOOLCHAIN}'s `wrangler` floor depends on, exactly as
 * npm resolves it: `npm view wrangler@4.172.0 dependencies.workerd`.
 *
 * Here instead of the compatibility date, because **the date is this version**.
 * A workerd version *is* a release date, and a compatibility date is only ever
 * honoured by the workerd that reads it — so the runtime is the fact and the
 * date is derived from it, which makes the pairing mechanical rather than a
 * thing to remember. Moving `wrangler` above means moving this line, and the
 * date follows on its own.
 *
 * **`@cloudflare/vitest-plugin`'s floor moves with it**, because that plugin
 * pins miniflare exactly and miniflare carries a workerd of its own — the one
 * a generated project's `npm test` boots, reading this same date. A plugin
 * floor older than this version is a project whose tests refuse a date its
 * deploy accepts, so both floors name one runtime: at their floors, wrangler
 * 4.172.0 and the miniflare 5.20261207.1 that `^1.11.1` pins are both on this
 * workerd.
 * Nothing checks that pairing. An install takes the newest each range allows,
 * so a plugin floor left behind would show up in a floor install and nowhere
 * else — which is why both floors move in one edit.
 *
 * **Pinned, deliberately not derived at run time.** create-cloudflare does the
 * same and for a reason worth copying: workerd refuses a compatibility date
 * more than a few days past the runtime it is running on, so a date that
 * chased the newest release would break every project installed against an
 * older wrangler. What C3 pairs that pin with is a staleness check, which is
 * the half this repository was missing — `.github/workflows/scaffold.yml` now
 * reads the workerd a real install produced and fails when this has fallen too
 * far behind it.
 */
export const WORKERD = "1.20261207.1";

/**
 * The release date inside a workerd version: `1.20260911.1` → `2026-09-11`.
 *
 * Exported for the spec, which is the only thing that calls it with anything
 * but {@link WORKERD}. Throws rather than returning a wrong date, because a
 * silently malformed compatibility date is a generated project that does not
 * start.
 */
export function compatibilityDateOf(workerd: string): string {
  const stamp = /^\d+\.(\d{4})(\d{2})(\d{2})\.\d+$/.exec(workerd);
  if (stamp === null) {
    throw new Error(
      `train: "${workerd}" is not a workerd version (1.YYYYMMDD.N)`
    );
  }
  const [, year, month, day] = stamp;
  return `${year}-${month}-${day}`;
}

/**
 * The Workers compatibility date a generated project declares, which is
 * {@link WORKERD}'s release date and nothing else.
 */
export const COMPATIBILITY_DATE = compatibilityDateOf(WORKERD);

/** The Node a generated project requires, as `engines` spells it. */
export const NODE_ENGINE = ">=26";

/** The `.nvmrc` a generated project ships, matching {@link NODE_ENGINE}. */
export const NODE_VERSION = "26";

/**
 * The model a generated agent runs unless one is named.
 *
 * It must call tools reliably over a long context, because a turn ends when the
 * model stops calling them. Choosing another is one question in the CLI; the
 * catalogue is at {@link MODELS_URL}, and takes a Workers AI `@cf/<org>/<model>`
 * id or a `<provider>/<model>` one AI Gateway reaches.
 *
 * A model from another provider is billed through AI Gateway, from a key stored
 * on the gateway for that provider or else the account's credits, and the
 * generated `README.md` says so. A model a provider retires answers every turn
 * with an error, so this moves when the catalogue marks it deprecated.
 */
export const DEFAULT_MODEL_ID = "openai/gpt-6-luna";

/**
 * The reasoning effort {@link DEFAULT_MODEL_ID} runs its turns at. A property of
 * that model rather than a preference: another model may not take this value,
 * so a project on any other model is written without one. At a lower effort it
 * has answered from the conversation instead of calling the tool that would have
 * checked. Compaction is not a turn, and core summarizes with reasoning off.
 */
export const DEFAULT_REASONING_EFFORT = "max";

/** Where every model id comes from: Workers AI's and AI Gateway's, in one list. */
export const MODELS_URL = "https://developers.cloudflare.com/ai/models/";
