import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { blueprintFor } from "./agent/fixtures";
import type { Harness } from "./agent/spec";
import { blueprintFor as gateBlueprint } from "./gate/fixtures";
import { READY } from "./cli/kinds";
import * as say from "./cli/messages";

/**
 * `dist/cli.js`, run the way a user runs it: one process per case, asserting
 * the exit code and what reached stdout.
 *
 * **The one spec with a process in it, and the one that needs a build.** Every
 * other spec here is about a pure function and needs neither, which is the rule
 * AGENTS.md states and the reason this is the exception rather than a crack in
 * it: an exit code and a stream are what this is about, and no pure function
 * has either. It stands in for forty lines of bash that used to live in
 * `.github/workflows/test.yml`, where an assertion cannot be reviewed in a diff
 * or run on a laptop.
 *
 * What it expects comes from the data the CLI prints from, `FLAGS`,
 * `package.json` and the messages themselves, so a flag added to the table is
 * covered here without an edit, and a reworded sentence stays `messages.spec.ts`'s
 * business. The literals that remain are the two claims that are about
 * behaviour rather than wording: that a mistyped flag is called a flag, and
 * that nothing about a terminal is said to somebody who has one.
 *
 * There is no terminal in a spawned process, which is exactly the half of the
 * CLI this can see. The other half is the re-prompt, which needs a pty vitest
 * does not have and a dependency this package will not take — so the decision
 * behind it is pinned in `cli/answers.spec.ts`, where it lives, and driven by
 * hand under `script -qec` when it changes.
 *
 * What stayed in the workflow is the one thing this cannot do: pack the tarball
 * and install it the way `npm create` does. That is about `files`, `bin` and
 * `dependencies` — not about what the bin says.
 */

const exec = promisify(execFile);

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BIN = path.join(ROOT, "dist", "cli.js");

const { version } = JSON.parse(
  readFileSync(path.join(ROOT, "package.json"), "utf8")
) as { version: string };

/** An escape sequence, which is the one thing `--help` must not carry. */
const ESCAPE = String.fromCharCode(27);

/** Where every run below is spawned, so no case can touch the repository. */
let workspace: string;

beforeAll(async () => {
  workspace = await mkdtemp(path.join(tmpdir(), "create-dynamicagents-"));
  // Always, rather than when `dist/` looks stale: it is one esbuild call.
  await exec(process.execPath, [path.join(ROOT, "scripts", "build.mjs")]);
}, 60_000);

afterAll(async () => {
  await rm(workspace, { recursive: true, force: true });
});

interface Run {
  /** The exit code, which is what a script reads. */
  status: number;
  stdout: string;
  stderr: string;
  /** Both streams: what somebody reads, wherever it was written. */
  said: string;
}

/**
 * One run of the built bin.
 *
 * Nothing is inherited that would change what it prints: `NO_COLOR` keeps a
 * developer's `FORCE_COLOR` out of the assertions, and stdin is a pipe, which
 * is what makes every run below one with no terminal to ask in.
 */
async function bin(...args: string[]): Promise<Run> {
  const options = {
    cwd: workspace,
    env: { ...process.env, NO_COLOR: "1" },
    // A run that waits for something has failed, rather than hanging the suite.
    timeout: 60_000
  };
  try {
    const { stdout, stderr } = await exec(
      process.execPath,
      [BIN, ...args],
      options
    );
    return { status: 0, stdout, stderr, said: stdout + stderr };
  } catch (err) {
    const failed = err as { code?: number; stdout?: string; stderr?: string };
    const stdout = failed.stdout ?? "";
    const stderr = failed.stderr ?? "";
    return { status: failed.code ?? 1, stdout, stderr, said: stdout + stderr };
  }
}

describe("--version", () => {
  it("prints the version that would publish, and nothing else", async () => {
    const run = await bin("--version");
    expect(run.status).toBe(0);
    expect(run.stdout).toBe(`${version}\n`);
    expect(run.stderr).toBe("");
  });
});

