import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { writeProject } from "../cli/write";
import { copiedFiles, projectFiles } from "./files";
import { MAXIMAL_SKILLS, specs } from "./fixtures";
import { names } from "./names";
import {
  LEFT_OUT,
  definitionSkills,
  definitionTooBig,
  isText,
  skillProblems,
  skillsTs
} from "./skills";
import type { AgentSpec, Skill } from "./spec";
import { skillsMjs } from "./templates/project/shared";

/**
 * A skill as a project carries it and as core takes it: the checks core runs
 * before it starts an agent, and the layout of `skills.ts` that this CLI and
 * the project's own `scripts/skills.mjs` both write.
 */

const text = (value: string): Uint8Array => new TextEncoder().encode(value);

const SKILLS = ".agents/skills";

const skillMd = (name: string, description = "Cite the page.") =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\nCite it.\n`;

const skill = (
  name: string,
  files: Record<string, string | Uint8Array>
): Skill => ({
  name,
  files: Object.entries(files).map(([path, content]) => ({
    path,
    bytes: typeof content === "string" ? text(content) : content,
    executable: false
  }))
});

describe("skillProblems", () => {
  it("takes a skill core starts with", () => {
    expect(
      skillProblems(
        skill("cite-pages", {
          "SKILL.md": skillMd("cite-pages"),
          "references/pages.md": "Page one.",
          "assets/logo.png": new Uint8Array([0x89, 0x00])
        })
      )
    ).toEqual([]);
  });

  it("refuses what core's skillProblem refuses, each once", () => {
    // `skillProblem` in core's `agent/definition.ts`, through `agents/skills`:
    // what passes here and fails there is a dry run that succeeds and an
    // agent that does not start.
    const problems = (it: Skill) => skillProblems(it).length;
    expect(problems(skill("cite", { "SKILL.md": skillMd("other") }))).toBe(1);
    expect(problems(skill("cite", { "notes.md": "no SKILL.md" }))).toBe(1);
    expect(
      problems(skill("cite", { "SKILL.md": new Uint8Array([0xff, 0xfe]) }))
    ).toBe(1);
    expect(
      problems(skill("bad--name", { "SKILL.md": skillMd("bad--name") }))
    ).toBe(1);
    expect(
      problems(skill("cite", { "SKILL.md": "---\nname: cite\n---\n" }))
    ).toBe(1);
    expect(
      problems(
        skill("cite", { "SKILL.md": skillMd("cite"), "../outside.md": "x" })
      )
    ).toBe(1);
  });

  it("holds a SKILL.md to the YAML core parses it as", () => {
    // Frontmatter a line-by-line reading takes and YAML does not, or the other
    // way round: each is a parse core warns on, and so refuses.
    const verdicts = [
      "name: cite\ndescription: Cite sources: name the page.",
      "name: cite\ndescription: [the page]",
      "name: cite\ndescription: '  '",
      "name: cite\nname: cite\ndescription: Cite the page.",
      `name: cite\ndescription: ${"a".repeat(1025)}`,
      "name: cite # the skill's own name\ndescription: Cite the page.",
      'name: cite\ndescription: "Cite sources: name the page."',
      "name: cite\ndescription: >\n  Cite the page\n  an answer rests on."
    ].map(
      (frontmatter) =>
        skillProblems(
          skill("cite", { "SKILL.md": `---\n${frontmatter}\n---\n` })
        ).length === 0
    );
    expect(verdicts).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      true,
      true
    ]);
  });

  it("refuses a file larger than core stores one in", () => {
    const big = new Uint8Array(8 * 1024 * 1024).fill(0x61);
    expect(
      skillProblems(
        skill("cite", { "SKILL.md": skillMd("cite"), "big.txt": big })
      )
    ).toEqual([
      "`big.txt` is larger than the 8 MiB core stores a skill file in."
    ]);
  });

  it("refuses a Definition larger than core reads one in", () => {
    const files = Object.fromEntries(
      Array.from({ length: 5 }, (_, i) => [
        `part-${i}.txt`,
        new Uint8Array(7 * 1024 * 1024).fill(0x61)
      ])
    );
    const big = skill("cite", { "SKILL.md": skillMd("cite"), ...files });
    expect(definitionTooBig("s", [big], [])).toBeDefined();
    expect(definitionTooBig("s", [], [])).toBeUndefined();
  });
});

describe("definitionSkills", () => {
  it("gives core text as it is and anything else as base64", () => {
    const bom = "﻿title\r\nrow\r\n";
    const [given] = definitionSkills([
      skill("cite", {
        "SKILL.md": skillMd("cite"),
        "rows.csv": bom,
        "logo.png": new Uint8Array([0x89, 0x50, 0x00, 0xff])
      })
    ]);
    expect(given!.files).toEqual([
      { path: "SKILL.md", content: skillMd("cite") },
      {
        path: "logo.png",
        content: Buffer.from([0x89, 0x50, 0x00, 0xff]).toString("base64"),
        encoding: "base64"
      },
      // A byte order mark and CRLFs are the file's, and reach core with it.
      { path: "rows.csv", content: bom }
    ]);
  });

  it("calls text only what decodes as UTF-8 with no NUL in it", () => {
    expect(isText(text("plain"))).toBe(true);
    expect(isText(text("ünïcödé ✓"))).toBe(true);
    expect(isText(new Uint8Array([0x61, 0x00, 0x62]))).toBe(false);
    expect(isText(new Uint8Array([0xc3, 0x28]))).toBe(false);
  });
});

/**
 * A project this CLI wrote, on disk, so its own `scripts/skills.mjs` can be run
 * over it: the second writer of `skills.ts`.
 */
const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

async function written(spec: AgentSpec): Promise<string> {
  const parent = mkdtempSync(path.join(os.tmpdir(), "skills-spec-"));
  scratch.push(parent);
  const dir = path.join(parent, "project");
  await writeProject(dir, [...projectFiles(spec), ...copiedFiles(spec)]);
  return dir;
}

/** This repository's own, where the project's `agents` resolves from. */
const MODULES = fileURLToPath(new URL("../../node_modules", import.meta.url));

/** `node scripts/skills.mjs`, its exit status and what it said. */
function run(
  dir: string,
  ...args: string[]
): { status: number; output: string } {
  // The script imports core's parser from `agents`, as an installed project
  // has it.
  if (!existsSync(path.join(dir, "node_modules"))) {
    symlinkSync(MODULES, path.join(dir, "node_modules"));
  }
  try {
    const output = execFileSync(
      process.execPath,
      ["scripts/skills.mjs", ...args],
      { cwd: dir, encoding: "utf8", stdio: "pipe" }
    );
    return { status: 0, output };
  } catch (err) {
    const { status, stderr } = err as { status: number; stderr: string };
    return { status, output: stderr };
  }
}

describe("a project's scripts/skills.mjs", () => {
  it("finds skills.ts current as this CLI wrote it", async () => {
    for (const spec of [specs.maximal, specs.thinkBare, specs.multiWordCli]) {
      expect(run(await written(spec), "--check").status, spec.tenant).toBe(0);
    }
  });

  it("writes the skills.ts this CLI writes", async () => {
    const dir = await written(specs.maximal);
    const file = path.join(dir, names(specs.maximal.tenant).dir, "skills.ts");
    writeFileSync(file, "stale\n");
    expect(run(dir).status).toBe(0);
    expect(readFileSync(file, "utf8")).toBe(skillsTs(MAXIMAL_SKILLS.skills));
  });

  it("fails the check when a folder changed, naming the module", async () => {
    const dir = await written(specs.maximal);
    const { dir: agent } = names(specs.maximal.tenant);
    writeFileSync(
      path.join(dir, agent, ".agents/skills/cite-pages/notes.md"),
      "A note.\n"
    );
    const check = run(dir, "--check");
    expect(check.status).toBe(1);
    expect(check.output).toContain(path.join(agent, "skills.ts"));
    expect(check.output).toContain("npm run skills");
    expect(run(dir).status).toBe(0);
    expect(run(dir, "--check").status).toBe(0);
  });

  it("passes over what an OS leaves in a folder", async () => {
    const dir = await written(specs.maximal);
    const { dir: agent } = names(specs.maximal.tenant);
    writeFileSync(
      path.join(dir, agent, ".agents/skills/cite-pages/.DS_Store"),
      new Uint8Array([0, 1, 2])
    );
    expect(run(dir, "--check").status).toBe(0);
  });

  it("refuses a link, which would carry what it points at", async () => {
    const dir = await written(specs.maximal);
    const { dir: agent } = names(specs.maximal.tenant);
    symlinkSync(
      "../../../../../package.json",
      path.join(dir, agent, ".agents/skills/cite-pages/package.json")
    );
    const check = run(dir, "--check");
    expect(check.status).toBe(1);
    expect(check.output).toContain("is a link");
  });

  it("refuses each skill this CLI refuses, as core would at the start", async () => {
    // An update with `npx skills update` brings whatever upstream wrote, so
    // the script holds a skill to what `skillProblems` holds a fetched one to.
    const dir = await written(specs.maximal);
    const skills = path.join(dir, names(specs.maximal.tenant).dir, SKILLS);
    const frontmatter = (body: string) => ({
      "SKILL.md": `---\n${body}\n---\n`
    });
    const cases: Skill[] = [
      skill("cite", { "SKILL.md": skillMd("cite") }),
      skill("cite", { "SKILL.md": skillMd("other") }),
      skill("cite", { "notes.md": "no SKILL.md" }),
      skill("cite", { "SKILL.md": new Uint8Array([0xff, 0xfe]) }),
      skill("bad--name", { "SKILL.md": skillMd("bad--name") }),
      skill("cite", frontmatter("name: cite")),
      skill(
        "cite",
        frontmatter(`name: cite\ndescription: ${"a".repeat(1050)}`)
      ),
      skill("cite", frontmatter("name: cite\ndescription: [the page]")),
      skill("cite", frontmatter('name: cite\ndescription: "Cite: the page."')),
      skill("cite", {
        "SKILL.md": skillMd("cite"),
        "big.txt": new Uint8Array(8 * 1024 * 1024).fill(0x61)
      })
    ];
    for (const it of cases) {
      const folder = path.join(skills, it.name);
      for (const file of it.files) {
        mkdirSync(path.dirname(path.join(folder, file.path)), {
          recursive: true
        });
        writeFileSync(path.join(folder, file.path), file.bytes);
      }
      const refusedHere = skillProblems(it).length > 0;
      for (const args of [["--check"], []]) {
        const result = run(dir, ...args);
        expect(result.output.includes("would not start"), result.output).toBe(
          refusedHere
        );
        if (refusedHere) expect(result.status).toBe(1);
      }
      rmSync(folder, { recursive: true, force: true });
      expect(run(dir).status).toBe(0);
    }
  });

  it("leaves out what this CLI leaves out", () => {
    const set = /const LEFT_OUT = new Set\((\[[^\]]*\])\)/.exec(skillsMjs);
    expect(JSON.parse(set![1]!.replace(/,\s*\]$/, "]"))).toEqual([...LEFT_OUT]);
  });

  it("keeps a script's execute bit as the CLI copied it", async () => {
    const dir = await written(specs.maximal);
    const { dir: agent } = names(specs.maximal.tenant);
    const mode = (file: string) =>
      statSync(path.join(dir, agent, ".agents/skills/cite-pages", file)).mode &
      0o111;
    expect(mode("scripts/cite.sh")).not.toBe(0);
    expect(mode("codes.csv")).toBe(0);
  });
});

/** git as a fresh machine has it: no global or system config to change what it does. */
function git(cwd: string, ...args: string[]): string {
  return execFileSync(
    "git",
    [
      "-c",
      "user.name=spec",
      "-c",
      "user.email=spec@example.com",
      "-c",
      "commit.gpgsign=false",
      ...args
    ],
    {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
      env: {
        ...process.env,
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1"
      }
    }
  );
}

describe("a project's git rules", () => {
  it("commits every file of a skill, but what the script leaves out", async () => {
    // A file `skills.ts` holds and git leaves behind is a clone whose check
    // fails, and whose next `npm run skills` drops it from the agent.
    const dir = await written(specs.maximal);
    const skill = path.join(
      dir,
      names(specs.maximal.tenant).dir,
      SKILLS,
      "cite-pages"
    );
    const kept = [
      "example.log",
      ".env",
      "dist/bundle.js",
      "worker-configuration.d.ts"
    ];
    const dropped = [
      ".DS_Store",
      "Thumbs.db",
      "node_modules/x/index.js",
      "__pycache__/x.pyc"
    ];
    for (const file of [...kept, ...dropped]) {
      mkdirSync(path.dirname(path.join(skill, file)), { recursive: true });
      writeFileSync(path.join(skill, file), "x\n");
    }
    writeFileSync(path.join(dir, ".env"), "SECRET=x\n");
    git(dir, "init", "-q", "-b", "main");
    const added = git(dir, "add", "-A", "--dry-run")
      .split("\n")
      .map((line) => /^add '(.*)'$/.exec(line)?.[1])
      .filter((file) => file !== undefined);
    const at = path.relative(dir, skill);
    for (const file of kept) expect(added).toContain(`${at}/${file}`);
    for (const file of dropped) expect(added).not.toContain(`${at}/${file}`);
    expect(added).not.toContain(".env");
  });

  it("checks a project out as committed, whatever core.autocrlf says", async () => {
    // A CRLF `skills.ts` or `SKILL.md` in a checkout is a check that fails on
    // a skill nobody changed.
    const dir = await written(specs.maximal);
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", "-A");
    git(dir, "commit", "-qm", "project");
    const clone = path.join(path.dirname(dir), "clone");
    git(
      path.dirname(dir),
      "-c",
      "core.autocrlf=true",
      "clone",
      "-q",
      dir,
      clone
    );
    const agent = names(specs.maximal.tenant).dir;
    for (const file of [
      `${agent}/skills.ts`,
      `${agent}/${SKILLS}/cite-pages/SKILL.md`,
      `${agent}/${SKILLS}/cite-pages/codes.csv`,
      `${agent}/${SKILLS}/cite-pages/assets/logo.png`,
      "package.json"
    ]) {
      expect(readFileSync(path.join(clone, file)), file).toEqual(
        readFileSync(path.join(dir, file))
      );
    }
    expect(run(clone, "--check").status).toBe(0);
  });
});
