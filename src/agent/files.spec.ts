import { describe, expect, it } from "vitest";
import type { GeneratedFile } from "../shared/project";
import { copiedFiles, projectFiles } from "./files";
import { MAXIMAL_SKILLS, specs, variants } from "./fixtures";
import { names } from "./names";
import { isCli } from "./spec";
import { CLI_VERSIONS, GH } from "../train";

/**
 * What a generated project consists of, and the wiring that has to agree with
 * itself across files.
 *
 * Most of what could go wrong in a template is caught by the generated
 * project's own suite, which CI runs. This holds the things that are *between*
 * files, where nothing in the project itself would notice: a host naming a
 * binding `wrangler.jsonc` does not declare, a card advertising a capability
 * that is not installed, a container whose daemon nothing builds.
 */

const at = (files: GeneratedFile[], path: string): string => {
  const file = files.find((entry) => entry.path === path);
  if (file === undefined) throw new Error(`${path} was not generated`);
  return file.contents;
};

describe.each(variants())("$label", ({ spec }) => {
  const files = projectFiles(spec);
  const n = names(spec.tenant);
  const paths = files.map((file) => file.path);
  const cli = isCli(spec.harness);

  it("writes a complete project, and exactly this one", () => {
    // **Exhaustive, not a sample.** A `toContain` over the paths somebody
    // thought to list is silent about the opposite failure, a file that stops
    // being written. In `./files.ts`'s order, which is the order a reader
    // meets the project in.
    expect(paths).toEqual([
      "package.json",
      "wrangler.jsonc",
      "tsconfig.json",
      "vitest.config.ts",
      "eslint.config.js",
      ".prettierrc",
      ".prettierignore",
      ".gitignore",
      ".gitattributes",
      ".nvmrc",
      ".env.example",
      "README.md",
      "AGENTS.md",
      ...(cli
        ? [
            "Dockerfile",
            ".dockerignore",
            "scripts/build-daemon.mjs",
            "scripts/verify-container-env.mjs"
          ]
        : []),
      "scripts/test-wrangler-config.mjs",
      "scripts/skills.mjs",
      "src/index.ts",
      "src/host-manifest.ts",
      "src/copy.ts",
      ...(cli ? [] : ["src/model.ts"]),
      `${n.dir}/definition.ts`,
      `${n.dir}/manifest.ts`,
      `${n.dir}/defaults.ts`,
      `${n.dir}/skills.ts`,
      `${n.dir}/config.ts`,
      `${n.dir}/host.ts`,
      `${n.dir}/agent.ts`,
      `${n.dir}/session.ts`,
      ...(cli
        ? [`${n.dir}/egress.ts`, `${n.dir}/driver.ts`, `${n.dir}/daemon.ts`]
        : [`${n.dir}/plugins.ts`]),
      "test/tsconfig.json",
      "test/worker.ts",
      ...(cli ? [] : ["test/turn.spec.ts"]),
      "test/wiring.spec.ts",
      ...(cli ? ["test/daemon.spec.ts"] : []),
      "test/edge.spec.ts",
      "test/card.spec.ts",
      ...(cli ? [] : ["test/plugins.spec.ts"])
    ]);
  });

  it("writes one file per path, and nothing empty", () => {
    expect(new Set(paths).size).toBe(paths.length);
    for (const file of files) expect(file.contents, file.path).not.toBe("");
  });

  it("ends every file with exactly one newline", () => {
    for (const file of files) {
      expect(file.contents.endsWith("\n"), file.path).toBe(true);
      expect(file.contents.endsWith("\n\n"), file.path).toBe(false);
    }
  });

  it("never writes two consecutive blank lines", () => {
    // The invariant `../shared/templates/render.ts`'s regions depend on: the blank
    // line separating a region from its neighbour belongs *inside* it, so
    // dropping the region leaves exactly one. Prettier collapses a double
    // blank line, so `./formatting.spec.ts` catches it for every file it has a
    // parser for; this is the one check over the files it skips, `.gitignore`,
    // `.env.example` and the `Dockerfile` among them.
    for (const file of files) {
      expect(file.contents, file.path).not.toContain("\n\n\n");
    }
  });

  it("keeps editor settings and what it builds out of its own format check", () => {
    // The directory may already hold a `.vscode/` or `.idea/`, which the write
    // leaves where it is (`IGNORABLE` in `src/cli/existing.ts`), and the
    // project's `npm run check` runs `prettier --check .`.
    const ignore = at(files, ".prettierignore").split("\n");
    expect(ignore).toContain(".vscode/");
    expect(ignore).toContain(".idea/");
    expect(ignore).toContain("/container/");
    expect(ignore).toContain("/wrangler.test.json");
  });

  it("leaves each agent's skills to whoever wrote them", () => {
    // A skill's files are its author's, in any language and any layout, and
    // `skills.ts` is laid out by `JSON.stringify`: none of it is this
    // project's code to format or lint.
    const prettier = at(files, ".prettierignore").split("\n");
    expect(prettier).toContain("src/agents/*/.agents/");
    expect(prettier).toContain("src/agents/*/skills-lock.json");
    expect(prettier).toContain("src/agents/*/skills.ts");
    expect(at(files, "eslint.config.js")).toContain('"src/agents/*/.agents/"');
  });

  it("ignores only what it builds, at the root, where a tenant's folder cannot be", () => {
    // A tenant may be called `dist` or `container`, and its folder is then
    // `src/agents/dist/`: a pattern that is not anchored would leave it out of
    // git, or out of the format check.
    for (const path of [".gitignore", ".prettierignore"]) {
      const ignore = at(files, path).split("\n");
      expect(ignore, path).toContain("/dist/");
      expect(ignore, path).not.toContain("dist/");
      expect(ignore, path).not.toContain("container/");
    }
    const git = at(files, ".gitignore").split("\n");
    expect(git).toContain("/container/");
    expect(git).toContain("/wrangler.test.json");
  });

  it("says a paid Workers plan is needed, in both guides", () => {
    expect(at(files, "README.md")).toContain(
      "A paid Cloudflare Workers plan is required."
    );
    expect(at(files, "AGENTS.md")).toContain(
      "A paid Cloudflare Workers plan is a requirement"
    );
  });

  it("nests the agent under src/agents/<tenant>/", () => {
    // Kept even with one agent: a flatter layout would turn a later merge into
    // another Worker into a rename of every file.
    expect(n.dir).toBe(`src/agents/${spec.tenant}`);
  });

  it("binds every Durable Object it exports, and creates it in the first tag", () => {
    const wrangler = at(files, "wrangler.jsonc");
    const index = at(files, "src/index.ts");
    const bound = [n.hostClass, n.agentClass, ...(cli ? [n.sessionClass] : [])];
    const migration = wrangler.slice(
      wrangler.indexOf('"migrations"'),
      wrangler.indexOf('"workflows"')
    );
    for (const className of bound) {
      expect(index, className).toContain(`export { ${className} }`);
      expect(wrangler, className).toContain(`"class_name": "${className}"`);
      expect(migration, className).toContain(`"${className}"`);
    }
    // A `think` session is a facet: exported, never bound or migrated.
    expect(index).toContain(`export { ${n.sessionClass} }`);
    if (!cli) {
      expect(wrangler).not.toContain(`"class_name": "${n.sessionClass}"`);
      expect(migration).not.toContain(n.sessionClass);
    }
  });

  it("runs every task on core's one workflow, named for this Worker", () => {
    const wrangler = at(files, "wrangler.jsonc");
    expect(at(files, `${n.dir}/host.ts`)).toContain('"ONE_STEP_WORKFLOW"');
    expect(wrangler).toContain('"binding": "ONE_STEP_WORKFLOW"');
    expect(wrangler).toContain('"class_name": "OneStepWorkflow"');
    expect(wrangler).toContain(`"name": "${n.workflowName}"`);
    expect(at(files, "src/index.ts")).toContain(
      'export { OneStepWorkflow } from "@dynamicagents/agents-core/workflow"'
    );
  });

  it("names its step agent in the host as the binding it is bound under", () => {
    // `OneStepWorkflow` reaches the step agent by the binding its host names,
    // and a CLI session reports to the agent by that same name.
    const host = at(files, `${n.dir}/host.ts`);
    expect(host).toContain(`"${n.hostClass}"`);
    expect(host).toContain(`"${n.agentClass}"`);
    if (cli) {
      expect(at(files, `${n.dir}/agent.ts`)).toContain(`"${n.agentClass}"`);
    }
  });

  it("continues a cut turn in the class that runs one", () => {
    // Only `think` runs a turn in the Worker; a CLI's turn is the CLI's.
    if (cli) return;
    expect(at(files, "src/model.ts")).toContain(
      "export function transientChatError"
    );
    expect(at(files, `${n.dir}/session.ts`)).toContain(
      "transientChatError(error) ?? super.classifyChatError(error)"
    );
  });

  it("wires ARTIFACTS both ways core requires", () => {
    // A binding, and the route delegation in front of the A2A handler. An
    // agent that starts without the binding throws.
    expect(at(files, "wrangler.jsonc")).toContain('"binding": "ARTIFACTS"');
    expect(at(files, "src/index.ts")).toContain(
      "(await handleArtifactRoute(request, env)) ?? a2a(request, env)"
    );
  });

  it("holds no model credential", () => {
    // Every model is reached through `AI` and AI Gateway, a CLI's through its
    // egress.
    const wrangler = at(files, "wrangler.jsonc");
    expect(wrangler).toContain('"binding": "AI"');
    for (const file of files) {
      expect(file.contents, file.path).not.toMatch(
        /ANTHROPIC_API_KEY|OPENAI_API_KEY|CLAUDE_CODE_OAUTH_TOKEN/
      );
    }
  });

  it("mounts the tenant and names it on the stub card", () => {
    expect(at(files, "src/index.ts")).toContain(`agents: [${n.camel}]`);
    expect(at(files, `${n.dir}/definition.ts`)).toContain(
      `tenant: "${spec.tenant}"`
    );
    expect(at(files, "src/host-manifest.ts")).toContain(spec.tenant);
  });

  it("starts from the Definition its blueprint wrote", () => {
    const defaults = at(files, `${n.dir}/defaults.ts`);
    // The soul as a template literal, so its prose reads as written.
    expect(defaults).toContain("export const SOUL = `");
    // Its skills from `skills.ts`, which the project writes from their folders.
    expect(defaults).toContain('import { SKILLS } from "./skills";');
    expect(defaults).toContain("  skills: SKILLS,");
    for (const skill of spec.defaults.skills) {
      expect(at(files, `${n.dir}/skills.ts`)).toContain(
        `"name": "${skill.name}"`
      );
    }
    for (const server of spec.defaults.mcpServers) {
      expect(defaults).toContain(server.url);
    }
    expect(at(files, `${n.dir}/agent.ts`)).toContain("return DEFAULTS;");
  });

  it("keeps the shared files free of this agent's name", () => {
    // The support files outside the agent's directory are the same in every
    // generated project that has them, so a merge has nothing to reconcile in
    // them. What varies out there is wiring, and
    // `./templates/merge-notes.spec.ts` derives that set.
    for (const path of [
      "src/copy.ts",
      "tsconfig.json",
      "scripts/test-wrangler-config.mjs",
      "scripts/skills.mjs",
      ...(cli
        ? [
            "Dockerfile",
            ".dockerignore",
            "scripts/build-daemon.mjs",
            "scripts/verify-container-env.mjs"
          ]
        : ["src/model.ts"])
    ]) {
      expect(at(files, path), path).not.toContain(spec.tenant);
      expect(at(files, path), path).not.toContain(n.pascal);
    }
  });

  it("ships AGENTS.md and no CLAUDE.md", () => {
    expect(paths).toContain("AGENTS.md");
    expect(paths).not.toContain("CLAUDE.md");
  });

  it("names every Dockerfile shell variable in braces", () => {
    // The renderer reads a bare `$UPPER` as its own token and throws on one it
    // was not given, so a variable written that way in the template would be
    // caught at render time rather than here; this holds the written file to
    // the same rule, so nothing in it can be read as a token again.
    if (!cli) return;
    expect(at(files, "Dockerfile")).not.toMatch(/\$[A-Z]/);
  });
});

