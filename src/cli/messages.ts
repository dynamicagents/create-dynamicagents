/** What `npm create dynamicagents` prints. Pure, so the spec needs no process. */
import path from "node:path";
import { SKILLS_DIR } from "@/agent/skills";
import type { BlueprintKind } from "@/shared/blueprint/kinds";
import { formatProblem, type Problem } from "@/shared/blueprint/read";
import { starterFile } from "@/shared/blueprint/starter";
import type { ProjectFile } from "@/shared/project";
// Types only: what this knows about a flag is what it says about one, and the
// keys it has to say it about.
import type { OPTIONS, Trouble } from "./args";
import {
  KINDS,
  READY,
  type Offer,
  type PlannedKind,
  type ReadyKind
} from "./kinds";

/** What a run creates, as its command names it: the kind, and what it runs on. */
export interface Creates {
  kind: BlueprintKind;
  on: string;
}

export const WEBSITE = "https://dynamicagents.dev";

export const title = (version: string): string =>
  `Dynamic Agents · create-dynamicagents v${version}`;

export const question = "What would you like to build?";

export const workInProgress = (kind: PlannedKind): string =>
  `${kind.label} scaffolding is a work in progress. Follow updates at ${WEBSITE}`;

export const nothingBuilt = "Nothing was built.";

const width = Math.max(...KINDS.map((kind) => kind.value.length));
const choices = (): string =>
  KINDS.map((kind) => `  ${kind.value.padEnd(width)}  ${kind.hint}`).join("\n");

// --- the command line -------------------------------------------------------

/** How somebody reaches this, which is never the bin's own name. */
const COMMAND = "npm create dynamicagents@latest";

/**
 * Everybody hits this once: `npm create x agent think --blueprint y` keeps the
 * flags for npm, and the answers never arrive. So it is under every command
 * this prints.
 */
const DASH_NOTE =
  "The `--` is npm's, not ours: without it npm keeps the flags for itself.";

/** One documented flag: `./args.ts` takes it, this prints it. */
export interface Flag {
  /** Its key in `OPTIONS`, which is what the parse answers with. */
  key: keyof typeof OPTIONS;
  /** How it is typed, as the help spells it. */
  spelled: string;
  /** What it answers, short enough to sit in one column inside the width. */
  answers: string;
}

/**
 * Every flag, in the order the help lists them.
 *
 * **A flag arrives whole**: the entry in `OPTIONS`, a line here, and a row in
 * `README.md`. `messages.spec.ts` holds all three together — a flag the parse
 * takes and nothing documents is as good as missing, and one documented and not
 * taken is an error on somebody's first run.
 */
export const FLAGS: readonly Flag[] = [
  {
    key: "init-blueprint",
    spelled: "--init-blueprint",
    answers: "write a starter to fill in, here or in --dir, and stop"
  },
  {
    key: "blueprint",
    spelled: "--blueprint <file>",
    answers: "the blueprint to create from, which says what to build"
  },
  {
    key: "dir",
    spelled: "--dir <path>",
    answers: "where to write it, if not a directory named for it"
  },
  { key: "yes", spelled: "--yes", answers: "do not ask for confirmation" },
  {
    key: "dry-run",
    spelled: "--dry-run",
    answers: "check the blueprint, print what would be written"
  },
  { key: "help", spelled: "--help, -h", answers: "what you are reading" },
  {
    key: "version",
    spelled: "--version, -v",
    answers: "the version that would run"
  }
];

const flagColumn = Math.max(...FLAGS.map((flag) => flag.spelled.length));

/** The flags, one per line, padded into a column inside the print width. */
const listed = (): string =>
  FLAGS.map(
    (flag) => `  ${flag.spelled.padEnd(flagColumn)}  ${flag.answers}`
  ).join("\n");

/** A kind's offers, one per line, as the help and the refusals list them. */
const offered = (offers: readonly Offer[]): string => {
  const column = Math.max(...offers.map((offer) => offer.value.length));
  return offers
    .map((offer) => `  ${offer.value.padEnd(column)}  ${offer.hint}`)
    .join("\n");
};

