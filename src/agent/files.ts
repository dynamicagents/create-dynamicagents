/**
 * Every file a generated project consists of, as data.
 *
 * Pure: a spec builds an `AgentSpec` and reads exactly what would be written,
 * with no filesystem and no process. `../cli/write.ts` is the only thing that
 * turns this into bytes on disk.
 *
 * The generator's parts, from here: `./spec.ts` and `./names.ts` are the
 * vocabulary every layer reads; `./blueprint/` is what an agent is, as the file
 * somebody writes before running the CLI; and `./templates/` is what a
 * template reads, with `templates/agent|think|cli|container|project|test/` the
 * one pure function per generated file. Every spec in this directory is a spec
 * on what `projectFiles` returns, which is why they sit beside it.
 */
import { names } from "./names";
import { SKILLS_DIR, SKILLS_LOCK, skillsTs } from "./skills";
import { isCli, type AgentSpec, type CliHarness } from "./spec";
import { cliAgentTs } from "./templates/cli/agent";
import { cliConfigTs } from "./templates/cli/config";
import { cliDaemonTs } from "./templates/cli/daemon";
import { cliDriverTs } from "./templates/cli/driver";
import { cliEgressTs } from "./templates/cli/egress";
import { cliSessionTs } from "./templates/cli/session";
import {
  buildDaemonMjs,
  dockerfile,
  dockerignore,
  verifyContainerEnvMjs
} from "./templates/container/files";
import { defaultsTs } from "./templates/agent/defaults";
import { definitionTs } from "./templates/agent/definition";
import { hostTs } from "./templates/agent/host";
import { manifestTs } from "./templates/agent/manifest";
import { agentsMd } from "./templates/project/agents-md";
import {
  eslintConfigJs,
  gitattributes,
  gitignore,
  nvmrc,
  prettierignore,
  prettierrc,
  testTsconfigJson,
  tsconfigJson
} from "./templates/project/dotfiles";
import { envExample } from "./templates/project/env-example";
import { hostManifestTs } from "./templates/project/host-manifest";
import { packageJson } from "./templates/project/package-json";
import { readmeMd } from "./templates/project/readme";
import {
  copyTs,
  modelTs,
  skillsMjs,
  testWranglerConfigMjs
} from "./templates/project/shared";
import { vitestConfigTs } from "./templates/project/vitest-config";
import { indexTs } from "./templates/project/worker-index";
import { wranglerJsonc } from "./templates/project/wrangler";
import { edgeSpec } from "./templates/test/edge-spec";
import { testWorkerTs } from "./templates/test/test-worker";
import { turnSpec } from "./templates/test/turn-spec";
import {
  cardSpec,
  daemonSpec,
  pluginsSpec,
  wiringSpec
} from "./templates/test/unit-specs";
import { thinkAgentTs } from "./templates/think/agent";
import { thinkConfigTs } from "./templates/think/config";
import { pluginsTs } from "./templates/think/plugins";
import { thinkSessionTs } from "./templates/think/session";

/** One file to write, its path relative to the project root. */
export interface GeneratedFile {
  path: string;
  contents: string;
}

/**
 * A file the project carries as it was given rather than as a template wrote
 * it: a skill's, or the lock the `skills` library wrote for them. Bytes, since
 * a skill may hold anything, and its execute bit, since a script may need it.
 */
export interface CopiedFile {
  path: string;
  bytes: Uint8Array;
  executable: boolean;
}

/** Anything a run writes. */
export type ProjectFile = GeneratedFile | CopiedFile;

/**
 * The whole project, in the order a reader would meet it.
 *
 * The agent's own directory is nested under `src/agents/<tenant>/` even though
 * there is one agent: a flatter layout would read better today and would turn a
 * later merge into another Worker into a rename of every file.
 * `./templates/merge-notes.ts` carries the rest of that reasoning.
 */
