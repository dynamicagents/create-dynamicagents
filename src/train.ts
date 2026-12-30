/**
 * The versions a generated project starts on. Pure data, so a spec reads it
 * without a process.
 *
 * At the root beside `cli.ts` rather than inside either half, because both read
 * it: `./cli/` to answer a question and to install, the templates to write the
 * ranges into a project. It belongs to neither.
 *
 * **Everything a generated project runs on is pinned here**, and the reason is
 * not caution. The code this CLI writes *uses* core's classes (`StepAgent`,
 * `TaskHost`, `defineAgent`), the harnesses' (`ThinkSessionAgent`,
 * `ClaudeCodeSession`, `CodexSession`, the daemon drivers), plugins'
 * capabilities and the gates packages, and the config files it writes are read by wrangler, eslint,
 * tsc and vitest, so none of them can honestly ask for "latest": a minor of
 * any moves what the templates were written against. When the train moves, this file moves, and this package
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
  core: ">=0.29.2 <0.30.0",
  harnesses: ">=0.2.2 <0.3.0",
  plugins: ">=0.27.2 <0.28.0"
} as const;

/**
 * What a gate is written against besides {@link TRAIN}, whose core and harnesses
 * its own agents run on: the gate itself, the platforms it speaks to, and those
 * agents. Its other dependencies are what gates-builtins declares as peers.
 */
export const GATES = {
  core: ">=0.1.5 <0.2.0",
  adapters: ">=0.2.1 <0.3.0",
  builtins: ">=0.1.0 <0.2.0"
} as const;

/**
 * What the train needs beside it, and the protocol packages the generated code
 * imports directly. **Never bundled**: two copies of `agents` in one Worker
 * break the `Session` / `SessionMessage` types and every `instanceof`.
 *
 * Each peer range is the train's own declaration for that package, copied: a
 * range of our own that core or the harnesses do not allow is an `ERESOLVE` in
 * the generated project, and one narrower than theirs denies a user a version
 * that works.
 */
export const RUNTIME = {
  "@cloudflare/think": ">=0.23.0 <0.24.0",
  agents: ">=0.33.0 <0.34.0",
  ai: "^7.0.88",
  /**
   * Think's own non-optional peer, and an optional one of the harnesses' and
   * plugins'. A `think` project gets it through Think whichever way, so what
   * naming it buys is a manifest that says what a `think` agent runs on.
   */
  "@cloudflare/computer": "^0.8.0",
  /**
   * Nobody's dependency and everybody's import. Think reaches
   * `agents/skills/runner`, which imports this, so it is in the module graph of
   * every `think` agent; `agents` and `@cloudflare/computer` both declare it
   * as an *optional* peer, so nothing installs it unless a manifest asks. It
   * arrived free until Computer moved it out of its `dependencies`, and the day
   * that happened every build that had not named it failed on an unresolved
   * import. The harnesses declare it for the same reason.
   */
  "just-bash": "^3.0.1",
  /**
   * What the `think` harness's `catalogModel` builds an `openai/*` model with,
   * and an import of a `think` agent's `src/model.ts`. The harnesses declare it
   * as an *optional* peer, so a manifest that leaves it out is a project
   * relying on Think's own dependency to bring it.
   */
  "@ai-sdk/openai": "^4.0.91",
  /** The A2A protocol's own package: its constants and types. */
  "@a2a-js/sdk": "^1.3.0",
  /**
   * The container a Claude Code or Codex session runs in. **Exact**, because
   * the generated `Dockerfile` takes the sandbox shim from the image of this
   * same version, and its `verify-container-env.mjs` fails when the two differ.
   */
  "@cloudflare/sandbox": "1.0.3",
  /**
   * What core's tool server is built on, for a CLI session's MCP tools. Core
   * declares it as an optional peer, and `agents` as an exact one, so this is
   * the only version both admit.
   */
  "@modelcontextprotocol/server": "2.4.0",
  /**
   * What gates-builtins writes its agents' tools with, and a peer it leaves to
   * the gate. An agent's own code uses none.
   */
  zod: "^4.4.3"
} as const;

/**
 * What a project with a container builds with besides {@link TOOLCHAIN}: the
 * bundler its `scripts/build-daemon.mjs` packs each session's daemon with.
 */
export const BUILD = {
  esbuild: "^0.28.2"
} as const;

/**
 * The CLI each container installs, at the version agents-harnesses verified it
 * at. A generated project's `scripts/verify-container-env.mjs` holds its pin to
 * the harness's `VERIFIED_*` constant, so a harnesses release that moves one
 * fails the scaffold's CI until this follows.
 */
export const CLI_VERSIONS = {
  "claude-code": "2.1.358",
  codex: "0.180.0"
} as const;