/** What every kind runs on, each list under its heading. */
const everyOffer = (): string =>
  READY.map((kind) =>
    [kind.runsOn.heading, offered(kind.offers)].join("\n")
  ).join("\n\n");

/**
 * The three commands of the process, generate, fill, create, with every answer
 * on them: an agent's, which a gate's differ from in the first one's two words.
 * Each line fits inside the print width.
 */
const generateFillCreate = (indent: string): string =>
  [
    `${indent}${COMMAND} agent <harness> -- --init-blueprint`,
    `${indent}  # fill in agent.<harness>.blueprint.jsonc, by hand or with an agent`,
    `${indent}${COMMAND} -- \\`,
    `${indent}  --blueprint agent.<harness>.blueprint.jsonc --yes`
  ].join("\n");

/**
 * `--help`.
 *
 * Printed plain, before anything else, so it reads the same in a terminal and
 * in a pipe: the two ways in, what it can build, and every flag — all of it
 * from the data the parse and the menus are built from, so there is nothing
 * here to fall behind.
 */
export const help = (version: string): string =>
  [
    title(version),
    "",
    "Create gates, leaders and agents on Dynamic Agents.",
    "",
    "Usage",
    `  ${COMMAND}`,
    "      Ask what to build, what it runs on, and for its blueprint.",
    "",
    generateFillCreate("  "),
    "      An agent is created from a blueprint: a .jsonc file saying what",
    "      it is. Write a starter, fill it in, then create from it. Add",
    "      --dry-run to check a blueprint without writing anything.",
    "      A gate is created the same way, from `gate <adapter>`.",
    "",
    "What it can build",
    choices(),
    "",
    everyOffer(),
    "",
    "Flags",
    listed(),
    "",
    DASH_NOTE
  ].join("\n");

/** Without a TTY there is no menu, so every answer has to be an argument. */
export const noTerminal = (): string =>
  [
    "No terminal to ask in, so name the blueprint to create from. To write a",
    "starter for one, name what to build and what it runs on:",
    "",
    choices(),
    "",
    everyOffer(),
    "",
    generateFillCreate(""),
    "",
    "A gate is created the same way, from `gate <adapter>`.",
    "",
    "Flags",
    listed(),
    "",
    DASH_NOTE
  ].join("\n");

/**
 * A command line this could not read.
 *
 * It says what happened and nothing else: a mistyped flag in a terminal used to
 * be told there was no terminal, because the only usage message in the package
 * opened with that sentence.
 */
export const badArgument = (trouble: Trouble): string =>
  [
    "unknown" in trouble
      ? unknownFlags(trouble.unknown)
      : "beside" in trouble
        ? notBesideInit(trouble.beside)
        : trouble.message,
    "",
    "Flags",
    listed(),
    "",
    DASH_NOTE
  ].join("\n");

const notBesideInit = (flags: readonly string[]): string =>
  `\`--init-blueprint\` writes a starter and stops, so it takes no ${flags.map((flag) => `\`${flag}\``).join(" or ")}. Write the starter, fill it in, then create from it with \`--blueprint\`.`;

const unknownFlags = (flags: readonly string[]): string => {
  const quoted = flags.map((flag) => `\`${flag}\``).join(", ");
  return flags.length === 1
    ? `${quoted} is not a flag this takes.`
    : `${quoted} are not flags this takes.`;
};

export const unknownKind = (arg: string): string =>
  [`"${arg}" is not something to build. Name one of:`, "", choices()].join(
    "\n"
  );

export const unknownOffer = (kind: ReadyKind, arg: string): string =>
  [
    `"${arg}" is not ${kind.runsOn.oneOf}. Name one of:`,
    "",
    offered(kind.offers)
  ].join("\n");

// --- the questions ----------------------------------------------------------

export const askBlueprint = "Where is its blueprint?";

export const blueprintPlaceholder = "empty writes a starter here";

/**
 * Above the blueprint question, in lines rather than one sentence, because
 * what prints it prefixes each line with clack's guide and wraps nothing.
 */
export const blueprintHelp = (kind: ReadyKind): string =>
  [
    `${kind.blueprint} Leave this empty and a starter is written here, with`,
    "every field explained, for you or an agent to fill in."
  ].join("\n");

