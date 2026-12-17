/**
 * Bundle each container's daemon, `src/agents/<DAEMON>/daemon.ts`, into
 * `container/<DAEMON>.mjs`, which the `Dockerfile` copies in. `DAEMON` is a
 * build var of each `containers[]` entry in `wrangler.jsonc`, read from there,
 * so an agent merged into this Worker is bundled with no edit here.
 *
 * Run by wrangler before every deploy, dev run and type generation (`build` in
 * `wrangler.jsonc`), and built rather than committed: the daemon has to speak
 * the `agents` version the Worker it serves was installed with.
 *
 * `cloudflare:*` is external, never resolved. What the daemon reaches of
 * `@dynamicagents/agents-core` names it in modules the daemon never runs, and a
 * bundler drops those only once the import is left alone; a daemon that does
 * reach one fails at start, which the check below finds first.
 */
import { build } from "esbuild";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { experimental_readRawConfig } from "wrangler";

const root = path.resolve(import.meta.dirname, "..");
const outdir = path.join(root, "container");
mkdirSync(outdir, { recursive: true });

const { rawConfig } = experimental_readRawConfig({
  config: path.join(root, "wrangler.jsonc")
});
const daemons = new Set(
  (rawConfig.containers ?? []).map(
    (container) => container.images?.app?.build_vars?.DAEMON
  )
);

for (const daemon of daemons) {
  if (typeof daemon !== "string" || daemon === "") {
    console.error(
      "✗ a container in wrangler.jsonc names no DAEMON build var: the Dockerfile would copy nothing."
    );
    process.exit(1);
  }
  await bundle(daemon);
}

async function bundle(daemon) {
  const entry = path.join(root, "src", "agents", daemon, "daemon.ts");
  if (!existsSync(entry)) {
    console.error(
      `✗ wrangler.jsonc names the daemon ${daemon}, and src/agents/${daemon}/daemon.ts does not exist.`
    );
    process.exit(1);
  }
  const outfile = path.join(outdir, `${daemon}.mjs`);
  const result = await build({
    entryPoints: [entry],
    outfile,
    // `@/` is the Worker's alias for `src/`, which the daemon shares.
    alias: { "@": path.join(root, "src") },
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node$NODE_MAJOR",
    external: ["cloudflare:*"],
    // Some of what is bundled is CommonJS that calls `require`, which an ES
    // module has no binding for.
    banner: {
      js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);'
    },
    logLevel: "warning",
    metafile: true
  });

  const leaked = Object.values(result.metafile.outputs)
    .flatMap((output) => output.imports)
    .filter((imported) => imported.path.startsWith("cloudflare:"));
  if (leaked.length > 0) {
    console.error(
      `✗ the ${daemon} daemon still imports ${[...new Set(leaked.map((i) => i.path))].join(", ")}: ` +
        "something it runs reaches the Worker. It would fail at start in the container."
    );
    process.exit(1);
  }
  console.error(`✓ ${daemon} daemon: ${path.relative(root, outfile)}`);
}
