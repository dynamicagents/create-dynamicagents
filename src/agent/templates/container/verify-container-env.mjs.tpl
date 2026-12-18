/**
 * The pairs a container image is released apart from, held together. Each
 * builds and deploys cleanly when it drifts and fails only in a running
 * container, which exists only in production, so neither a build nor a test
 * can catch it: hence a script, and its place in `npm run check`.
 *
 * Each container's CLI and daemon are read from its `build_vars` in
 * `wrangler.jsonc`, so an agent merged into this Worker is checked with no
 * edit here.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { experimental_readRawConfig } from "wrangler";

const root = path.resolve(import.meta.dirname, "..");
const failures = [];
const fail = (message) => failures.push(message);

const { rawConfig } = experimental_readRawConfig({
  config: path.join(root, "wrangler.jsonc")
});

/**
 * The CLIs a container can install, each at the version its harness verified:
 * a harness's egress and stream parser are written against one version's
 * traffic, and a harness moves its verified version only once its probe passes.
 */
const CLIS = {
  CLAUDE_CODE_VERSION: {
    harness: "claude-code",
    verified: "VERIFIED_CLAUDE_CODE_VERSION"
  },
  CODEX_VERSION: { harness: "codex", verified: "VERIFIED_CODEX_VERSION" }
};

async function verifiedVersion(cli) {
  const file = path.join(
    root,
    "node_modules/@dynamicagents/agents-harnesses/dist",
    cli.harness,
    "verified.js"
  );
  if (!existsSync(file)) return undefined;
  // A file URL, not the path: `import()` reads a drive letter as a scheme and
  // a `#` in a folder's name as a fragment.
  return (await import(pathToFileURL(file).href))[cli.verified];
}

for (const container of rawConfig.containers ?? []) {
  const vars = container.images?.app?.build_vars ?? {};
  const name = container.class_name;
  if (
    !existsSync(path.join(root, "src/agents", vars.DAEMON ?? "", "daemon.ts"))
  ) {
    fail(
      `wrangler.jsonc: ${name}'s DAEMON is ${vars.DAEMON ?? "unset"}, and src/agents/${vars.DAEMON ?? "<DAEMON>"}/daemon.ts does not exist.`
    );
  }
  const pinned = Object.keys(CLIS).filter((key) => vars[key] !== undefined);
  if (pinned.length !== 1) {
    fail(
      `wrangler.jsonc: ${name} names ${pinned.length === 0 ? "no CLI" : pinned.join(" and ")}; one of ${Object.keys(CLIS).join(" or ")} is what an image installs.`
    );
  }
  for (const key of pinned) {
    const verified = await verifiedVersion(CLIS[key]);
    if (verified === undefined) {
      fail(
        `@dynamicagents/agents-harnesses exports no ${CLIS[key].verified}: install the version this project was written for.`
      );
    } else if (vars[key] !== verified) {
      fail(
        `wrangler.jsonc: ${name}'s ${key} is ${vars[key]}, and the ${CLIS[key].harness} harness verified ${verified}. Set it to ${verified}.`
      );
    } else {
      console.log(
        `✓ ${name}: ${CLIS[key].harness} ${verified} is the version its harness verified`
      );
    }
  }
  if ((vars.GH_VERSION === undefined) !== (vars.GH_SHA256 === undefined)) {
    fail(
      `wrangler.jsonc: ${name} names one of GH_VERSION and GH_SHA256 without the other.`
    );
  } else if (
    vars.GH_SHA256 !== undefined &&
    !/^[0-9a-f]{64}$/.test(vars.GH_SHA256)
  ) {
    fail(`wrangler.jsonc: ${name}'s GH_SHA256 is not a sha256.`);
  }
}

/**
 * `sandbox-shim` is `@cloudflare/sandbox`'s, which the Worker's `Files` and
 * `DirectoryBackup` drive, so its donor image is the installed version. And
 * the daemon refuses to start unless the image starts it as the agent holding
 * its one capability, which a container would report only as a session that
 * never starts.
 */
const dockerfile = readFileSync(path.join(root, "Dockerfile"), "utf8");
const shimTag = /cloudflare\/sandbox:(\S+)/.exec(dockerfile)?.[1];
const shimVersion = JSON.parse(
  readFileSync(
    path.join(root, "node_modules/@cloudflare/sandbox/package.json"),
    "utf8"
  )
).version;
if (shimTag !== shimVersion) {
  fail(
    `Dockerfile: cloudflare/sandbox is ${shimTag ?? "not pinned"}, and @cloudflare/sandbox is ${shimVersion}. Set the tag to ${shimVersion}.`
  );
}
const entrypoint = /^ENTRYPOINT (\[[\s\S]*?\])/m
  .exec(dockerfile)?.[1]
  ?.replace(/\\\n/g, "");
const argv = entrypoint ? JSON.parse(entrypoint) : [];
const required = [
  "setpriv",
  "--reuid=10001",
  "--regid=10001",
  "--init-groups",
  "--inh-caps=-all,+net_bind_service",
  "--ambient-caps=+net_bind_service",
  "--bounding-set=-all,+net_bind_service",
  "node",
  "--disable-sigusr1"
];
if (required.some((flag, i) => argv[i] !== flag)) {
  fail(
    `Dockerfile: the ENTRYPOINT must start ${JSON.stringify(required)}, or the daemon refuses to start.`
  );
}

/**
 * The image's Node is the one a session's commands run on, and `.nvmrc` the
 * one CI installs: drift between them is work that "passed in the sandbox,
 * failed in CI". The tag and the guard are both read, since a tag moved
 * without the guard leaves a floor that no longer means anything.
 */
const nvmrc = readFileSync(path.join(root, ".nvmrc"), "utf8").trim();
const imageTag = /^FROM\s+\S*\bnode:(\S+)/m.exec(dockerfile)?.[1];
const guard = /if \(m < (\d+)\)/.exec(dockerfile)?.[1];
if (imageTag?.split(/[.-]/)[0] !== nvmrc || guard !== nvmrc) {
  fail(
    `Dockerfile: the image is Node ${imageTag ?? "not pinned"} and its guard refuses below ${guard ?? "nothing"}, and .nvmrc holds ${nvmrc}. Set both to ${nvmrc}.`
  );
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`✗ ${failure}`);
  process.exit(1);
}
console.log("✓ Dockerfile: the shim, the entrypoint and Node match");