describe("the skills an agent starts with", () => {
  it("are folders in the agent's .agents/skills, with the lock beside them", () => {
    // Where the `skills` CLI looks when it runs in the agent's folder, so
    // `npx skills update` there finds what was fetched.
    const n = names(specs.maximal.tenant);
    const copied = copiedFiles(specs.maximal);
    expect(copied.map((file) => file.path)).toEqual([
      `${n.dir}/skills-lock.json`,
      ...MAXIMAL_SKILLS.skills.flatMap((skill) =>
        skill.files.map(
          (file) => `${n.dir}/.agents/skills/${skill.name}/${file.path}`
        )
      )
    ]);
    expect(new TextDecoder().decode(copied[0]!.bytes)).toBe(
      MAXIMAL_SKILLS.lock
    );
  });

  it("keep their bytes and their execute bit", () => {
    const copied = copiedFiles(specs.maximal);
    for (const skill of MAXIMAL_SKILLS.skills) {
      for (const file of skill.files) {
        const written = copied.find((entry) =>
          entry.path.endsWith(`/${skill.name}/${file.path}`)
        );
        expect(written?.bytes, file.path).toEqual(file.bytes);
        expect(written?.executable, file.path).toBe(file.executable);
      }
    }
  });

  it("are none, and no lock, where the blueprint names none", () => {
    expect(copiedFiles(specs.thinkFull)).toEqual([]);
    expect(
      at(projectFiles(specs.thinkFull), `${names("support").dir}/skills.ts`)
    ).toContain("export const SKILLS: DefinitionSkill[] = [];");
  });
});

