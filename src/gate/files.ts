/**
 * Every file a generated gate consists of, as data: what `src/agent/files.ts` is
 * for an agent, and pure for the same reason.
 *
 * From here: `./spec.ts`, `./names.ts` and `./address.ts` are the vocabulary;
 * `./blueprint/` is what a gate is, as the file somebody writes; and `./templates/`
 * writes it. `templates/slack/` is the part that is the adapter's, and the rest of
 * a gate would be the same on another one.
 */
import type { GeneratedFile } from "@/shared/project";
import {
  eslintConfigJs,
  gitattributes,
  gitignore,
  nvmrc,
  prettierignore,
  prettierrc,
  testTsconfigJson,
  tsconfigJson
} from "@/shared/templates/project/dotfiles";
import type { GateSpec } from "./spec";
import { envExample, vitestConfigTs } from "./templates/project/files";
import { agentsMd, readmeMd } from "./templates/project/guides";
import { packageJson } from "./templates/project/package-json";
import { wranglerJsonc } from "./templates/project/wrangler";
import { configTs } from "./templates/slack/config";
import { indexTs, slackAppManifest } from "./templates/slack/files";
import { gateSpec, setupTs } from "./templates/test/files";

/** A gate holds no agent of its user's: its own two come from a package. */
const HOLDS = { agents: false };

/** The whole project, in the order a reader would meet it. */
export const projectFiles = (spec: GateSpec): GeneratedFile[] =>
  Object.entries({
    "package.json": packageJson(spec),
    "wrangler.jsonc": wranglerJsonc(spec),
    "slack-app-manifest.json": slackAppManifest(spec),
    "tsconfig.json": tsconfigJson,
    "vitest.config.ts": vitestConfigTs,
    "eslint.config.js": eslintConfigJs(HOLDS),
    ".prettierrc": prettierrc,
    ".prettierignore": prettierignore(HOLDS),
    ".gitignore": gitignore(HOLDS),
    ".gitattributes": gitattributes(HOLDS),
    ".nvmrc": nvmrc,
    ".env.example": envExample,
    "README.md": readmeMd(spec),
    "AGENTS.md": agentsMd(spec),

    "src/index.ts": indexTs,
    "src/config.ts": configTs(spec),

    "test/tsconfig.json": testTsconfigJson,
    "test/setup.ts": setupTs,
    "test/gate.spec.ts": gateSpec
  }).map(([path, contents]) => ({ path, contents }));