export function projectFiles(spec: AgentSpec): GeneratedFile[] {
  const n = names(spec.tenant);
  const file = (path: string, contents: string): GeneratedFile => ({
    path,
    contents
  });
  const cli = isCli(spec.harness);
  const cliSpec = spec as AgentSpec & { harness: CliHarness };

  return [
    file("package.json", packageJson(spec)),
    file("wrangler.jsonc", wranglerJsonc(spec, n)),
    file("tsconfig.json", tsconfigJson),
    file("vitest.config.ts", vitestConfigTs(spec, n)),
    file("eslint.config.js", eslintConfigJs),
    file(".prettierrc", prettierrc),
    file(".prettierignore", prettierignore),
    file(".gitignore", gitignore),
    file(".gitattributes", gitattributes),
    file(".nvmrc", nvmrc),
    file(".env.example", envExample(spec)),
    file("README.md", readmeMd(spec, n)),
    file("AGENTS.md", agentsMd(spec, n)),
    ...(cli
      ? [
          file("Dockerfile", dockerfile),
          file(".dockerignore", dockerignore),
          file("scripts/build-daemon.mjs", buildDaemonMjs),
          file("scripts/verify-container-env.mjs", verifyContainerEnvMjs)
        ]
      : []),
    file("scripts/test-wrangler-config.mjs", testWranglerConfigMjs),
    file("scripts/skills.mjs", skillsMjs),

    file("src/index.ts", indexTs(spec, n)),
    file("src/host-manifest.ts", hostManifestTs(spec)),
    file("src/copy.ts", copyTs),
    ...(cli ? [] : [file("src/model.ts", modelTs)]),

    file(`${n.dir}/definition.ts`, definitionTs(spec, n)),
    file(`${n.dir}/manifest.ts`, manifestTs(spec)),
    file(`${n.dir}/defaults.ts`, defaultsTs(spec)),
    file(`${n.dir}/skills.ts`, skillsTs(spec.defaults.skills)),
    file(
      `${n.dir}/config.ts`,
      cli ? cliConfigTs(cliSpec) : thinkConfigTs(spec)
    ),
    file(`${n.dir}/host.ts`, hostTs(n)),
    file(
      `${n.dir}/agent.ts`,
      cli ? cliAgentTs(cliSpec.harness, n) : thinkAgentTs(n)
    ),
    file(
      `${n.dir}/session.ts`,
      cli ? cliSessionTs(cliSpec, n) : thinkSessionTs(spec, n)
    ),
    ...(cli
      ? [
          file(`${n.dir}/egress.ts`, cliEgressTs(cliSpec, n)),
          file(`${n.dir}/driver.ts`, cliDriverTs(cliSpec.harness)),
          file(`${n.dir}/daemon.ts`, cliDaemonTs(cliSpec.harness))
        ]
      : [file(`${n.dir}/plugins.ts`, pluginsTs(spec))]),

    file("test/tsconfig.json", testTsconfigJson),
    file("test/worker.ts", testWorkerTs(spec, n)),
    ...(cli ? [] : [file("test/turn.spec.ts", turnSpec(spec))]),
    file("test/wiring.spec.ts", wiringSpec(spec, n)),
    ...(cli ? [file("test/daemon.spec.ts", daemonSpec(spec))] : []),
    file("test/edge.spec.ts", edgeSpec(spec)),
    file("test/card.spec.ts", cardSpec(spec)),
    ...(cli ? [] : [file("test/plugins.spec.ts", pluginsSpec(spec))])
  ];
}

/**
 * The agent's skill folders and their lock, as the `skills` library left them:
 * in the agent's directory, which is the project as the `skills` CLI sees it,
 * so `npx skills update` run there finds them. Not `projectFiles`, whose every
 * file this CLI wrote and its specs hold to its own rules.
 */
export function copiedFiles(spec: AgentSpec): CopiedFile[] {
  const { dir } = names(spec.tenant);
  return [
    ...(spec.skillsLock === undefined
      ? []
      : [
          {
            path: `${dir}/${SKILLS_LOCK}`,
            bytes: new TextEncoder().encode(spec.skillsLock),
            executable: false
          }
        ]),
    ...spec.defaults.skills.flatMap((skill) =>
      skill.files.map((file) => ({
        path: `${dir}/${SKILLS_DIR}/${skill.name}/${file.path}`,
        bytes: file.bytes,
        executable: file.executable
      }))
    )
  ];
}
