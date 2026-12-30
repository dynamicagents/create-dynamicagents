#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  cancel,
  confirm,
  intro,
  isCancel,
  log,
  note,
  outro,
  select,
  spinner,
  text,
  type Option
} from "@clack/prompts";
import { asKind, asOffer, replyTo, type Reply } from "./cli/answers";
import { read } from "./cli/args";
import { buildOf } from "./cli/build";
import { blockingAt } from "./cli/existing";
import { installProject } from "./cli/install";
import { KINDS, type Kind, type ReadyKind } from "./cli/kinds";
import * as say from "./cli/messages";
import { namedIn } from "./cli/named";
import { TargetChanged, writeProject } from "./cli/write";

/**
 * The bin: it reads its arguments, asks, writes, installs and prints. Every
 * string it says is in `./cli/messages.ts`, every rule it applies is in a pure
 * module in `./cli/` beside it — the command line is `./cli/args.ts`'s, what an
 * answer has to be and whether to ask again is `./cli/answers.ts`'s, where it
 * may write is `./cli/existing.ts`'s, and what is `./cli/build.ts`'s — so all of
 * that has a spec and none of it needs a process.
 *
 * `./cli/` is this half: one run of the command, from the questions to the
 * install. `./agent/` and `./gate/` are the other, each about the project it
 * writes and nothing else, with `./shared/` holding what any kind of project is
 * written with. `./train.ts` sits out here with this file because both halves
 * read it.
 */

// Read at runtime rather than imported: `package.json` sits outside `rootDir`.
const { version } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
) as { version: string };

const argv = read(process.argv.slice(2));

/**
 * One line on stdout, waited for.
 *
 * `process.stdout.write` is asynchronous when stdout is a pipe, and
 * `process.exit()` does not wait for what is still queued — so printing and
 * exiting in the same breath cuts the output off at the pipe's buffer, in
 * exactly the case the two flags below are printed for.
 */
const print = (text: string): Promise<void> =>
  new Promise((resolve) => {
    // The callback also carries a write error — a closed pipe, say — and this
    // run has nothing to do about one but leave, which is what resolving does.
    process.stdout.write(`${text}\n`, () => resolve());
  });

/**
 * `--help` and `--version` answer and leave, before the frame opens and whether
 * or not there is a terminal to open one in.
 *
 * Plain on stdout, alone among everything this prints: both are read in a pipe
 * as often as in a terminal, and clack's bars and colour are noise in one.
 */
if (argv.want === "help") {
  await print(say.help(version));
  process.exit(0);
}
if (argv.want === "version") {
  await print(version);
  process.exit(0);
}

const interactive = process.stdin.isTTY === true;

/** Stop. Nothing has been written when this is called. */
function stop(message: string): never {
  log.error(message);
  cancel(say.nothingBuilt);
  process.exit(1);
}

/**
 * A prompt the user escaped out of ends the run, like any other cancel.
 *
 * The return type subtracts the cancel symbol rather than naming the answer,
 * because every clack prompt answers `T | symbol` and inference would otherwise
 * carry that symbol into whatever is done with the answer.
 */
function answered<T>(value: T): Exclude<T, symbol> {
  if (isCancel(value)) {
    cancel(say.nothingBuilt);
    process.exit(1);
  }
  return value as Exclude<T, symbol>;
}

/**
 * An answer, out of a decision `./cli/answers.ts` has already made: the value
 * the command line gave, or the question it takes to get a better one, or a
 * stop.
 *
 * The sentence is printed above the prompt rather than inside it, because
 * clack's own error line appears only once something has been typed — and what
 * arrived on the command line is already wrong.
 *
 * `NoInfer` keeps the prompt's cancel symbol out of the answer's type: clack
 * answers `T | symbol`, and without it `T` would widen to include the symbol at
 * every call site.
 */
async function settle<T>(
  reply: Reply<T>,
  ask: () => Promise<NoInfer<T> | symbol>
): Promise<T> {
  if (reply.kind === "use") return reply.value;
  if (reply.kind === "stop") stop(reply.problem);
  if (reply.problem !== undefined) log.warn(reply.problem);
  return answered(await ask());
}

intro(say.title(version));

