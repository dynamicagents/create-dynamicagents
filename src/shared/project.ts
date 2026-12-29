/** What a run writes, as data: `src/cli/write.ts` is what puts it on disk. */

/** One file to write, its path relative to the project root. */
export interface GeneratedFile {
  path: string;
  contents: string;
}

/**
 * A file the project carries as it was given rather than as a template wrote
 * it: a skill's, or the lock the `skills` library wrote for them. Bytes, since
 * a skill may hold anything, and its execute bit, since a script may need it.
 */
export interface CopiedFile {
  path: string;
  bytes: Uint8Array;
  executable: boolean;
}

/** Anything a run writes. */
export type ProjectFile = GeneratedFile | CopiedFile;