describe("a CLI's container", () => {
  it("is the same files for Claude Code and Codex", () => {
    // Each container takes its CLI and its daemon as `build_vars`, so one
    // `Dockerfile` and one pair of scripts serve every agent in a Worker, and
    // a merge of a second CLI copies nothing.
    const claude = projectFiles(specs.claudeFull);
    const codex = projectFiles(specs.codexBare);
    for (const path of [
      "Dockerfile",
      ".dockerignore",
      "scripts/build-daemon.mjs",
      "scripts/verify-container-env.mjs"
    ]) {
      expect(at(claude, path), path).toBe(at(codex, path));
    }
  });

  it("names its daemon after the agent, and the daemon is in the agent's folder", () => {
    for (const spec of [
      specs.claudeFull,
      specs.codexFull,
      specs.multiWordCli
    ]) {
      const files = projectFiles(spec);
      const n = names(spec.tenant);
      expect(at(files, "wrangler.jsonc")).toContain(
        `"DAEMON": "${spec.tenant}"`
      );
      expect(files.map((file) => file.path)).toContain(`${n.dir}/daemon.ts`);
    }
  });

  it("pins each CLI at the version its plugin verified", () => {
    expect(at(projectFiles(specs.claudeFull), "wrangler.jsonc")).toContain(
      `"CLAUDE_CODE_VERSION": "${CLI_VERSIONS["claude-code"]}"`
    );
    expect(at(projectFiles(specs.codexFull), "wrangler.jsonc")).toContain(
      `"CODEX_VERSION": "${CLI_VERSIONS.codex}"`
    );
  });

  it("hands its image the daemons and nothing else", () => {
    const ignore = at(projectFiles(specs.claudeBare), ".dockerignore")
      .split("\n")
      .filter((line) => line !== "" && !line.startsWith("#"));
    expect(ignore).toEqual(["*", "!container/*.mjs"]);
  });

  it("checks its pins as part of the project's check", () => {
    expect(at(projectFiles(specs.claudeBare), "package.json")).toContain(
      "node scripts/verify-container-env.mjs"
    );
    expect(at(projectFiles(specs.thinkBare), "package.json")).not.toContain(
      "verify-container-env"
    );
  });
});

