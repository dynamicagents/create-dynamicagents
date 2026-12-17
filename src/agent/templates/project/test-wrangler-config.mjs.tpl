/**
 * The Wrangler configuration the test pool reads, derived from the real one on
 * every run.
 *
 * **Why a second configuration exists.** The Workers Vitest pool builds every
 * container image the configuration it reads declares, through Docker, before
 * a single test runs. Nothing in this suite starts a container, so that build
 * buys the tests nothing and costs them a Docker daemon they otherwise never
 * need. The switch the pool honours is `dev.enable_containers`, which Wrangler
 * accepts only at the top level, so setting it in `wrangler.jsonc` would also
 * stop `wrangler dev` from running containers. So it lives in a configuration
 * only the pool is pointed at.
 *
 * **Derived, never written by hand**, because a copy maintained by hand would
 * drift, and the drift would read as a suite passing against bindings the
 * deployment no longer has. It sits beside `wrangler.jsonc` because a path in
 * a configuration resolves against its directory, and it is gitignored.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { experimental_readRawConfig } from "wrangler";

/**
 * Write the pool's configuration, and answer its absolute path to pass as
 * `configPath`.
 */
export function writeTestWranglerConfig(root) {
  const { rawConfig } = experimental_readRawConfig({
    config: path.join(root, "wrangler.jsonc")
  });
  const forTests = {
    ...rawConfig,
    // Containers stay declared, so a binding the suite reads has the shape it
    // has in production. Only their image build is refused.
    dev: { ...rawConfig.dev, enable_containers: false }
  };
  const generated = path.join(root, "wrangler.test.json");
  writeFileSync(generated, `${JSON.stringify(forTests, null, 2)}\n`);
  return generated;
}
