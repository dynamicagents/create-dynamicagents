import { NODE_ENGINE } from "@/train";
import {
  dependenciesFor,
  devDependenciesFor
} from "@/agent/templates/dependencies";
import { isCli, type AgentSpec } from "@/agent/spec";
import { WRANGLER_TYPES } from "@/shared/templates/project/dotfiles";
import { jsonFile } from "@/shared/templates/text";

/**
 * `package.json`.
 *
 * Written by this CLI rather than left to `npm install` to fill in, so the
 * manifest is ours: formatted like everything else it generates, and covered by
 * the formatting spec. The ranges are `src/train.ts`'s, narrowed by
 * `src/agent/templates/dependencies.ts` to what this agent actually imports.
 *
 * `check` is ordered the way it is because each step depends on the last:
 * `wrangler types --check` fails on a stale `worker-configuration.d.ts`, and
 * `scripts/skills.mjs --check` on a `skills.ts` its skill folders moved past,
 * both of which every `tsc` below them then reads. A project with a container
 * ends it with the pins its image is released apart from
 * (`scripts/verify-container-env.mjs`).
 */
export const packageJson = (spec: AgentSpec): string =>
  jsonFile({
    name: spec.tenant,
    version: "0.1.0",
    private: true,
    description: spec.description,
    type: "module",
    scripts: {
      dev: "wrangler dev",
      deploy: "wrangler deploy",
      types: WRANGLER_TYPES,
      skills: "node scripts/skills.mjs",
      keygen: "devkit-keygen --secret A2A_SIGNING_KEY --write-env",
      format: "prettier --write .",
      lint: "eslint .",
      check: `wrangler types --check && node scripts/skills.mjs --check && prettier --check . && eslint . && tsc && tsc -p test/tsconfig.json${isCli(spec.harness) ? " && node scripts/verify-container-env.mjs" : ""}`,
      test: "vitest run",
      "test:watch": "vitest"
    },
    dependencies: dependenciesFor(spec),
    devDependencies: devDependenciesFor(spec),
    engines: { node: NODE_ENGINE }
  });