describe("a capability", () => {
  it("arrives whole on think: the plugin, its binding and its skill", () => {
    // A plugin declares the bindings it needs and core checks them at start,
    // so any one of these alone is an agent that throws on its first request,
    // or a card that lies.
    const files = projectFiles(specs.thinkFull);
    const n = names(specs.thinkFull.tenant);
    expect(at(files, `${n.dir}/plugins.ts`)).toContain(
      "@dynamicagents/agents-plugins/browser"
    );
    expect(at(files, "wrangler.jsonc")).toContain('"binding": "BROWSER"');
    expect(at(files, `${n.dir}/manifest.ts`)).toContain('id: "browse"');
  });

  it("arrives whole on a CLI: the egress, the secrets, gh and the author", () => {
    const files = projectFiles(specs.claudeFull);
    const n = names(specs.claudeFull.tenant);
    const egress = at(files, `${n.dir}/egress.ts`);
    expect(egress).toContain("githubSandboxEgress");
    // The rule alone: `/repo-github` is the `repo` plugin too, which brings Think.
    expect(egress).toContain(
      '"@dynamicagents/agents-plugins/repo-github/egress"'
    );
    expect(at(files, `${n.dir}/session.ts`)).toContain("gitAuthor(this.env)");
    const wrangler = at(files, "wrangler.jsonc");
    for (const secret of ["GITHUB_TOKEN", "GITHUB_NAME", "GITHUB_EMAIL"]) {
      expect(wrangler, secret).toContain(`"${secret}"`);
      expect(at(files, ".env.example"), secret).toContain(`${secret}=`);
    }
    expect(wrangler).toContain(`"GH_VERSION": "${GH.version}"`);
    expect(wrangler).toContain(`"GH_SHA256": "${GH.sha256}"`);
  });

  it("leaves no trace when it is not installed", () => {
    const think = projectFiles(specs.thinkBare);
    const thinkDir = names(specs.thinkBare.tenant).dir;
    expect(at(think, "wrangler.jsonc")).not.toContain('"binding": "BROWSER"');
    expect(at(think, `${thinkDir}/manifest.ts`)).not.toContain('id: "browse"');
    expect(at(think, "package.json")).not.toContain(
      '"@dynamicagents/agents-plugins"'
    );
    // The example stays, as a comment, beside the reason.
    expect(at(think, `${thinkDir}/plugins.ts`)).toContain("browser");

    const claude = projectFiles(specs.claudeBare);
    const claudeDir = names(specs.claudeBare.tenant).dir;
    expect(at(claude, `${claudeDir}/egress.ts`)).not.toContain("github");
    expect(at(claude, "wrangler.jsonc")).not.toContain("GITHUB_TOKEN");
    expect(at(claude, "wrangler.jsonc")).not.toContain("GH_VERSION");
  });

  it("adds its skill to the card once, even when the blueprint names it", () => {
    const manifest = at(
      projectFiles(specs.maximal),
      `${names(specs.maximal.tenant).dir}/manifest.ts`
    );
    expect(manifest.match(/id: "browse"/g)).toHaveLength(1);
  });
});

describe("the model", () => {
  it("is the blueprint's, at its effort", () => {
    const think = at(
      projectFiles(specs.thinkFull),
      `${names(specs.thinkFull.tenant).dir}/config.ts`
    );
    expect(think).toContain(`"${specs.thinkFull.model.id}"`);
    expect(think).toContain(`= "${specs.thinkFull.model.effort}"`);

    const claude = at(
      projectFiles(specs.claudeFull),
      `${names(specs.claudeFull.tenant).dir}/config.ts`
    );
    expect(claude).toContain(`model: "${specs.claudeFull.model.id}"`);
    expect(claude).toContain(`effort: "${specs.claudeFull.model.effort}"`);
  });

  it("runs with no effort where the blueprint names none", () => {
    const config = at(
      projectFiles(specs.maximal),
      `${names(specs.maximal.tenant).dir}/config.ts`
    );
    expect(config).toContain(
      "export const REASONING_EFFORT: string | undefined = undefined;"
    );
  });
});
