/**
 * A skill as a generated project carries it, and as core's Definition takes it.
 *
 * A project keeps each skill its agent starts with as a folder in the agent's
 * `.agents/skills/`, and those fetched from a repository in a
 * `skills-lock.json` beside it: the layout the `skills` CLI reads, so
 * `npx skills update` run in the agent's folder updates them. A Worker cannot
 * read a folder, so `skills.ts` beside them holds the same files as data, which
 * the project's `scripts/skills.mjs` writes (`npm run skills`) and its
 * `npm run check` holds current.
 *
 * This writes the first `skills.ts` exactly as that script does, and
 * `./skills.spec.ts` holds them to the same bytes by running the script over a
 * project this wrote.
 */
import {
  parseSkill,
  parseSkillName,
  parseSkillResourcePath
} from "agents/skills";
import type { McpServer, Skill } from "./spec";

/** An agent's skills, from its folder: the `skills` CLI's `universal` target. */
export const SKILLS_DIR = ".agents/skills";

/**
 * What an editor, an OS or a run of a script leaves in a skill's folder, which
 * is not the skill's: never copied, embedded or committed. The generated
 * `scripts/skills.mjs` and `.gitignore` skip the same names, and
 * `./skills.spec.ts` holds them to this.
 */
export const LEFT_OUT: ReadonlySet<string> = new Set([
  ".DS_Store",
  "Thumbs.db",
  ".git",
  "__pycache__",
  "node_modules"
]);

/** The `skills` CLI's lock, in the folder it treats as the project. */
export const SKILLS_LOCK = "skills-lock.json";

/** The one file every skill has. */
const SKILL_MD = "SKILL.md";

/**
 * Core's limits on a Definition (its `agent/definition.ts`): a skill file in a
 * stored row beside a little overhead, and the whole in the RPC a session reads
 * it in. Over either, core refuses to start the agent.
 */
const FILE_MAX_BYTES = 8 * 1024 * 1024 - 4 * 1024;
const DEFINITION_MAX_BYTES = 32 * 1024 * 1024;

/** One file as core's `SkillFile` holds it: text, or base64. */
export interface DefinitionSkillFile {
  path: string;
  content: string;
  encoding?: "base64";
}

/** A skill as core's `DefinitionSkill` holds it. */
export interface DefinitionSkill {
  name: string;
  files: DefinitionSkillFile[];
}

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/**
 * Whether a file is text: UTF-8 with no NUL in it. Anything else goes to core
 * as base64, which a harness decodes back to the same bytes.
 */
export function isText(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    utf8.decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/** By UTF-8 bytes, the order the `skills` CLI hashes a folder in. */
const byBytes = (a: string, b: string): number =>
  Buffer.compare(Buffer.from(a), Buffer.from(b));

/** The skills as core's Definition takes them, each folder's files in order. */
export const definitionSkills = (skills: readonly Skill[]): DefinitionSkill[] =>
  [...skills]
    .sort((a, b) => byBytes(a.name, b.name))
    .map((skill) => ({
      name: skill.name,
      files: [...skill.files]
        .sort((a, b) => byBytes(a.path, b.path))
        .map((file) =>
          isText(file.bytes)
            ? { path: file.path, content: utf8.decode(file.bytes) }
            : {
                path: file.path,
                content: Buffer.from(file.bytes).toString("base64"),
                encoding: "base64" as const
              }
        )
    }));

/**
 * `<agent>/skills.ts`, as `scripts/skills.mjs` writes it. JSON rather than a
 * layout of its own: nobody edits it, its folders are what to read, and
 * `JSON.stringify` lays it out the same here as in the script. Prettier
 * leaves it alone (`.prettierignore`), since it would rewrite the quotes.
 */
export const skillsTs = (skills: readonly Skill[]): string =>
  [
    "// Written by `npm run skills` from the folders in `.agents/skills/` beside",
    "// this file, which are what to edit: see AGENTS.md. `npm run check` fails",
    "// when this no longer matches them.",
    'import type { DefinitionSkill } from "@dynamicagents/agents-core";',
    "",
    `export const SKILLS: DefinitionSkill[] = ${JSON.stringify(definitionSkills(skills), null, 2)};`,
    ""
  ].join("\n");

const bytes = (text: string): number => Buffer.byteLength(text, "utf8");

/**
 * Why core would refuse `skill`, each problem as the end of a sentence that
 * names it (`src/cli/messages.ts`'s `skillRefused`): core's
 * `skillProblem` and its size check, through the same `agents/skills` parser at
 * the version a project installs, so a skill this accepts is one its agent
 * starts with.
 */
export function skillProblems(skill: Skill): string[] {
  const problems: string[] = [];
  const name = parseSkillName(skill.name);
  if (!name.ok) problems.push(name.error.message);
  const [definition] = definitionSkills([skill]);
  const markdown = definition!.files.find((file) => file.path === SKILL_MD);
  if (markdown === undefined) {
    problems.push(`it has no \`${SKILL_MD}\`.`);
  } else if (markdown.encoding === "base64") {
    problems.push(`its \`${SKILL_MD}\` is not UTF-8 text.`);
  } else if (name.ok) {
    const parsed = parseSkill(markdown.content, { directory: skill.name });
    if (!parsed.ok) {
      problems.push(`its \`${SKILL_MD}\`: ${parsed.error.message}`);
    } else if (parsed.warnings.length > 0) {
      // Core refuses a skill the parser warns about, as it does one it fails.
      problems.push(
        `its \`${SKILL_MD}\`: ${parsed.warnings.map((w) => w.message).join(" ")}`
      );
    }
  }
  for (const file of definition!.files) {
    if (file.path !== SKILL_MD) {
      const path = parseSkillResourcePath(file.path);
      if (!path.ok) problems.push(`\`${file.path}\`: ${path.error.message}`);
    }
    if (bytes(file.content) > FILE_MAX_BYTES) {
      problems.push(
        `\`${file.path}\` is larger than the 8 MiB core stores a skill file in.`
      );
    }
  }
  return problems;
}

/**
 * Why the Definition as a whole is more than core starts an agent with, or
 * `undefined`. Its skills are nearly all of it.
 */
export function definitionTooBig(
  soul: string,
  skills: readonly Skill[],
  mcpServers: readonly McpServer[]
): string | undefined {
  const size = bytes(
    JSON.stringify({ soul, skills: definitionSkills(skills), mcpServers })
  );
  return size > DEFINITION_MAX_BYTES
    ? "Together, the skills are more than the 32 MiB core reads a Definition in."
    : undefined;
}