describe("--help", () => {
  it("lists every flag, and exits having asked nothing", async () => {
    const run = await bin("--help");
    expect(run.status).toBe(0);
    expect(run.stderr).toBe("");
    expect(run.stdout).toContain(version);
    for (const flag of say.FLAGS) {
      expect(run.stdout, flag.key).toContain(flag.spelled);
    }
  });

  it("is plain, because it is read in a pipe as often as in a terminal", async () => {
    const { stdout } = await bin("--help");
    expect(stdout).not.toContain(ESCAPE);
    // Nor clack's frame, which is what the rest of the CLI prints inside.
    expect(stdout).not.toContain("┌");
    expect(stdout).not.toContain("│");
  });
});

/** A filled-in blueprint for `harness`, written into the workspace. */
async function blueprintFile(
  name: string,
  harness: Harness,
  edit: (blueprint: Record<string, unknown>) => Record<string, unknown> = (b) =>
    b
): Promise<string> {
  const file = path.join(workspace, `${name}.jsonc`);
  const blueprint = edit(blueprintFor(harness, "demo", false));
  await writeFile(file, `// ${name}\n${JSON.stringify(blueprint, null, 2)}\n`);
  return file;
}

describe("a run with no terminal to ask in", () => {
  it("refuses when the harness is missing, and names every flag", async () => {
    const run = await bin("agent");
    expect(run.status).toBe(1);
    expect(run.said).toMatch(/no terminal/i);
    for (const flag of say.FLAGS) {
      expect(run.said, flag.key).toContain(flag.spelled);
    }
  });

  it("refuses a flag it does not take, saying that and not anything about a terminal", async () => {
    const run = await bin("--hepl");
    expect(run.status).toBe(1);
    expect(run.said).toContain("`--hepl`");
    expect(run.said).toMatch(/is not a flag/);
    // The defect this is here for: every parse error used to carry "No terminal
    // to ask in", because that was the first line of the only usage message in
    // the package.
    expect(run.said).not.toMatch(/terminal/i);
  });

  it("refuses a harness it does not have, listing those it does", async () => {
    const run = await bin("agent", "generic");
    expect(run.status).toBe(1);
    expect(run.said).toContain('"generic"');
    expect(run.said).toContain("claude-code");
    expect(run.said).not.toMatch(/terminal/i);
  });

  it("asks for a blueprint by command where it cannot ask", async () => {
    const run = await bin("agent", "codex");
    expect(run.status).toBe(1);
    expect(run.said).toContain("--blueprint <file>");
    expect(run.said).toContain("--init-blueprint");
  });

  it("refuses a blueprint that is not there, saying how to write one", async () => {
    const run = await bin("agent", "think", "--blueprint", "nowhere.jsonc");
    expect(run.status).toBe(1);
    expect(run.said).toContain("`nowhere.jsonc` does not exist");
    expect(run.said).toContain("--init-blueprint");
  });

  it("lists every problem a blueprint has, each with its place", async () => {
    const file = await blueprintFile("broken", "claude-code", (b) => ({
      ...b,
      name: "My Agent",
      model: { id: "anthropic/claude-opus-5.5" }
    }));
    const run = await bin("agent", "claude-code", "--blueprint", file);
    expect(run.status).toBe(1);
    expect(run.said).toMatch(/broken\.jsonc:\d+:\d+ name: /);
    expect(run.said).toMatch(/broken\.jsonc:\d+:\d+ model\.id: /);
    expect(run.said).toContain("--dry-run");
  });

  it("refuses a blueprint written for another harness", async () => {
    const file = await blueprintFile("for-think", "think");
    const run = await bin("agent", "codex", "--blueprint", file);
    expect(run.status).toBe(1);
    expect(run.said).toContain("is for `think`");
  });

  it("refuses a directory with something in it", async () => {
    const occupied = path.join(workspace, "occupied");
    await mkdir(occupied, { recursive: true });
    await writeFile(path.join(occupied, "something"), "", "utf8");
    const file = await blueprintFile("occupied", "think");
    const run = await bin(
      "agent",
      "think",
      occupied,
      "--blueprint",
      file,
      "--yes"
    );
    expect(run.status).toBe(1);
    expect(run.said).toContain(say.notEmpty(occupied));
  });
});

