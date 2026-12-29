import { describe, expect, it } from "vitest";
import * as prettier from "prettier";
import {
  eslintConfigJs,
  gitattributes,
  gitignore,
  prettierignore
} from "./dotfiles";

/**
 * The tooling files that vary by what a project holds, in both forms. The one
 * with agent folders is held in whole projects too, by `src/agent/`'s specs.
 */
const FILES = [
  { path: "eslint.config.js", file: eslintConfigJs },
  { path: ".prettierignore", file: prettierignore },
  { path: ".gitignore", file: gitignore },
  { path: ".gitattributes", file: gitattributes }
];

describe.each(FILES)("$path", ({ path, file }) => {
  it.each([true, false])("is already formatted, agents: %s", async (agents) => {
    const text = file({ agents });
    expect(text).toMatch(/[^\n]\n$/);
    expect(text).not.toContain("\n\n\n");
    const { inferredParser } = await prettier.getFileInfo(path);
    if (inferredParser === null) return;
    expect(
      await prettier.format(text, { trailingComma: "none", filepath: path })
    ).toBe(text);
  });

  it("names agent folders, and what only they need, only where there are some", () => {
    const ofAgents = /src\/agents|skills|container|wrangler\.test\.json/;
    expect(file({ agents: true })).toMatch(ofAgents);
    expect(file({ agents: false })).not.toMatch(ofAgents);
  });
});
