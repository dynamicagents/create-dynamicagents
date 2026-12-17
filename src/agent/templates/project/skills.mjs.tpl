/**
 * Writes each agent's `skills.ts` from the skill folders in its
 * `.agents/skills/`: `npm run skills`. With `--check` it writes nothing and
 * fails naming each one that no longer matches, which `npm run check` runs.
 *
 * A Worker cannot read a folder, so the skills an agent starts with reach its
 * Definition as data. The folders are what to edit, by hand or with the
 * `skills` CLI in the agent's folder (AGENTS.md has the commands), and this is
 * the step after either.
 *
 * The same in every generated project.
 */
import { lstat, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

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
for (const agent of (await entries(AGENTS)).sort(byBytes)) {
  const dir = path.join(AGENTS, agent);
  if (!(await lstat(dir)).isDirectory()) continue;
  const file = path.join(dir, "skills.ts");
  const wanted = moduleOf(await skillsOf(dir));
  const written = await readFile(file, "utf8").catch(() => undefined);
  if (written === wanted) continue;
  if (check) {
    stale.push(file);
  } else {
    await writeFile(file, wanted);
    console.log(`Wrote ${file}`);
  }
}
if (stale.length > 0) {
  console.error(
    `${stale.join(", ")} no longer ${stale.length === 1 ? "matches its" : "match their"} ${SKILLS_DIR}: run \`npm run skills\`.`
  );
  process.exit(1);
}