describe("a blueprint, and nothing said of what it is", () => {
  it.each(["think", "claude-code", "codex"] as const)(
    "creates an agent on the harness it names, %s",
    async (harness) => {
      const file = await blueprintFile(`says-${harness}`, harness);
      const short = await bin("--blueprint", file, "--dry-run");
      expect(short.status).toBe(0);
      expect(short.said).toContain("src/agents/demo/");
      // The same run as the one that names both, to the last line.
      const long = await bin(
        "agent",
        harness,
        "--blueprint",
        file,
        "--dry-run"
      );
      expect(short.said).toBe(long.said);
      // And as the one that leaves only the harness to it.
      const kindOnly = await bin("agent", "--blueprint", file, "--dry-run");
      expect(kindOnly.said).toBe(long.said);
    }
  );

  it("creates a gate, in the folder `--dir` names", async () => {
    const file = path.join(workspace, "says-gate.jsonc");
    await writeFile(file, JSON.stringify(gateBlueprint("slack"), null, 2));
    const run = await bin("--blueprint", file, "--dir", "hub", "--dry-run");
    expect(run.status).toBe(0);
    expect(run.said).toContain("hub/");
    expect(run.said).toContain("slack-app-manifest.json");
  });

  it("refuses a file that does not say either, at its place in it", async () => {
    const file = await blueprintFile("no-kind", "think", (b) => ({
      ...b,
      kind: undefined
    }));
    const run = await bin("--blueprint", file, "--dry-run");
    expect(run.status).toBe(1);
    expect(run.said).toMatch(/no-kind\.jsonc:2:1 kind: Missing/);
    // What is missing is in the file, and no terminal would have helped.
    expect(run.said).not.toMatch(/no terminal/i);
  });

  it("refuses a file of another kind than the one it was given", async () => {
    const file = await blueprintFile("not-a-gate", "think");
    const run = await bin("gate", "--blueprint", file);
    expect(run.status).toBe(1);
    expect(run.said).toContain("creates an `agent`");
  });

  it("says how to write either kind where the file is not there", async () => {
    const run = await bin("--blueprint", "nowhere.jsonc");
    expect(run.status).toBe(1);
    expect(run.said).toContain(
      say.blueprintNotFound("nowhere.jsonc", {}).split("\n")[0]
    );
    expect(run.said).toContain("gate <adapter> -- --init-blueprint");
    expect(run.said).toContain("agent <harness> -- --init-blueprint");
  });
});

describe("--init-blueprint", () => {
  it("writes a starter into the current directory, and never overwrites it", async () => {
    const starter = path.join(workspace, "agent.think.blueprint.jsonc");
    const first = await bin("agent", "think", "--init-blueprint");
    expect(first.status).toBe(0);
    expect(existsSync(starter)).toBe(true);
    expect(first.said).toContain("--blueprint agent.think.blueprint.jsonc");

    await writeFile(starter, "// mine\n{}\n", "utf8");
    const second = await bin("agent", "think", "--init-blueprint");
    expect(second.status).toBe(1);
    expect(second.said).toMatch(/never overwrites/);
    expect(readFileSync(starter, "utf8")).toBe("// mine\n{}\n");
  });

  it.each([
    ["before the flag", ["named", "--init-blueprint"], "named"],
    ["after it", ["--init-blueprint", "blueprints"], "blueprints"],
    ["with --dir", ["--init-blueprint", "--dir", "elsewhere"], "elsewhere"]
  ])(
    "writes into a folder named %s, making it, and nowhere else",
    async (_, args, folder) => {
      const file = path.join(folder, "agent.codex.blueprint.jsonc");
      const run = await bin("agent", "codex", ...args);
      expect(run.status).toBe(0);
      expect(run.said).toContain(`--blueprint ${file}`);
      expect(existsSync(path.join(workspace, file))).toBe(true);
      expect(
        existsSync(path.join(workspace, "agent.codex.blueprint.jsonc"))
      ).toBe(false);
    }
  );

  it("writes beside what its folder already holds", async () => {
    const folder = path.join(workspace, "notes");
    await mkdir(folder);
    await writeFile(path.join(folder, "notes.md"), "mine\n", "utf8");
    const run = await bin("agent", "codex", "notes", "--init-blueprint");
    expect(run.status).toBe(0);
    expect(existsSync(path.join(folder, "agent.codex.blueprint.jsonc"))).toBe(
      true
    );
  });

  it("reads an empty folder as the current directory", async () => {
    const run = await bin("agent", "codex", "--init-blueprint", "");
    expect(run.status).toBe(0);
    expect(
      existsSync(path.join(workspace, "agent.codex.blueprint.jsonc"))
    ).toBe(true);
  });

  it("says so when the project would go in its blueprint's own folder", async () => {
    // What `agent think demo --init-blueprint` leads to, for an agent called
    // `demo`: the starter is what makes the project's folder not empty.
    const file = path.join("demo", "agent.think.blueprint.jsonc");
    await mkdir(path.join(workspace, "demo"));
    await writeFile(
      path.join(workspace, file),
      JSON.stringify(blueprintFor("think", "demo", false))
    );
    for (const named of [[], ["demo"]]) {
      const run = await bin("agent", "think", ...named, "--blueprint", file);
      expect(run.status).toBe(1);
      expect(run.said).toContain(say.holdsBlueprint("demo"));
    }
    await rm(path.join(workspace, "demo"), { recursive: true });
  });

  it("says why a folder cannot be written to, without a stack", async () => {
    await writeFile(path.join(workspace, "taken"), "", "utf8");
    const run = await bin("agent", "think", "--init-blueprint", "taken");
    expect(run.status).toBe(1);
    expect(run.said).toContain("A starter cannot be written to");
    expect(run.said).not.toMatch(/^\s+at /m);
  });

  it("refuses a flag it would ignore, and writes nothing", async () => {
    const run = await bin(
      "agent",
      "think",
      "--init-blueprint",
      "ignored",
      "--dry-run"
    );
    expect(run.status).toBe(1);
    expect(run.said).toContain("takes no `--dry-run`");
    expect(existsSync(path.join(workspace, "ignored"))).toBe(false);
  });

  it("writes a starter the CLI then refuses until it is filled in", async () => {
    await bin("agent", "claude-code", "--init-blueprint", "fresh");
    const run = await bin(
      "agent",
      "claude-code",
      "--blueprint",
      path.join("fresh", "agent.claude-code.blueprint.jsonc"),
      "--dry-run"
    );
    expect(run.status).toBe(1);
    expect(run.said).toMatch(/placeholder/);
  });
});