if (argv.want === "trouble") stop(say.badArgument(argv.trouble));

const { flags, positionals } = argv;

/** Where the project goes: as the user named it, for a message, and in full. */
interface Target {
  named: string;
  dir: string;
}

/**
 * Where the project would go, judged there and then.
 *
 * No question asks for a directory, so one that will not do is a stop rather
 * than a re-prompt — but it is a stop at the point the directory arrived, which
 * for `--dir` and for a third argument is before the first question.
 *
 * `blueprint` is the file this run creates from, when it is known: a starter
 * written into the folder a project is then named for stands in its way.
 */
async function targetAt(named: string, blueprint?: string): Promise<Target> {
  const dir = path.resolve(process.cwd(), named);
  let blocked: string[];
  try {
    blocked = await blockingAt(dir);
  } catch (err) {
    stop(say.cannotRead(named, (err as Error).message));
  }
  if (blocked.length > 0) {
    const own =
      blueprint !== undefined &&
      blocked.every(
        (entry) => path.join(dir, entry) === path.resolve(blueprint)
      );
    stop(own ? say.holdsBlueprint(named) : say.notEmpty(named));
  }
  return { named, dir };
}

/** The blueprint's text, once it is read: a pipe has nothing to give twice. */
let source: string | undefined;

/** `known` is what the run creates, as far as it is known without the file. */
async function sourceOf(
  file: string,
  known: Partial<say.Creates>
): Promise<string> {
  try {
    source ??= await readFile(file, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      stop(say.blueprintNotFound(file, known));
    }
    stop(say.cannotReadBlueprint(file, (err as Error).message));
  }
  return source;
}

/**
 * What the blueprint says of an answer the command line left out, or nothing
 * where it names no blueprint, which leaves the question to ask.
 */
async function inBlueprint(
  given?: ReadyKind
): Promise<say.Creates | undefined> {
  if (flags.blueprint === undefined) return undefined;
  const text = await sourceOf(flags.blueprint, { kind: given?.value });
  const named = namedIn(text, given);
  if (!named.ok) stop(say.blueprintProblems(flags.blueprint, named.problems));
  return named.creates;
}

const kind = await settle(
  replyTo(positionals[0] ?? (await inBlueprint())?.kind, asKind, interactive),
  () =>
    select({
      message: say.question,
      // Said outright: clack types an option of a union as one or the other.
      options: KINDS.map(
        (entry) =>
          ({
            value: entry,
            label: entry.label,
            hint: entry.hint
          }) as Option<Kind>
      )
    })
);

if (!kind.ready) {
  // clack wraps a note with `trim: false`, so a line that breaks at a space
  // would start with it.
  note(kind.about, kind.label, { format: (line) => line.trimStart() });
  outro(say.workInProgress(kind));
  process.exit(0);
}

// --- the project ------------------------------------------------------------

// A directory that was named is judged here: first of everything about the
// project. Not before the question above it, because a kind that writes nothing
// yet has nowhere to write it, and a note of its own.
const namedDir = flags.dir ?? positionals[2];
const starting = flags["init-blueprint"] === true;
// A starter goes beside whatever its folder holds: only a project's is empty.
const judgedDir =
  namedDir === undefined || starting
    ? undefined
    : await targetAt(namedDir, flags.blueprint);

const { value: on } = await settle(
  replyTo(
    positionals[1] ?? (await inBlueprint(kind))?.on,
    asOffer(kind),
    interactive
  ),
  () =>
    select({
      message: kind.runsOn.question,
      options: kind.offers.map((offer) => ({
        value: offer,
        label: offer.label,
        hint: offer.hint
      }))
    })
);

const creates: say.Creates = { kind: kind.value, on };
const build = buildOf(kind.value, on);

/**
 * Write a starter blueprint into `dir` and stop: the first of the three steps,
 * whose next one is somebody filling it in. A file already there is never
 * overwritten, since it may be one somebody has filled in.
 */