/** The same, in a dry run, which writes nothing: a starter included. */
export const blueprintHelpDryRun = (kind: ReadyKind): string =>
  [
    `${kind.blueprint} A dry run writes nothing, so name one for it to check.`,
    "Without `--dry-run`, an empty answer writes a starter to fill in."
  ].join("\n");

export const dryRunNeedsBlueprint =
  "A dry run writes nothing, so it needs a blueprint to check.";

export const confirmWrite = "Write it?";

// --- the blueprint ----------------------------------------------------------

/**
 * A path as one shell word, for a command somebody, or an agent, copies: as it
 * is when nothing in it is special to a shell, and quoted otherwise, in the
 * quotes the shell it was typed in reads.
 */
export const shellWord = (
  value: string,
  platform: NodeJS.Platform = process.platform
): string => {
  if (/^[\w@%+=:,./\\-]+$/.test(value)) return value;
  return platform === "win32"
    ? `"${value}"`
    : `'${value.replace(/'/g, "'\\''")}'`;
};

/**
 * The create command for a blueprint at `file`, as the next step says it: the
 * file says what it creates, so the command does not. Two lines a shell takes
 * as one, since a note box wraps a long line mid-argument.
 */
const createFrom = (file: string): string =>
  [`  ${COMMAND} -- \\`, `    --blueprint ${file}`].join("\n");

/**
 * The command that writes a starter to fill in. What it runs on is left open
 * where nobody has said it yet, and there is one for each kind where nobody has
 * said that.
 */
const writeStarter = ({ kind, on }: Partial<Creates>): string =>
  READY.filter(({ value }) => kind === undefined || value === kind)
    .map(
      ({ value, runsOn }) =>
        `  ${COMMAND} ${value} ${on ?? `<${runsOn.key}>`} -- --init-blueprint`
    )
    .join("\n");

/** No blueprint, and nobody to ask for one. */
export const noBlueprint = (creates: Creates): string =>
  [
    `Name the blueprint to create the ${creates.kind} from:`,
    "",
    createFrom("<file>"),
    "",
    "or write a starter to fill in first:",
    "",
    writeStarter(creates),
    "",
    DASH_NOTE
  ].join("\n");

/** `known` is what the command said it creates, before the file could. */
export const blueprintNotFound = (
  file: string,
  known: Partial<Creates>
): string =>
  [
    `\`${file}\` does not exist. Write a starter, fill it in, and run this again:`,
    "",
    writeStarter(known)
  ].join("\n");

/**
 * A blueprint that does not say its kind, or what it runs on, where the command
 * left that to it. `value` is what the file has there.
 */
export const notNamed = (
  value: unknown,
  what: string,
  values: readonly string[]
): string => {
  const named = typeof value === "string" ? value : JSON.stringify(value);
  const problem =
    value === undefined
      ? "Missing, and the command does not say it either."
      : `\`${named}\` is not ${what}.`;
  return `${problem} Name one of: ${values.map((one) => `\`${one}\``).join(", ")}.`;
};

export const cannotReadBlueprint = (file: string, problem: string): string =>
  [`\`${file}\` cannot be read:`, "", `  ${problem}`].join("\n");

/**
 * Every problem a blueprint has, each with its place in the file, so a person
 * or an agent fixes all of them before running this again.
 */
export const blueprintProblems = (
  file: string,
  problems: readonly Problem[]
): string =>
  [
    `\`${file}\` is not ready yet:`,
    "",
    ...problems.map((problem) => `  ${formatProblem(file, problem)}`),
    "",
    "Fix each one, then run this again. Add --dry-run to check it without writing anything."
  ].join("\n");

// --- the skills a blueprint names -----------------------------------------

export const fetchingSkills = (count: number): string =>
  `Fetching ${count === 1 ? "its skill" : `its ${count} skills`}`;

export const fetchedSkills = (count: number): string =>
  count === 1 ? "Fetched its skill" : `Fetched its ${count} skills`;

