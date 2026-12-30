/** Reading a generated project in a spec. */
import { parse, type ParseError } from "jsonc-parser";
import type { GeneratedFile } from "@/shared/project";

/** One file's contents, or a throw where it was not generated. */
export function contentsAt(
  files: readonly GeneratedFile[],
  path: string
): string {
  const file = files.find((entry) => entry.path === path);
  if (file === undefined) throw new Error(`${path} was not generated`);
  return file.contents;
}

/**
 * One JSON file, comments and all, read with the parser the CLI reads a
 * blueprint with. A file that does not parse is a throw.
 */
export function jsonAt<T>(files: readonly GeneratedFile[], path: string): T {
  const errors: ParseError[] = [];
  const value = parse(contentsAt(files, path), errors) as T;
  if (errors.length > 0) throw new Error(`${path} does not parse`);
  return value;
}