/**
 * The GitHub CLI a container with the `github` capability installs, checked
 * against the sha256 of its linux amd64 release tarball.
 */
export const GH = {
  version: "2.108.0",
  sha256: "09e70fd99387e52be0194131aafbac111d3404970ccc0a936f77654bba5f691e"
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
  "@cloudflare/vitest-plugin": "^1.13.2",
  /** `npm run keygen`, and nothing else of it: the checkers are the train's own. */
  "@dynamicagents/devkit": "^0.1.2",
  "@types/node": "^26.6.12",
  eslint: "^10.17.0",
  prettier: "^3.10.3",
  typescript: "^6.0.3",
  "typescript-eslint": "^8.77.0",
  /**
   * **4 until the Workers pool takes 5**, whatever this package tests itself
   * with. A generated project tests through `@cloudflare/vitest-plugin`, and
   * on vitest 5 that pool crashes workerd mid-run and the test file it was
   * running goes unreported — `cloudflare/workers-sdk#16331`, and core's own
   * `AGENTS.md` is the home of that ceiling and of what to re-check before
   * lifting it. The whole train sits below it or none of it does, so this
   * moves with agents-core, agents-harnesses and agents-plugins and not before
   * them. The caret is
   * what holds a new project clear in the meantime: an install takes the
   * newest the range allows, and on `^4` that can never be 5.
   */
  vitest: "^4.1.12",
  wrangler: "^4.177.0"
} as const;

/**
 * The workerd that {@link TOOLCHAIN}'s `wrangler` floor depends on, exactly as
 * npm resolves it: `npm view wrangler@4.177.0 dependencies.workerd`.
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
 * 4.177.0 and the miniflare 5.20261217.1 that `^1.13.2` pins are both on this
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
export const WORKERD = "1.20261217.1";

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
 * The model families each CLI harness takes by name, and `think` takes Codex's
 * as `openai/<family>`. What maps one to its newest model is the installed
 * harness for OpenAI's and the pinned {@link CLI_VERSIONS} for Claude's, so a
 * project that names a family moves with an update of it.
 *
 * Restated from agents-harnesses, which this package cannot import. A family
 * missing here is one a blueprint cannot name yet, though its full id still
 * passes.
 */
export const MODEL_FAMILIES = {
  "claude-code": ["opus", "sonnet", "haiku", "fable"],
  codex: ["astra", "sol", "terra", "luna"]
} as const;

/** One model a blueprint's starter recommends. */
export interface RecommendedModel {
  /** The family or the full id, as the harness takes it. */
  id: string;
  /** The reasoning effort its turns run at, where the model takes one. */
  effort?: string;
  /** What it is good for, in a few words, for the starter's comment. */
  note: string;
}

/**
 * The models a blueprint's starter lists, and the first is the one it writes.
 * A family wherever the harness takes one, so a new project follows it from the
 * start. Nothing is listed before AI Gateway serves it: a model the API does
 * not serve yet is refused by Unified Billing with error 2049, which is why
 * Codex's list is not the CLI's own default.
 *
 * Every model must call tools reliably over a long context, because a turn
 * ends when the model stops calling them. A model a provider retires answers
 * every turn with an error, so a line here goes when the catalogue marks one
 * deprecated.
 *
 * `think` takes a catalogue slug, `<provider>/<model>` or a Workers AI
 * `@cf/<org>/<model>`, and a family only of OpenAI's; a CLI takes a family or
 * its provider's own id.
 */
export const MODELS = {
  think: [
    {
      id: "openai/luna",
      effort: "max",
      note: "reliable tool calls over a long context"
    },
    { id: "anthropic/claude-opus-5.5", note: "Anthropic's strongest" },
    { id: "anthropic/claude-sonnet-5.5", note: "faster and cheaper" }
  ],
  "claude-code": [
    {
      id: "opus",
      effort: "xhigh",
      note: "Anthropic's strongest"
    },
    { id: "sonnet", effort: "high", note: "faster and cheaper" }
  ],
  codex: [
    {
      id: "luna",
      effort: "xhigh",
      note: "served by AI Gateway's Unified Billing"
    }
  ]
} as const satisfies Record<string, readonly RecommendedModel[]>;

/**
 * What makes a gate's avatars when its blueprint names no `avatarModel`:
 * `@dynamicagents/gates-builtins`' own default, which what this writes only names.
 */
export const AVATAR_MODEL = "openai/gpt-image-2.6-flare";

/** Where every catalogue slug comes from: Workers AI's and AI Gateway's, in one list. */
export const MODELS_URL = "https://developers.cloudflare.com/ai/models/";

/** Every model id each CLI harness takes, from its provider. */
export const PROVIDER_MODELS_URL = {
  "claude-code": "https://docs.claude.com/en/docs/about-claude/models/overview",
  codex: "https://platform.openai.com/docs/models"
} as const;