/** A message's first line: some carry a list of fixes for their own CLI. */
const firstLine = (message: string): string => message.split("\n")[0]!.trim();

/** Names as a reader lists them: `a`, `b` and `c`. */
const nameList = (names: readonly string[]): string => {
  const quoted = names.map((name) => `\`${name}\``);
  return quoted.length < 2
    ? (quoted[0] ?? "nothing")
    : `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
};

/** Why a source could not be fetched, by the `skills` library's code. */
export const skillSourceProblem = (
  code: string | undefined,
  message: string,
  at: { folder: string; ref?: string }
): string => {
  switch (code) {
    case "SKILLS_LOCAL_PATH_NOT_FOUND":
      return `No folder at \`${at.folder}\`. A path is read from the blueprint's own folder.`;
    case "SKILLS_GIT_AUTH_FAILED":
    case "SKILLS_GIT_SAML_SSO_BLOCKED":
      return "Cannot read this repository: it does not exist, or it is private and neither git, `gh` nor SSH here can reach it.";
    case "SKILLS_GIT_CLONE_FAILED":
      return at.ref === undefined
        ? `Could not fetch it: ${firstLine(message)}`
        : `Could not fetch it at \`${at.ref}\`, which may not be a branch, tag or commit there: ${firstLine(message)}`;
    case "SKILLS_NO_VALID_SKILLS":
      return "No skill there: no folder in it holds a `SKILL.md` the `skills` CLI reads.";
    case "SKILLS_INVALID_OPTION_VALUE":
      return at.ref === undefined
        ? firstLine(message)
        : "A folder has no `ref`: it is for a repository. Remove it.";
    default:
      return firstLine(message);
  }
};

/** The source holds several skills, and the entry named none. */
export const skillNotNamed = (names: readonly string[]): string =>
  `It holds ${nameList(names)}. Name one in \`skill\`, and add an entry for each other one you want.`;

/** The entry named a skill the source does not hold. */
export const skillNotThere = (
  skill: string,
  names: readonly string[]
): string => `No skill named \`${skill}\` there. It holds ${nameList(names)}.`;

/** An entry the library took as more than one skill. */
export const skillNotOne = (names: readonly string[]): string =>
  `It installed ${nameList(names)}: an entry is one skill. Name one, and add an entry for each other one you want.`;

/** Two entries arrived at one skill. */
export const skillTwice = (name: string, first: number): string =>
  `This is \`${name}\` again, which \`definition.skills[${first}]\` already is. List each skill once.`;

/** A fetched skill core would refuse, said with what core would say. */
export const skillRefused = (name: string, problem: string): string =>
  `\`${name}\` would not start: ${problem}`;

/** The starter was written: what to do with it. */
export const starterWritten = (file: string, creates: Creates): string =>
  [
    `Wrote a starter blueprint to \`${file}\`.`,
    "",
    'Replace every "TODO:" in it, by hand or with a coding agent: the comment',
    `above each field says what it takes. Then create the ${creates.kind} from it:`,
    "",
    createFrom(shellWord(file))
  ].join("\n");

/** The last line once a starter is written: the project comes later. */
export const starterOutro = "Fill it in, then run that.";

export const cannotWriteStarter = (file: string, problem: string): string =>
  [`A starter cannot be written to \`${file}\`:`, "", `  ${problem}`].join(
    "\n"
  );

export const starterExists = (file: string): string =>
  `\`${file}\` already exists, and a starter never overwrites one. Fill that one in, or name another folder.`;

/** Where a starter goes in `dir`. */
export const starterPath = (dir: string, { kind, on }: Creates): string =>
  path.join(dir, starterFile(kind, on));

// --- what it would write ----------------------------------------------------

/**
 * The tree, as the confirmation screen shows it: one line per directory, with
 * what is in it, rather than one line per file. A reader is deciding whether to
 * continue, not auditing.
 */
