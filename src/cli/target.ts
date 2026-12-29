/**
 * Where a project would go, judged before anything is written.
 *
 * Pure: the CLI reads the filesystem, and everything judged here, a spec can
 * reach with no process at all. What would be written there is `./build.ts`'s.
 */
import { blocking } from "./existing";
import { notEmpty } from "./messages";

/** What the CLI found at the path the project would go. */
export type TargetState =
  /** Nothing there. */
  | "free"
  /** A directory with no entries at all. */
  | "empty"
  /**
   * A directory holding nothing but entries a write leaves where they are — a
   * `.git` somebody made before running this, a `.DS_Store` Finder wrote. As
   * good as empty, and treated as such: see `./existing.ts`.
   */
  | "ignorable"
  /** A directory with something in it, or a file. */
  | "occupied";

/**
 * What a directory's entries make of it.
 *
 * The judgement itself, so that the one filesystem read in `src/cli.ts` answers
 * with data and decides nothing. `"free"` is the one state missing from here:
 * no list of entries can express a path that does not exist.
 */
export const stateOf = (entries: readonly string[]): TargetState =>
  entries.length === 0
    ? "empty"
    : blocking(entries).length === 0
      ? "ignorable"
      : "occupied";

export interface Target {
  /** The path as the user named it, for a message. */
  named: string;
  /** The absolute path the project goes. */
  dir: string;
  state: TargetState;
}

/** Why the target will not do, or `undefined` when it will. */
export const whyNotTarget = (target: Target): string | undefined =>
  target.state === "occupied" ? notEmpty(target.named) : undefined;
