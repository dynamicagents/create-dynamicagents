/**
 * The files a project with a container carries beside its agents: the image,
 * what its build context lets in, and the two scripts that build and check it.
 *
 * Identical in every CLI project, Claude Code's and Codex's alike: the image
 * takes its CLI and its daemon as `build_vars` from each `containers[]` entry
 * in `wrangler.jsonc`, and the scripts read them from there. So merging a
 * second CLI agent into a Worker edits none of these, and
 * `src/agent/templates/merge-notes.ts` says to copy them only when they are
 * absent.
 */
import { NODE_VERSION, RUNTIME } from "@/train";
import { render } from "@/shared/templates/render";
import buildDaemonSource from "./build-daemon.mjs.tpl";
import dockerfileSource from "./Dockerfile.tpl";
import dockerignoreSource from "./dockerignore.tpl";
import verifySource from "./verify-container-env.mjs.tpl";

/** `Dockerfile`: the shim and Node majors are this package's pins. */
export const dockerfile = render(dockerfileSource, {
  tokens: {
    SANDBOX_VERSION: RUNTIME["@cloudflare/sandbox"],
    NODE_MAJOR: NODE_VERSION
  }
});

/** `.dockerignore` */
export const dockerignore = dockerignoreSource;

/** `scripts/build-daemon.mjs`, targeting the Node the image runs. */
export const buildDaemonMjs = render(buildDaemonSource, {
  tokens: { NODE_MAJOR: NODE_VERSION }
});

/** `scripts/verify-container-env.mjs` */
export const verifyContainerEnvMjs = verifySource;
