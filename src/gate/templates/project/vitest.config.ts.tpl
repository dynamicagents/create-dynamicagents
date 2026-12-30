import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import path from "node:path";
// The realm-neutral slice, deliberately. This file runs in **Node**, and the
// `/testing` barrel pulls in `cloudflare:test`, which fails at load before a
// single test runs.
import { TEST_AGENT_PRIVATE_JWK } from "@dynamicagents/agents-core/testing/fixtures";

/**
 * The whole suite runs in the Workers runtime (workerd via miniflare), on
 * `wrangler.jsonc` itself: its bindings, its Durable Objects and its variables,
 * so what the specs drive is the gate a deploy starts.
 */

// Test defaults for the secrets `wrangler.jsonc` requires. Real env vars, from
// CI or the shell, take precedence through `??=`. None of these is a secret: the
// keys are published ones, the same in every project.
process.env.SLACK_BOT_TOKEN ??= "xoxb-test-token";
process.env.SLACK_SIGNING_SECRET ??= "test-signing-secret";
process.env.GATE_JWT_PRIVATE_KEY ??= JSON.stringify({
  ...TEST_AGENT_PRIVATE_JWK,
  kid: "gate-test-1"
});
process.env.A2A_SIGNING_KEY ??= JSON.stringify(TEST_AGENT_PRIVATE_JWK);

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") }
  },
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      // Required, not just the default. The AI binding has no local execution
      // mode, and leaving this unset makes the pool open a remote connection per
      // test file, for a binding no spec here calls.
      remoteBindings: false,
      // Nothing binds a session, and the pool takes only bound classes for
      // Durable Objects unless it is told of the others.
      additionalExports: {
        AdminSession: "DurableObject",
        OnboardingSession: "DurableObject"
      }
    })
  ],
  test: {
    include: ["test/**/*.spec.ts"],
    setupFiles: ["./test/setup.ts"],
    // A message runs in a Workflow and on its agent's alarms, so a spec waits on
    // real scheduling rather than on a promise.
    testTimeout: 60_000,
    hookTimeout: 60_000
  }
});
