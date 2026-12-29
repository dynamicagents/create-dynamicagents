#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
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
  text
} from "@clack/prompts";
import { readBlueprint } from "./agent/blueprint/read";
import { starterBlueprint } from "./agent/blueprint/starter";
import { specOf } from "./agent/blueprint/to-spec";
import { HARNESS_OFFERS } from "./agent/offer/harnesses";
import { isCli, type Harness } from "./agent/spec";
import { asHarness, asKind, replyTo, type Reply } from "./cli/answers";
import { read } from "./cli/args";
import { installProject } from "./cli/install";
import { fetchSkills } from "./cli/skills";
import { KINDS } from "./cli/kinds";
import * as say from "./cli/messages";
import {
  plan,
  stateOf,
  whyNotTarget,
  type Target,
  type TargetState
} from "./cli/plan";
import { TargetChanged, writeProject } from "./cli/write";
import { problemsAt } from "./shared/blueprint/read";

/**
 * The bin: it reads its arguments, asks, writes, installs and prints. Every
 * string it says is in `./cli/messages.ts`, every rule it applies is in a pure
 * module in `./cli/` beside it — the command line is `./cli/args.ts`'s, what an
 * answer has to be and whether to ask again is `./cli/answers.ts`'s, and what it
 * would write is `./cli/plan.ts`'s — so all of that has a spec and none of it
 * needs a process.
 *
 * `./cli/` is this half: one run of the command, from the questions to the
 * install. `./agent/` is the other, and the only thing it is about is the
 * project this writes, with `./shared/` holding what any kind of project is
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
  ask: (initial?: string) => Promise<NoInfer<T> | symbol>
): Promise<T> {
  if (reply.kind === "use") return reply.value;
  if (reply.kind === "stop") stop(reply.problem);
  if (reply.problem !== undefined) log.warn(reply.problem);
  return answered(await ask(reply.initial));
}

intro(say.title(version));

if (argv.want === "trouble") stop(say.badArgument(argv.trouble));

const { flags, positionals } = argv;

/**
 * What is at `dir` already — the one filesystem read the plan needs.
 *
 * Only `ENOENT` means the path is free. Anything else is a path this run cannot
 * judge — no permission to look, a file where a directory would have to be —
 * and calling that "free" would turn it into a failure halfway through writing
 * instead of a sentence before anything is written.
 */
async function targetState(dir: string): Promise<TargetState> {
  try {
    const info = await stat(dir);
    if (!info.isDirectory()) return "occupied";
    // What the entries make of the directory is `./cli/plan.ts`'s: one holding
    // nothing but a `.git` or a `.DS_Store` is as good as empty, and that
    // judgement belongs beside the refusal rather than in here.
    return stateOf(await readdir(dir));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return "free";
  }
}

/**
 * Where the project would go, judged there and then.
 *
 * No question asks for a directory, so one that will not do is a stop rather
 * than a re-prompt — but it is a stop at the point the directory arrived, which
 * for `--dir` and for a third argument is before the first question.
 */
async function targetAt(named: string): Promise<Target> {
  const dir = path.resolve(process.cwd(), named);
  let state: TargetState;
  try {
    state = await targetState(dir);
  } catch (err) {
    stop(say.cannotRead(named, (err as Error).message));
  }
  const target: Target = { named, dir, state };
  const problem = whyNotTarget(target);
  if (problem !== undefined) stop(problem);
  return target;
}

const kind = await settle(
  replyTo(positionals[0], asKind, { interactive }),
  () =>
    select({
      message: say.question,
      options: KINDS.map((entry) => ({
        value: entry,
        label: entry.label,
        hint: entry.hint
      }))
    })
);

if (!kind.ready) {
  // clack wraps a note with `trim: false`, so a line that breaks at a space
  // would start with it.
  note(kind.about, kind.label, { format: (line) => line.trimStart() });
  outro(say.workInProgress(kind));
  process.exit(0);
}

// --- an agent ---------------------------------------------------------------

// A directory that was named is judged here: first of everything about the
// agent. Not before the question above it, because a directory is only where
// an *agent* goes, and a kind that writes nothing yet has a note of its own.
const namedDir = flags.dir ?? positionals[2];
const judgedDir = namedDir === undefined ? undefined : await targetAt(namedDir);