describe("a gate", () => {
  it("starts from a starter of its own, refused until it is filled in", async () => {
    const wrote = await bin("gate", "slack", "--init-blueprint", "gates");
    expect(wrote.status).toBe(0);
    const starter = path.join("gates", "gate.slack.blueprint.jsonc");
    expect(existsSync(path.join(workspace, starter))).toBe(true);
    expect(wrote.said).toContain(`--blueprint ${starter}`);

    const run = await bin("--blueprint", starter, "--dry-run");
    expect(run.status).toBe(1);
    // All of them at once, each with its place.
    for (const field of ["name", "address", "slack.teamId"]) {
      expect(run.said).toMatch(
        new RegExp(String.raw`gate\.slack\.blueprint\.jsonc:\d+:\d+ ${field}: `)
      );
    }
  });

  it("is refused the one address that is everybody's", async () => {
    const file = path.join(workspace, "root-gate.jsonc");
    await writeFile(
      file,
      JSON.stringify({
        ...gateBlueprint("slack"),
        address: "https://workers.dev"
      })
    );
    const run = await bin("gate", "slack", "--blueprint", file, "--dry-run");
    expect(run.status).toBe(1);
    expect(run.said).toContain("is everybody's");
  });

  it("runs on an adapter, and not on a harness", async () => {
    const run = await bin("gate", "think");
    expect(run.status).toBe(1);
    expect(run.said).toContain("is not an adapter a gate has");
    expect(run.said).toContain("slack");
  });
});

describe("a leader", () => {
  it("is a work in progress, and says where to follow it", async () => {
    const run = await bin("leader");
    expect(run.status).toBe(0);
    expect(run.said).toContain("work in progress");
  });
});

