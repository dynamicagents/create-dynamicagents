import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import path from "node:path";
// The realm-neutral slice, deliberately. This file runs in **Node**, and the
// `/testing` barrel pulls in `cloudflare:test`, which fails at load before a
// single test runs.
import {
  GATE_ORIGIN,
  TEST_AGENT_PRIVATE_JWK
} from "@dynamicagents/agents-core/testing/fixtures";
// Writes the configuration the pool reads, derived from `wrangler.jsonc` on
// every run. That module says why the pool needs one of its own.
import { writeTestWranglerConfig } from "./scripts/test-wrangler-config.mjs";

/**
 * The whole suite runs in the Workers runtime (workerd via miniflare) through
 * one `cloudflareTest()` pool.
 *
 * The pool reads a configuration derived from `wrangler.jsonc`: the
 * compatibility settings, the bindings, the Durable Objects and their SQLite
 * migration, so this config cannot drift from it. Its `main` is
 * `test/worker.ts`, which is this Worker as the suite needs it: the `AI`
 * binding has no local execution mode, so a real model cannot finish a turn
 * here.
 */
const configPath = writeTestWranglerConfig(import.meta.dirname);

// Test defaults for the secrets `wrangler.jsonc` requires. Real env vars, from
// CI or the shell, take precedence through `??=`. The pool sources
// `secrets.required` from `process.env` into the worker `env`.
process.env.A2A_SIGNING_KEY ??= JSON.stringify(TEST_AGENT_PRIVATE_JWK);
process.env.GATE_ORIGINS ??= JSON.stringify([GATE_ORIGIN]);
// $when github
// Never real: nothing in the suite reaches GitHub. They exist so
// `secrets.required` is satisfied, and the git author falls back as it does
// when a deployment leaves them unset.
process.env.GITHUB_TOKEN ??= "test-token";
process.env.GITHUB_NAME ??= "";
process.env.GITHUB_EMAIL ??= "";
// $end

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") }
  },
  plugins: [
    cloudflareTest({
      wrangler: { configPath },
      main: "./test/worker.ts",
      // $when think
      miniflare: {
        // Test-only Durable Object bindings: the scripted classes in
        // `test/worker.ts`, which `wrangler.jsonc` knows nothing about. A
        // session needs **no** binding in production, its storage being a
        // facet created beneath its step agent, but the pool only treats
        // *bound* classes as Durable Object classes, so without one here the
        // agent cannot create it.
        durableObjects: {
          // $block DURABLE_OBJECTS
        }
      },
      // $end
      // Required, not just the default. The AI binding has no local execution
      // mode, and leaving this unset makes the pool open a remote connection
      // per test file, for a binding no spec here calls.
      remoteBindings: false
    })
  ],
  test: {
    include: ["test/**/*.spec.ts"],
    // A task runs in a Workflow and on its agent's alarms, so a lifecycle spec
    // waits on real scheduling rather than on a promise.
    testTimeout: 60_000,
    hookTimeout: 60_000
  }
});