async function writeStarter(dir: string): Promise<never> {
  const file = say.starterPath(dir, creates);
  try {
    await mkdir(path.dirname(path.resolve(process.cwd(), file)), {
      recursive: true
    });
    // `wx`: created here or refused, in one call, so a blueprint that
    // appeared since anybody looked is never truncated.
    await writeFile(file, build.starter(version), { flag: "wx" });
  } catch (err) {
    const { code, message } = err as NodeJS.ErrnoException;
    // From the write: `mkdir` answers EEXIST only through `recursive`'s
    // refusal of a file where a folder goes, which is said as a failure.
    if (code === "EEXIST" && (err as { syscall?: string }).syscall === "open") {
      stop(say.starterExists(file));
    }
    stop(say.cannotWriteStarter(file, message));
  }
  note(say.starterWritten(file, creates), "Next");
  outro(say.starterOutro);
  process.exit(0);
}

if (starting) await writeStarter(namedDir ?? ".");

/**
 * The blueprint's path: the flag, or the question, whose empty answer is the
 * starter. With nobody to ask and no flag, the run says how to get one.
 */
const blueprintPath = async (): Promise<string> => {
  if (flags.blueprint !== undefined) return flags.blueprint;
  if (!interactive) stop(say.noBlueprint(creates));
  // Above the prompt rather than inside it, because clack's `text()` has no
  // help field.
  // A dry run writes nothing, so its empty answer is refused rather than a
  // starter.
  const dryRun = flags["dry-run"] === true;
  log.info(dryRun ? say.blueprintHelpDryRun(kind) : say.blueprintHelp(kind));
  const answer = answered(
    await text({
      message: say.askBlueprint,
      ...(dryRun
        ? {
            validate: (value) =>
              (value ?? "").trim() === "" ? say.dryRunNeedsBlueprint : undefined
          }
        : { placeholder: say.blueprintPlaceholder })
    })
  );
  const file = (answer ?? "").trim();
  if (file === "") await writeStarter(".");
  return file;
};

const blueprintFile = await blueprintPath();

// Its skills are fetched before anything is asked or written, and on a dry run
// too: one that cannot be fetched, or that core would refuse, is a problem with
// the blueprint, said where it is in the file like every other one.
const created = await build.create(
  await sourceOf(blueprintFile, creates),
  path.dirname(path.resolve(process.cwd(), blueprintFile)),
  async (count, fetch) => {
    const fetching = spinner();
    fetching.start(say.fetchingSkills(count));
    let done = say.fetchingSkills(count);
    try {
      const fetched = await fetch();
      if (fetched.ok) done = say.fetchedSkills(count);
      return fetched;
    } finally {
      fetching.stop(done);
    }
  }
);
if (!created.ok) stop(say.blueprintProblems(blueprintFile, created.problems));
const { project } = created;

const target = judgedDir ?? (await targetAt(project.dir, blueprintFile));

// No `format` here, unlike the note above: the tree and the steps are laid
// out with indentation that means something, and clack's default keeps it.
note(say.tree(target.named, project.files), project.name);

if (flags["dry-run"] === true) {
  outro(say.dryRun);
  process.exit(0);
}

if (flags.yes !== true && interactive) {
  const go = answered(await confirm({ message: say.confirmWrite }));
  if (!go) {
    cancel(say.nothingBuilt);
    process.exit(1);
  }
}

try {
  await writeProject(target.dir, project.files);
} catch (err) {
  // The one failure this has an answer for: something arrived at the target
  // while the questions were being answered, which is the refusal this run
  // would have printed before them. Nothing was written. Every other failure
  // keeps propagating, deliberately: `stop()` ends on "Nothing was built",
  // and a write that failed partway through cannot promise that.
  if (!(err instanceof TargetChanged)) throw err;
  stop(say.notEmpty(target.named));
}
log.success(say.wrote(target.named));

const installing = spinner();
installing.start(say.installing);
try {
  await installProject(target.dir, (step) => installing.message(step));
  installing.stop(say.installed);
} catch (err) {
  // The project is written and complete; it is the install that failed. So the
  // run ends here, on the recovery rather than on the next steps: every one of
  // those needs the dependencies this did not install, and a success outro
  // under a failure is how somebody deploys a project that never typechecked.
  installing.stop(say.installing);
  log.error(say.finishByHand(target.named, (err as Error).message));
  cancel(say.notInstalled(project.name));
  process.exit(1);
}

note(project.next(target.named), "Next");
outro(project.outro);
