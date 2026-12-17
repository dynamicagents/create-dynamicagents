/**
 * Writes each agent's `skills.ts` from the skill folders in its
 * `.agents/skills/`: `npm run skills`. With `--check` it writes nothing and
 * fails naming each one that no longer matches, which `npm run check` runs.
 *
 * A Worker cannot read a folder, so the skills an agent starts with reach its
 * Definition as data. The folders are what to edit, by hand or with the
 * `skills` CLI in the agent's folder (AGENTS.md has the commands), and this is
 * the step after either. A skill core would not start the agent with is
 * refused here, naming why, rather than when the agent starts.
 *
 * The same in every generated project.
 */
import { lstat, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  parseSkill,
  parseSkillName,
  parseSkillResourcePath
} from "agents/skills";

const AGENTS = "src/agents";
const SKILLS_DIR = ".agents/skills";

/** What an editor, an OS or a run of a script leaves in a folder. */
const LEFT_OUT = new Set([
  ".DS_Store",
  "Thumbs.db",
  ".git",
  "__pycache__",
  "node_modules"
]);

/**
 * Core's limits on a Definition: a skill file in a stored row beside a little
 * overhead, and the whole in the RPC a session reads it in.
 */
const FILE_MAX_BYTES = 8 * 1024 * 1024 - 4 * 1024;
const DEFINITION_MAX_BYTES = 32 * 1024 * 1024;

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/** By UTF-8 bytes, the order the `skills` CLI hashes a folder in. */
const byBytes = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b));

/** Text is UTF-8 with no NUL in it; core takes anything else as base64. */
function isText(bytes) {
  if (bytes.includes(0)) return false;
  try {
    utf8.decode(bytes);
    return true;
  } catch {
    return false;
  }
}

async function entries(dir) {
  try {
    return await readdir(dir);
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

/** Every file under `root`, by its path from there. */
async function filesIn(root, rel = "") {
  const found = [];
  for (const name of await entries(path.join(root, rel))) {
    if (LEFT_OUT.has(name)) continue;
    const at = rel === "" ? name : `${rel}/${name}`;
    const info = await lstat(path.join(root, at));
    if (info.isSymbolicLink()) {
      throw new Error(
        `${path.join(root, at)} is a link: a skill's folder holds its files, so copy it in.`
      );
    }
    if (info.isDirectory()) found.push(...(await filesIn(root, at)));
    else found.push(at);
  }
  return found;
}

/** An agent's skills, as core's Definition takes them. */
async function skillsOf(agentDir) {
  const dir = path.join(agentDir, SKILLS_DIR);
  const skills = [];
  for (const name of (await entries(dir)).sort(byBytes)) {
    if (LEFT_OUT.has(name)) continue;
    const root = path.join(dir, name);
    const info = await lstat(root);
    if (info.isSymbolicLink()) {
      throw new Error(`${root} is a link: copy the skill's folder in.`);
    }
    if (!info.isDirectory()) continue;
    const files = [];
    for (const file of (await filesIn(root)).sort(byBytes)) {
      const bytes = await readFile(path.join(root, file));
      files.push(
        isText(bytes)
          ? { path: file, content: utf8.decode(bytes) }
          : {
              path: file,
              content: Buffer.from(bytes).toString("base64"),
              encoding: "base64"
            }
      );
    }
    skills.push({ name, files });
  }
  return skills;
}

/**
 * Why core would not start the agent with `skill`, through the `agents/skills`
 * parser it checks a Definition with: what it fails and what it warns about
 * alike, since core refuses both.
 */
function problemsOf(skill) {
  const problems = [];
  const name = parseSkillName(skill.name);
  if (!name.ok) problems.push(name.error.message);
  const markdown = skill.files.find((file) => file.path === "SKILL.md");
  if (markdown === undefined) {
    problems.push("it has no `SKILL.md`.");
  } else if (markdown.encoding === "base64") {
    problems.push("its `SKILL.md` is not UTF-8 text.");
  } else if (name.ok) {
    const parsed = parseSkill(markdown.content, { directory: skill.name });
    if (!parsed.ok) {
      problems.push(`its \`SKILL.md\`: ${parsed.error.message}`);
    } else if (parsed.warnings.length > 0) {
      problems.push(
        `its \`SKILL.md\`: ${parsed.warnings.map((w) => w.message).join(" ")}`
      );
    }
  }
  for (const file of skill.files) {
    if (file.path !== "SKILL.md") {
      const resource = parseSkillResourcePath(file.path);
      if (!resource.ok) {
        problems.push(`\`${file.path}\`: ${resource.error.message}`);
      }
    }
    if (Buffer.byteLength(file.content) > FILE_MAX_BYTES) {
      problems.push(
        `\`${file.path}\` is larger than the 8 MiB core stores a skill file in.`
      );
    }
  }
  return problems;
}

const moduleOf = (skills) =>
  [
    "// Written by `npm run skills` from the folders in `.agents/skills/` beside",
    "// this file, which are what to edit: see AGENTS.md. `npm run check` fails",
    "// when this no longer matches them.",
    'import type { DefinitionSkill } from "@dynamicagents/agents-core";',
    "",
    `export const SKILLS: DefinitionSkill[] = ${JSON.stringify(skills, null, 2)};`,
    ""
  ].join("\n");

const check = process.argv.includes("--check");
const stale = [];
const refused = [];
for (const agent of (await entries(AGENTS)).sort(byBytes)) {
  const dir = path.join(AGENTS, agent);
  if (!(await lstat(dir)).isDirectory()) continue;
  const skills = await skillsOf(dir);
  const problems = skills.flatMap((skill) =>
    problemsOf(skill).map(
      (problem) =>
        `${path.join(dir, SKILLS_DIR, skill.name)} would not start: ${problem}`
    )
  );
  if (Buffer.byteLength(JSON.stringify(skills)) > DEFINITION_MAX_BYTES) {
    problems.push(
      `${path.join(dir, SKILLS_DIR)}: together, its skills are more than the 32 MiB core reads a Definition in.`
    );
  }
  if (problems.length > 0) {
    refused.push(...problems);
    continue;
  }
  const file = path.join(dir, "skills.ts");
  const wanted = moduleOf(skills);
  const written = await readFile(file, "utf8").catch(() => undefined);
  if (written === wanted) continue;
  if (check) {
    stale.push(file);
  } else {
    await writeFile(file, wanted);
    console.log(`Wrote ${file}`);
  }
}
for (const problem of refused) console.error(problem);
if (stale.length > 0) {
  console.error(
    `${stale.join(", ")} no longer ${stale.length === 1 ? "matches its" : "match their"} ${SKILLS_DIR}: run \`npm run skills\`.`
  );
}
if (refused.length > 0 || stale.length > 0) process.exit(1);
