import { execFileSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SkillEntry } from "../agent/blueprint/schema";
import { fetchSkills, type Fetched } from "./skills";

/**
 * Fetching what a blueprint's `definition.skills` names, through the `skills`
 * library, with no network: a folder beside the blueprint, and a git
 * repository reached by a `file://` URL, which the library clones as it clones
 * any other, its lock entry and commit included.
 */

let root: string;
let repo: string;
let commit: string;

const skillMd = (name: string, description = `Use it for ${name}.`) =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\n${name}.\n`;

function write(file: string, content: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();

beforeAll(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "fetch-skills-"));
  repo = path.join(root, "repo");
  write(path.join(repo, "skills/alpha/SKILL.md"), skillMd("alpha"));
  write(path.join(repo, "skills/alpha/references/notes.md"), "Notes.\n");
  write(path.join(repo, "skills/beta/SKILL.md"), skillMd("beta"));
  git("init", "-q", "-b", "main");
  git("add", "-A");
  git(
    "-c",
    "user.name=spec",
    "-c",
    "user.email=spec@example.com",
    "commit",
    "-qm",
    "skills"
  );
  commit = git("rev-parse", "HEAD");

  const blueprints = path.join(root, "blueprints");
  write(path.join(blueprints, "skills/gamma/SKILL.md"), skillMd("gamma"));
  write(path.join(blueprints, "skills/gamma/run.sh"), "#!/bin/sh\necho hi\n");
  chmodSync(path.join(blueprints, "skills/gamma/run.sh"), 0o755);
  write(path.join(blueprints, "skills/gamma/.DS_Store"), "\u0000\u0001");
  // A folder of skills, one of them marked internal, as `skills` reads it:
  // hidden from a source taken whole, found when named.
  write(path.join(blueprints, "pack/public/SKILL.md"), skillMd("public"));
  write(
    path.join(blueprints, "pack/internal-docs/SKILL.md"),
    `---\nname: internal-docs\ndescription: Use it for the docs.\nmetadata:\n  internal: "true"\n---\n\nDocs.\n`
  );
  // A skill the library takes and core refuses: a description past the
  // Agent Skills limit, which core's parser warns on.
  write(
    path.join(blueprints, "skills/delta/SKILL.md"),
    skillMd("delta", "a".repeat(1025))
  );
  write(path.join(blueprints, "skills/linked/SKILL.md"), skillMd("linked"));
  symlinkSync("../gamma/run.sh", path.join(blueprints, "skills/linked/run.sh"));
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

const fetch = (...entries: SkillEntry[]): Promise<Fetched> =>
  fetchSkills(entries, path.join(root, "blueprints"), {
    soul: "You answer.",
    mcpServers: []
  });

const url = () => `file://${repo}`;

/** Each problem as `path: message`, the way a spec compares them. */
const problems = (fetched: Fetched): string[] =>
  fetched.ok
    ? []
    : fetched.problems.map(
        (problem) => `${problem.path.join(".")}: ${problem.message}`
      );

describe("fetchSkills", () => {
  it("copies a folder beside the blueprint, its execute bits and all, with no lock", async () => {
    const fetched = await fetch({ source: "./skills/gamma" });
    expect(problems(fetched)).toEqual([]);
    if (!fetched.ok) return;
    expect(fetched.lock).toBeUndefined();
    const [gamma] = fetched.skills;
    expect(gamma?.name).toBe("gamma");
    expect(
      gamma?.files
        .map((file) => `${file.path}${file.executable ? " *" : ""}`)
        .sort()
    ).toEqual(["SKILL.md", "run.sh *"]);
  });

  it("finds an internal skill an entry names, and only then", async () => {
    // As `skills add ./pack` and `skills add ./pack --skill internal-docs`.
    const named = await fetch({ source: "./pack", skill: "internal-docs" });
    expect(problems(named)).toEqual([]);
    expect(named.ok && named.skills.map((skill) => skill.name)).toEqual([
      "internal-docs"
    ]);
    const whole = await fetch({ source: "./pack" });
    expect(problems(whole)).toEqual([]);
    expect(whole.ok && whole.skills.map((skill) => skill.name)).toEqual([
      "public"
    ]);
  });

  it("fetches one skill of a repository, and locks it at its commit", async () => {
    const fetched = await fetch({ source: url(), skill: "alpha" });
    expect(problems(fetched)).toEqual([]);
    if (!fetched.ok) return;
    expect(fetched.skills.map((skill) => skill.name)).toEqual(["alpha"]);
    expect(fetched.skills[0]!.files.map((file) => file.path).sort()).toEqual([
      "SKILL.md",
      "references/notes.md"
    ]);
    const lock = JSON.parse(fetched.lock!) as {
      skills: Record<string, Record<string, string>>;
    };
    expect(Object.keys(lock.skills)).toEqual(["alpha"]);
    expect(lock.skills.alpha).toMatchObject({
      commit,
      source: url(),
      sourceType: "git",
      skillPath: "skills/alpha/SKILL.md"
    });
  });

  it("takes both kinds together, the lock holding only the fetched one", async () => {
    const fetched = await fetch(
      { source: "./skills/gamma" },
      { source: url(), skill: "beta", ref: "main" }
    );
    expect(problems(fetched)).toEqual([]);
    if (!fetched.ok) return;
    expect(fetched.skills.map((skill) => skill.name)).toEqual([
      "beta",
      "gamma"
    ]);
    const lock = JSON.parse(fetched.lock!) as {
      skills: Record<string, Record<string, string>>;
    };
    expect(Object.keys(lock.skills)).toEqual(["beta"]);
    expect(lock.skills.beta).toMatchObject({ ref: "main", commit });
  });

  it("says every problem, each at the field to fix", async () => {
    const fetched = await fetch(
      { source: "./skills/nowhere" },
      { source: url() },
      { source: url(), skill: "zeta" },
      { source: "./skills/gamma", ref: "main" },
      { source: url(), skill: "alpha", ref: "no-such-branch" }
    );
    expect(problems(fetched)).toEqual([
      `definition.skills.0.source: No folder at \`${path.join(root, "blueprints/skills/nowhere")}\`. A path is read from the blueprint's own folder.`,
      "definition.skills.1.source: It holds `alpha` and `beta`. Name one in `skill`, and add an entry for each other one you want.",
      "definition.skills.2.skill: No skill named `zeta` there. It holds `alpha` and `beta`.",
      "definition.skills.3.ref: A folder has no `ref`: it is for a repository. Remove it.",
      expect.stringMatching(
        /^definition\.skills\.4\.ref: Could not fetch it at `no-such-branch`/
      )
    ]);
  });

  it("refuses two entries that are one skill", async () => {
    const fetched = await fetch(
      { source: url(), skill: "alpha" },
      { source: url(), skill: "alpha", ref: "main" }
    );
    expect(problems(fetched)).toEqual([
      "definition.skills.1: This is `alpha` again, which `definition.skills[0]` already is. List each skill once."
    ]);
  });

  it("refuses a skill core would not start with, saying why", async () => {
    const fetched = await fetch({ source: "./skills/delta" });
    expect(problems(fetched)).toHaveLength(1);
    expect(problems(fetched)[0]).toMatch(
      /^definition\.skills\.0: `delta` would not start: its `SKILL\.md`: /
    );
  });

  it("refuses a skill holding a link, which would carry what it points at", async () => {
    const fetched = await fetch({ source: "./skills/linked" });
    expect(fetched.ok).toBe(false);
  });

  it("fetches nothing for no entries", async () => {
    expect(await fetch()).toEqual({ ok: true, skills: [] });
  });
});
