import type { GateSpec } from "@/gate/spec";
import { dependencies, devDependencies } from "@/gate/templates/dependencies";
import { WRANGLER_TYPES } from "@/shared/templates/project/dotfiles";
import { jsonFile } from "@/shared/templates/text";
import { NODE_ENGINE } from "@/train";

/**
 * `package.json`, written whole for the reason an agent's is.
 *
 * `keygen` prints both of a gate's keys at once: the one its tokens are signed
 * with, and its own agents'. `check` starts with the types, which every `tsc`
 * after it reads.
 */
export const packageJson = ({ name }: GateSpec): string =>
  jsonFile({
    name,
    version: "0.1.0",
    private: true,
    description: "A Dynamic Agents gate on Slack.",
    type: "module",
    scripts: {
      dev: "wrangler dev",
      deploy: "wrangler deploy",
      types: WRANGLER_TYPES,
      keygen:
        "devkit-keygen --secret GATE_JWT_PRIVATE_KEY && devkit-keygen --secret A2A_SIGNING_KEY",
      format: "prettier --write .",
      lint: "eslint .",
      check:
        "wrangler types --check && prettier --check . && eslint . && tsc && tsc -p test/tsconfig.json",
      test: "vitest run",
      "test:watch": "vitest"
    },
    dependencies,
    devDependencies,
    engines: { node: NODE_ENGINE }
  });