const harness: Harness = (
  await settle(replyTo(positionals[1], asHarness, { interactive }), () =>
    select({
      message: say.whichHarness,
      options: HARNESS_OFFERS.map((offer) => ({
        value: offer,
        label: offer.label,
        hint: offer.hint
      }))
    })
  )
).value;

/**
 * Write a starter blueprint into `dir` and stop: the first of the three steps,
 * whose next one is somebody filling it in. A file already there is never
 * overwritten, since it may be one somebody has filled in.
 */
async function writeStarter(dir: string): Promise<never> {
  const file = say.starterPath(dir, harness);
  try {
    await mkdir(path.dirname(path.resolve(process.cwd(), file)), {
      recursive: true
    });
    // `wx`: created here or refused, in one call, so a blueprint that
    // appeared since anybody looked is never truncated.
    await writeFile(file, starterBlueprint(harness, version), { flag: "wx" });
  } catch (err) {
    const { code, message } = err as NodeJS.ErrnoException;
    // From the write: `mkdir` answers EEXIST only through `recursive`'s
    // refusal of a file where a folder goes, which is said as a failure.
    if (code === "EEXIST" && (err as { syscall?: string }).syscall === "open") {
      stop(say.starterExists(file));
    }
    stop(say.cannotWriteStarter(file, message));
  }
  note(say.starterWritten(file, harness), "Next");
  outro(say.starterOutro);
  process.exit(0);
}

if (flags["init-blueprint"] !== undefined) {
  await writeStarter(flags["init-blueprint"]);
}

/**
 * The blueprint's path: the flag, or the question, whose empty answer is the
 * starter. With nobody to ask and no flag, the run says how to get one.
 */
async function blueprintPath(): Promise<string> {
  if (flags.blueprint !== undefined) return flags.blueprint;
  if (!interactive) stop(say.noBlueprint(harness));
  // Above the prompt rather than inside it, because clack's `text()` has no
  // help field.
  // A dry run writes nothing, so its empty answer is refused rather than a
  // starter.
  const dryRun = flags["dry-run"] === true;
  log.info(dryRun ? say.blueprintHelpDryRun : say.blueprintHelp);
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
}

const blueprintFile = await blueprintPath();

let source: string;
try {
  source = await readFile(blueprintFile, "utf8");
} catch (err) {
  if ((err as NodeJS.ErrnoException).code === "ENOENT") {
    stop(say.blueprintNotFound(blueprintFile, harness));
  }
  stop(say.cannotReadBlueprint(blueprintFile, (err as Error).message));
}

const blueprint = readBlueprint(source, harness);
if (!blueprint.ok) {
  stop(say.blueprintProblems(blueprintFile, blueprint.problems));
}

// Fetched before anything is asked or written, and on a dry run too: a skill
// that cannot be fetched, or that core would refuse, is a problem with the
// blueprint, said where it is in the file like every other one.
const { definition } = blueprint.blueprint;
let fetched: Awaited<ReturnType<typeof fetchSkills>> = { ok: true, skills: [] };
if (definition.skills.length > 0) {
  const count = definition.skills.length;
  const fetching = spinner();
  fetching.start(say.fetchingSkills(count));
  try {
    fetched = await fetchSkills(
      definition.skills,
      path.dirname(path.resolve(process.cwd(), blueprintFile)),
      definition
    );
  } catch (err) {
    fetching.stop(say.fetchingSkills(count));
    throw err;
  }
  fetching.stop(
    fetched.ok ? say.fetchedSkills(count) : say.fetchingSkills(count)
  );
  if (!fetched.ok) {
    stop(
      say.blueprintProblems(blueprintFile, problemsAt(source, fetched.problems))
    );
  }
}
const spec = specOf(blueprint.blueprint, fetched.ok ? fetched : undefined);

const target = judgedDir ?? (await targetAt(spec.tenant));

const planned = plan(spec, target);
if (!planned.ok) stop(planned.problem);

// No `format` here, unlike the notes above: the tree and the steps are laid
// out with indentation that means something, and clack's default keeps it.
note(say.tree(target.named, planned.plan.files), spec.name);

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
  await writeProject(target.dir, planned.plan.files);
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
  cancel(say.notInstalled(spec.name));
  process.exit(1);
}

note(say.nextSteps(target.named, spec.tenant, isCli(spec.harness)), "Next");
outro(say.outroLine(spec.name));
