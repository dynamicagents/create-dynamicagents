/**
 * One answer, however it arrives, an argument on the command line or an answer
 * to a question, and what it has to be for this run to use it. Pure, so the
 * spec needs no process.
 *
 * Only the kind and the harness are answers now: everything about the agent is
 * in its blueprint file, which `../agent/blueprint/read.ts` judges.
 *
 * Two things live here, and they are the same thing twice. A **judge** turns
 * what somebody typed into either a value or the one sentence saying why not;
 * {@link whyNot} hands that same judge to a clack prompt as its `validate`, so a
 * flag and the question it answers refuse in the same words because they are
 * the same function, not because two sentences were kept in step.
 * {@link replyTo} is the decision above it: use what was given, ask for
 * something better, or stop, which is what makes a bad harness a re-prompt in
 * a terminal and a refusal before anything else without one.
 */
import { harnessOf, type HarnessOffer } from "../agent/offer/harnesses";
import { kindOf, type Kind } from "./kinds";
import { noTerminal, unknownHarness, unknownKind } from "./messages";

/** A value this run can use, or the one sentence saying why it cannot. */
export type Judged<T> = { value: T } | { problem: string };

/** What somebody typed, judged. */
export type Judge<T> = (raw: string) => Judged<T>;

export const asKind: Judge<Kind> = (raw) => {
  const kind = kindOf(raw);
  return kind === undefined ? { problem: unknownKind(raw) } : { value: kind };
};

export const asHarness: Judge<HarnessOffer> = (raw) => {
  const harness = harnessOf(raw.trim());
  return harness === undefined
    ? { problem: unknownHarness(raw) }
    : { value: harness };
};

/**
 * A judge as a clack `validate`.
 *
 * Clack asks for `string | undefined` and wants a message or nothing, which is
 * a judge with its value thrown away.
 */
export const whyNot =
  <T>(judge: Judge<T>) =>
  (value: string | undefined): string | undefined => {
    const judged = judge(value ?? "");
    return "problem" in judged ? judged.problem : undefined;
  };

/** What to do about an answer: use it, ask for one, or stop. */
export type Reply<T> =
  | { kind: "use"; value: T }
  /** Ask. `problem` is what to say first, where something was given and will not do. */
  | { kind: "ask"; problem?: string; initial?: string }
  | { kind: "stop"; problem: string };

export interface Where {
  /** Whether there is a terminal to ask in. */
  interactive: boolean;
}

/**
 * The decision, as data: what an argument and a terminal add up to.
 *
 * Adopted from create-cloudflare's `processArgument`, which runs the prompt's
 * own validator over the argument and hands the message to the prompt instead
 * of exiting. The shape here is this repository's: the bin prints and asks, so
 * what comes back is a description of that rather than a prompt.
 */
export function replyTo<T>(
  given: string | undefined,
  judge: Judge<T>,
  where: Where
): Reply<T> {
  if (given === undefined) {
    return where.interactive
      ? { kind: "ask" }
      : { kind: "stop", problem: noTerminal() };
  }
  const judged = judge(given);
  if (!("problem" in judged)) return { kind: "use", value: judged.value };
  // The value is handed back to the prompt, so the fix is an edit rather than
  // a retype, which is most of why this is a re-prompt and not a refusal.
  return where.interactive
    ? { kind: "ask", problem: judged.problem, initial: given }
    : { kind: "stop", problem: judged.problem };
}
