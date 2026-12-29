/**
 * The skills a blueprint names, fetched: each through the `skills` library, the
 * code `npx skills add` runs, into a staging folder that stands in for the
 * agent's own, and read back as the files its project will carry.
 *
 * So what a project starts with is what `npx skills add` would have written in
 * the agent's folder: the skill folders in `.agents/skills/`, and for each one
 * from a repository an entry in `skills-lock.json` with its commit, which
 * `npx skills update` reads there later. A skill from a folder on this machine
 * is copied with no entry: the lock would record a path on this machine that
 * no other clone can update from, so the project owns that copy instead.
 *
 * A GitHub source given no `ref` is fetched as `npx skills add` fetches one:
 * through skills.sh's copy, each file checked against GitHub's tree, and git
 * when that copy is not current. Given a `ref`, git clones it. Telemetry is
 * off.
 *
 * Every problem is collected, as the blueprint reader collects its own, and
 * nothing is kept unless all of them are fetched and core would start with
 * each.
 */
import { lstat, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { installSkills, resolveSource, type SkillSource } from "skills";
import type { SkillEntry } from "../agent/blueprint/schema";
import type { FetchedSkills } from "../agent/blueprint/to-spec";
import {
  LEFT_OUT,
  SKILLS_DIR,
  SKILLS_LOCK,
  definitionTooBig,
  skillProblems
} from "../agent/skills";
import type { McpServer, Skill, SkillFile } from "../agent/spec";
import type { Found } from "../shared/blueprint/read";
import * as say from "./messages";

export type Fetched =
  ({ ok: true } & FetchedSkills) | { ok: false; problems: Found[] };

/** What the Definition holds beside its skills, for its size. */
export interface Beside {
  soul: string;
  mcpServers: readonly McpServer[];
}

const at = (i: number, key?: keyof SkillEntry): Found["path"] => [
  "definition",
  "skills",
  i,
  ...(key === undefined ? [] : [key])
];

/** A `skills` diagnostic's code, or `undefined` for any other throw. */
const codeOf = (err: unknown): string | undefined => {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" && code.startsWith("SKILLS_")
    ? code
    : undefined;
};

/**
 * Fetch every entry into `staging`. `from` is the blueprint's folder, which a
 * folder path is read from.
 */
async function install(
  entries: readonly SkillEntry[],
  from: string,
  staging: string
): Promise<Found[]> {
  const problems: Found[] = [];
  // The entry each skill came from, to name it when another arrives at it.
  const owner = new Map<string, number>();
  for (const [i, entry] of entries.entries()) {
    const source = entry.source.trim();
    const ref = entry.ref?.trim();
    const where = { folder: path.resolve(from, source), ref };
    const fail = (err: unknown, key: keyof SkillEntry) => {
      const code = codeOf(err);
      // A `ref` on a folder, or one the repository does not have, is the
      // `ref`'s problem rather than the source's.
      const ofRef =
        ref !== undefined &&
        (code === "SKILLS_INVALID_OPTION_VALUE" ||
          code === "SKILLS_GIT_CLONE_FAILED");
      problems.push({
        path: at(i, ofRef ? "ref" : key),
        message: say.skillSourceProblem(
          code,
          err instanceof Error ? err.message : String(err),
          where
        )
      });
    };
    const named = entry.skill?.trim();
    // A skill an entry names is found even if marked internal, as
    // `skills add --skill` finds it; one it leaves to the source is not.
    const includeInternal = named !== undefined;
    let handle: SkillSource;
    try {
      handle = await resolveSource(source, {
        cwd: from,
        includeInternal,
        ...(ref === undefined ? {} : { ref })
      });
    } catch (err) {
      fail(err, "source");
      continue;
    }
    try {
      const held = handle.skills.map((skill) => skill.name);
      const wanted = named ?? (held.length === 1 ? held[0] : undefined);
      if (wanted === undefined) {
        problems.push({
          path: at(i, "source"),
          message: say.skillNotNamed(held)
        });
        continue;
      }
      let result;
      try {
        result = await installSkills(handle, {
          cwd: staging,
          skills: [wanted],
          agents: ["universal"],
          mode: "copy",
          lockfile: handle.source.type !== "local",
          includeInternal,
          telemetry: false,
          symlinks: "reject",
          duplicates: "error"
        });
      } catch (err) {
        const code = codeOf(err);
        if (
          code === "SKILLS_NO_MATCHING_SKILLS" ||
          code === "SKILLS_AMBIGUOUS_SKILL_SELECTOR"
        ) {
          problems.push({
            path: at(i, "skill"),
            message: say.skillNotThere(wanted, held)
          });
        } else {
          fail(err, "source");
        }
        continue;
      }
      const [failed] = result.failed;
      const [installed, ...more] = result.installed;
      if (installed !== undefined && more.length > 0) {
        problems.push({
          path: at(i, "skill"),
          message: say.skillNotOne(
            result.installed.map((skill) => path.basename(skill.path))
          )
        });
        continue;
      }
      if (failed !== undefined || installed === undefined) {
        problems.push({
          path: at(i),
          message: say.skillSourceProblem(
            failed?.code,
            failed?.message ?? "",
            where
          )
        });
        continue;
      }
      const name = path.basename(installed.path);
      const first = owner.get(name);
      if (first !== undefined) {
        problems.push({ path: at(i), message: say.skillTwice(name, first) });
        continue;
      }
      owner.set(name, i);
    } finally {
      await handle.dispose();
    }
  }
  // Only once every entry is in: a skill that did not arrive has nothing to be
  // checked, and one that did is checked against what it would start beside.
  if (problems.length > 0) return problems;
  for (const skill of await read(staging)) {
    for (const problem of skillProblems(skill)) {
      problems.push({
        path: at(owner.get(skill.name) ?? 0),
        message: say.skillRefused(skill.name, problem)
      });
    }
  }
  return problems;
}

/** Every file under `root`, by its `/`-separated path from there. */
async function filesIn(root: string, rel = ""): Promise<SkillFile[]> {
  const files: SkillFile[] = [];
  for (const name of await readdir(path.join(root, rel))) {
    if (LEFT_OUT.has(name)) continue;
    const relPath = rel === "" ? name : `${rel}/${name}`;
    const full = path.join(root, relPath);
    const info = await lstat(full);
    if (info.isDirectory()) {
      files.push(...(await filesIn(root, relPath)));
    } else if (info.isFile()) {
      files.push({
        path: relPath,
        bytes: new Uint8Array(await readFile(full)),
        executable: (info.mode & 0o111) !== 0
      });
    }
  }
  return files;
}

/** The skills the library left in `staging`. */
async function read(staging: string): Promise<Skill[]> {
  const dir = path.join(staging, SKILLS_DIR);
  const names = await readdir(dir).catch(() => [] as string[]);
  return Promise.all(
    names.sort().map(async (name) => ({
      name,
      files: await filesIn(path.join(dir, name))
    }))
  );
}

/**
 * Fetch the skills `entries` name, from the blueprint in `from`, or say every
 * reason not to.
 */
export async function fetchSkills(
  entries: readonly SkillEntry[],
  from: string,
  beside: Beside
): Promise<Fetched> {
  if (entries.length === 0) return { ok: true, skills: [] };
  const staging = await mkdtemp(
    path.join(os.tmpdir(), "dynamicagents-skills-")
  );
  try {
    const problems = await install(entries, from, staging);
    if (problems.length > 0) return { ok: false, problems };
    const skills = await read(staging);
    const tooBig = definitionTooBig(beside.soul, skills, beside.mcpServers);
    if (tooBig !== undefined) {
      return {
        ok: false,
        problems: [{ path: ["definition", "skills"], message: tooBig }]
      };
    }
    const lock = await readFile(path.join(staging, SKILLS_LOCK), "utf8").catch(
      () => undefined
    );
    return { ok: true, skills, ...(lock === undefined ? {} : { lock }) };
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
