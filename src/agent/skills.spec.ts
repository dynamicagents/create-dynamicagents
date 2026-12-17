import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { writeProject } from "../cli/write";
import { copiedFiles, projectFiles } from "./files";
import { MAXIMAL_SKILLS, specs } from "./fixtures";
import { names } from "./names";
import {
  definitionSkills,
  definitionTooBig,
  isText,
  skillProblems,
  skillsTs
} from "./skills";
import type { AgentSpec, Skill } from "./spec";

/**
 * A skill as a project carries it and as core takes it: the checks core runs
 * before it starts an agent, and the layout of `skills.ts` that this CLI and
 * the project's own `scripts/skills.mjs` both write.
 */

const text = (value: string): Uint8Array => new TextEncoder().encode(value);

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

/** `node scripts/skills.mjs`, its exit status and what it said. */
function run(
  dir: string,
  ...args: string[]
): { status: number; output: string } {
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
