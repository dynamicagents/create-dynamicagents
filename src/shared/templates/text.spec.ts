import { describe, expect, it } from "vitest";
import * as prettier from "prettier";
import ts from "typescript";
import { markdownText, quoted, templateLiteral, width } from "./text";

/**
 * The text rules held to prettier and to the compiler, value by value: each
 * layout is what prettier would write, and each literal holds what it was
 * written from. `src/agent/formatting.spec.ts` sweeps them across whole projects;
 * these are the characters that sweep varies.
 */

/** Text a blueprint can hold, each sample one way a rule could go wrong. */
const SAMPLES = [
  "plain ascii",
  "日本語の説明です",
  "한국어 설명",
  "中文：全角标点，",
  "ｆｕｌｌｗｉｄｔｈ",
  "🤖 robot",
  "👩‍💻 coder",
  "🇵🇹 flag",
  "©® narrow ™",
  "é combining",
  "tab\there",
  "line\nbreak",
  "carriage\r\nreturn",
  "zero​width",
  "nbsp space",
  "line separator",
  "it's",
  'say "hi"',
  `it's "both" "ways"`,
  `'single' "double"`,
  "back\\slash",
  "`tick` ${dollar}",
  "*x* __y__ [l](u) <b> # | ~ &amp;",
  "+ plus",
  "1) one",
  "2. two",
  "- dash",
  "  spaced   out  "
];

/** The value the first declaration in `source` is initialized to. */
function literalValue(source: string): string {
  const file = ts.createSourceFile("x.ts", source, ts.ScriptTarget.Latest);
  const statement = file.statements[0] as ts.VariableStatement;
  const init = statement.declarationList.declarations[0]!.initializer!;
  if (!ts.isStringLiteral(init) && !ts.isNoSubstitutionTemplateLiteral(init)) {
    throw new Error(`not a plain literal: ${ts.SyntaxKind[init.kind]}`);
  }
  return init.text;
}

describe("width", () => {
  it.each(SAMPLES)("counts %j as prettier does", (text) => {
    expect(width(text)).toBe(prettier.util.getStringWidth(text));
  });
});

describe.each(SAMPLES)("%j", (text) => {
  it("quotes as prettier would, holding itself", async () => {
    const source = `const x = ${quoted(text)};\n`;
    expect(await prettier.format(source, { parser: "typescript" })).toBe(
      source
    );
    expect(literalValue(source)).toBe(text);
  });

  it("is a template literal prettier keeps, holding itself", async () => {
    const source = `const x = ${templateLiteral(text)};\n`;
    expect(await prettier.format(source, { parser: "typescript" })).toBe(
      source
    );
    expect(literalValue(source)).toBe(text);
  });

  it("is markdown prettier keeps, reading as typed", async () => {
    const md = `# ${markdownText(text)}\n\n${markdownText(text)}\n`;
    expect(await prettier.format(md, { parser: "markdown" })).toBe(md);
    expect(markdownText(text).replace(/\\(.)/g, "$1")).toBe(
      text.replace(/\s+/g, " ").trim()
    );
  });
});

describe("markdown text", () => {
  /**
   * Strings made of what markdown gives a meaning, at random but from a seed,
   * so a failure is the same failure on the next run.
   */
  it("stays as written whatever it is made of", async () => {
    const alphabet = [..."ab1 *_`[]()<>#|~&+-=!.\\:'\"/"];
    let seed = 42;
    const next = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed;
    };
    const offenders: string[] = [];
    for (let i = 0; i < 300; i++) {
      const length = 1 + (next() % 24);
      const text = Array.from(
        { length },
        () => alphabet[next() % alphabet.length]
      ).join("");
      if (text.trim() === "") continue;
      const md = `# ${markdownText(text)}\n\n${markdownText(text)}\n`;
      if ((await prettier.format(md, { parser: "markdown" })) !== md) {
        offenders.push(text);
      }
    }
    expect(offenders).toEqual([]);
  });
});
