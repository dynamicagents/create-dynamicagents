/**
 * Which coding CLI an agent hands its tasks to, one of the menus `./` holds,
 * read by `src/cli.ts` and by nothing a template writes. Pure, so the spec
 * needs no process.
 *
 * A blueprint names the coders it can run in `./blueprints.ts`, and only one
 * that hands its tasks to a CLI names any. An entry here is not enough on its
 * own: `CoderName` in `../spec.ts` is what a blueprint's files are typed
 * against, so a new coder fails `tsc` in the blueprint that cannot write it
 * yet, rather than writing a project that names it and runs another.
 */
import type { CoderName } from "../spec";

export interface Coder {
  /** What a user types: `--coder <value>`. */
  value: CoderName;
  label: string;
  /** Shown beside the option the menu has focused. */
  hint: string;
}

export const CODERS: readonly Coder[] = [
  {
    value: "claude-code",
    label: "Claude Code",
    hint: "Anthropic's CLI, on a `claude setup-token` subscription credential"
  }
];

/** The coder a command-line argument names, in any case. */
export const coderOf = (arg: string): Coder | undefined =>
  CODERS.find((coder) => coder.value === arg.trim().toLowerCase());
