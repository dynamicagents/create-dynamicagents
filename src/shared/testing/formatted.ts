/**
 * Holding what this CLI writes to the real prettier, for each kind's
 * `formatting.spec.ts`. Only a spec reads this: `scripts/verify-package.mjs`
 * keeps `src/shared/testing/` out of what ships.
 */
import * as prettier from "prettier";
import type { GeneratedFile } from "@/shared/project";

/**
 * A sweep formats a few thousand files and takes seconds, where vitest's
 * default is for a unit test.
 */
export const SWEEP = 60_000;

/**
 * Prettier's verdict on one file, by path and contents. A sweep changes one
 * value, which reaches a few files, so the rest are answered from here.
 */
const verdicts = new Map<string, Promise<boolean>>();

function isFormatted({ path, contents }: GeneratedFile): Promise<boolean> {
  const key = `${path}\0${contents}`;
  let verdict = verdicts.get(key);
  if (verdict === undefined) {
    verdict = (async () => {
      const { inferredParser } = await prettier.getFileInfo(path);
      if (inferredParser === null) return true;
      const output = await prettier.format(contents, {
        trailingComma: "none",
        filepath: path
      });
      return output === contents;
    })();
    verdicts.set(key, verdict);
  }
  return verdict;
}

/** The ones of `files` that prettier would change, labelled. */
export async function unformatted(
  files: readonly GeneratedFile[],
  label: string
): Promise<string[]> {
  const offenders: string[] = [];
  for (const file of files) {
    if (!(await isFormatted(file))) offenders.push(`${label}: ${file.path}`);
  }
  return offenders;
}

/**
 * What a field is swept with: a narrow character and a wide one, at every
 * count from well inside the width to past it, and the texts that pick a
 * quote, need an escape or mean something to markdown. Every other kind of
 * character is a width `src/shared/templates/text.spec.ts` holds to prettier's.
 */
export const TEXTS: readonly string[] = [
  ...Array.from({ length: 71 }, (_, i) => "a".repeat(i + 20)),
  ...Array.from({ length: 36 }, (_, i) => "日".repeat(i + 10)),
  `It's "S"`,
  `Answers "how do I" questions; it's fast.`,
  `'''""`,
  `""''`,
  "back\\slash and `tick` and ${dollar}",
  "*x* and __y__ and [link](u) and <b>",
  "+ plus",
  "1) one",
  "a  double  space",
  "carriage\r\nreturn",
  "tab\there"
];

/** `length` characters of a name, as one word and as words of two. */
export const namesOf = (length: number): string[] => [
  `a${"b".repeat(length - 1)}`,
  Array.from({ length }, (_, i) =>
    i % 3 === 2 && i < length - 1 ? "-" : "a"
  ).join("")
];