export function tree(dir: string, files: readonly ProjectFile[]): string {
  const top = files
    .filter((file) => !file.path.includes("/"))
    .map((file) => file.path);
  const dirs = new Map<string, number>();
  for (const file of files) {
    const at = file.path.lastIndexOf("/");
    if (at === -1) continue;
    const parent = skillFolder(file.path) ?? file.path.slice(0, at);
    dirs.set(parent, (dirs.get(parent) ?? 0) + 1);
  }
  const lines = [`${dir}/`];
  for (const [parent, count] of dirs) {
    lines.push(`  ${parent}/ — ${count === 1 ? "one file" : `${count} files`}`);
  }
  lines.push(`  ${top.join(" · ")}`);
  return lines.join("\n");
}

/**
 * The skill folder a path is in, or `undefined`: a skill is one line of the
 * tree, however its author laid its folder out.
 */
function skillFolder(path: string): string | undefined {
  const marker = `/${SKILLS_DIR}/`;
  const at = path.indexOf(marker);
  if (at === -1) return undefined;
  const end = path.indexOf("/", at + marker.length);
  return end === -1 ? undefined : path.slice(0, end);
}

/** What to do once an agent is written, in the order its own checks need. */
export function agentNextSteps(
  dir: string,
  tenant: string,
  container: boolean
): string {
  return [
    `cd ${shellWord(dir)}`,
    "If .env is missing, copy .env.example to .env.",
    "npm run keygen            # fills the signing key in .env",
    "npm run check             # types, format, lint, typecheck",
    "npm test                  # the suite, in real workerd",
    container
      ? "npm run deploy            # needs a running Docker daemon"
      : "npm run deploy",
    "",
    `Then register the tenant \`${tenant}\` with your gate at`,
    "https://<your-worker>/a2a",
    "",
    "README.md has the rest; AGENTS.md has the rules."
  ].join("\n");
}

/**
 * The same for a gate, whose README is the order to go in: its Slack app comes
 * first, and it is only finished once there is a deploy to point it at.
 */
export const gateNextSteps = (dir: string): string =>
  [
    `cd ${shellWord(dir)}`,
    "npm run check             # types, format, lint, typecheck",
    "npm test                  # a Slack message in, a reply out",
    "",
    "Then follow README.md, from its first step to the first message:",
    "create the Slack app from slack-app-manifest.json, fill in .env with",
    "`npm run keygen`, deploy, and finish in Slack.",
    "",
    "AGENTS.md has the rules."
  ].join("\n");

export const installing = "Installing";

export const installed = "Installed";

export const wrote = (dir: string): string => `Wrote ${dir}`;

export const agentOutro = (name: string): string =>
  `${name} is ready. Deploy it, then register it with your gate.`;

export const gateOutro = (name: string): string =>
  `${name} is ready. README.md takes it to its first message.`;

export const dryRun = "Nothing was written: this was a dry run.";

// --- the refusals -----------------------------------------------------------

export const notEmpty = (named: string): string =>
  `\`${named}\` already has something in it. Name a directory that does not exist yet, or an empty one.`;

/** The same, where what is in it is the blueprint this run creates from. */
export const holdsBlueprint = (named: string): string =>
  `\`${named}\` has the blueprint in it, and a project goes in an empty directory. Move the blueprint out, or name another directory with \`--dir\`.`;

/**
 * The target could not be read at all — no permission, or a file somewhere in
 * the path. Said here, before anything is written, because the alternative is
 * the same failure in the middle of writing.
 */
export const cannotRead = (named: string, problem: string): string =>
  [
    `\`${named}\` cannot be read, so there is no telling what is there:`,
    "",
    `  ${problem}`,
    "",
    "Name a directory that does not exist yet, or one you can write to."
  ].join("\n");

/** An install that failed leaves a complete project, so say how to finish it. */
export const finishByHand = (dir: string, problem: string): string =>
  [
    problem,
    "",
    `The project is written. Finish it with:`,
    "",
    `  cd ${shellWord(dir)}`,
    "  npm install",
    "  npm run types"
  ].join("\n");

/**
 * The last line after an install that failed, in place of a project's own.
 *
 * Not "ready": every next step needs the dependencies that did not arrive, and
 * a success outro under a failure is how somebody deploys a project that never
 * typechecked.
 */
export const notInstalled = (name: string): string =>
  `${name} is written, but its install did not finish. Run the commands above, then README.md has the rest.`;