describe("a directory that is as good as empty", () => {
  /**
   * The two directories somebody actually arrives with, judged by the built
   * bin: both used to be refused. `--dry-run`, because what is under test is
   * the judgement rather than the write: `cli/write.spec.ts` has that on a
   * real filesystem.
   */
  const dryRunInto = async (dir: string): Promise<Run> =>
    bin(
      "agent",
      "think",
      dir,
      "--blueprint",
      await blueprintFile(path.basename(dir), "think"),
      "--yes",
      "--dry-run"
    );

  it("takes one holding nothing but a repository", async () => {
    const dir = path.join(workspace, "git-init");
    await mkdir(path.join(dir, ".git"), { recursive: true });
    const run = await dryRunInto(dir);
    expect(run.status).toBe(0);
    expect(run.said).toContain(say.dryRun);
    expect(existsSync(path.join(dir, ".git"))).toBe(true);
  });

  it("takes one holding nothing but what the OS left behind", async () => {
    const dir = path.join(workspace, "finder");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, ".DS_Store"), "", "utf8");
    const run = await dryRunInto(dir);
    expect(run.status).toBe(0);
    // And it says nothing about what it tolerated: there is empty and not
    // empty, and this directory is empty.
    expect(run.said).not.toContain(".DS_Store");
    expect(existsSync(path.join(dir, ".DS_Store"))).toBe(true);
  });
});

describe("--dry-run", () => {
  it.each(["think", "claude-code", "codex"] as const)(
    "prints what it would write on %s, and writes nothing",
    async (harness) => {
      const dir = path.join(workspace, `dry-${harness}`);
      const run = await bin(
        "agent",
        harness,
        dir,
        "--blueprint",
        await blueprintFile(`dry-${harness}`, harness),
        "--dry-run"
      );
      expect(run.status).toBe(0);
      expect(run.said).toContain("src/agents/demo/");
      expect(run.said).toContain(say.dryRun);
      // A run that named its blueprint was asked nothing, so it is told
      // nothing of what a blueprint is. A line at a time, because clack
      // prefixes every line it prints after the first with its guide.
      for (const line of READY.flatMap((kind) => say.blueprintHelp(kind))
        .join("\n")
        .split("\n")) {
        expect(run.said, line).not.toContain(line);
      }
      // The promise `--dry-run` makes is about the filesystem, which is the one
      // thing no pure spec can check.
      expect(existsSync(dir)).toBe(false);
    }
  );

  it("prints what it would write for a gate, and writes nothing", async () => {
    const file = path.join(workspace, "dry-gate.jsonc");
    await writeFile(file, JSON.stringify(gateBlueprint("slack"), null, 2));
    const run = await bin("gate", "slack", "--blueprint", file, "--dry-run");
    expect(run.status).toBe(0);
    expect(run.said).toContain("Acme Agents");
    // Named for the gate, where no directory was.
    expect(run.said).toContain("acme-gate/");
    expect(run.said).toContain("slack-app-manifest.json");
    expect(run.said).toContain(say.dryRun);
    expect(existsSync(path.join(workspace, "acme-gate"))).toBe(false);
  });

  it("fetches its skills, shows each as one entry, and writes nothing", async () => {
    // A folder beside the blueprint: no network, and read from the blueprint's
    // own folder whatever the run's.
    const skill = path.join(workspace, "skills", "cite-pages");
    await mkdir(path.join(skill, "references"), { recursive: true });
    await writeFile(
      path.join(skill, "SKILL.md"),
      "---\nname: cite-pages\ndescription: Cite the page.\n---\n\nCite it.\n"
    );
    await writeFile(path.join(skill, "references", "a.md"), "A.\n");
    await writeFile(path.join(skill, "references", "b.md"), "B.\n");
    const file = await blueprintFile("with-skill", "think", (b) => ({
      ...b,
      definition: {
        ...(b.definition as object),
        skills: [{ source: "./skills/cite-pages" }]
      }
    }));
    const dir = path.join(workspace, "dry-skill");
    const run = await bin(
      "agent",
      "think",
      dir,
      "--blueprint",
      file,
      "--dry-run"
    );
    expect(run.status).toBe(0);
    expect(run.said).toContain(say.fetchedSkills(1));
    expect(run.said).toContain(
      "src/agents/demo/.agents/skills/cite-pages/ — 3 files"
    );
    expect(existsSync(dir)).toBe(false);
  });

  it("places a skill it cannot fetch in the blueprint, like any problem", async () => {
    const file = await blueprintFile("skill-missing", "codex", (b) => ({
      ...b,
      definition: {
        ...(b.definition as object),
        skills: [{ source: "./skills/nowhere" }]
      }
    }));
    const run = await bin("agent", "codex", "--blueprint", file, "--dry-run");
    expect(run.status).toBe(1);
    expect(run.said).toMatch(
      /skill-missing\.jsonc:\d+:\d+ definition\.skills\[0\]\.source: No folder at /
    );
  });
});
