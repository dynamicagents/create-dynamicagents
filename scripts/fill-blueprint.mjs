#!/usr/bin/env node
/**
 * Fill a starter blueprint in, as a person or a coding agent would: every
 * placeholder replaced, the choices named on the command line made, and every
 * comment left where it was. Scaffold CI writes a starter with the CLI, fills
 * it with this, and creates the project from it, so the starter it checks is
 * the one a user is handed.
 *
 *   node scripts/fill-blueprint.mjs <file> <tenant> [--browser] [--github]
 *     [--no-effort] [--instance <type>] [--skill] [--mcp]
 *
 * `--no-effort` keeps the starter's model and drops its effort, which is the
 * whole of what a model changes in the templates. `--skill` and `--mcp` give
 * the Definition one skill and one MCP server, which the generated wiring spec
 * then holds to what core takes.
 *
 * Never shipped: `files` ships `dist`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
// CommonJS interop: the package's `main` is a UMD build.
import jsonc from "jsonc-parser";

const USAGE =
  "usage: fill-blueprint.mjs <file> <tenant> [--browser] [--github] [--no-effort] [--instance <type>] [--skill] [--mcp]";
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    browser: { type: "boolean" },
    github: { type: "boolean" },
    "no-effort": { type: "boolean" },
    instance: { type: "string" },
    skill: { type: "boolean" },
    mcp: { type: "boolean" }
  }
});
const [file, tenant] = positionals;
if (file === undefined || tenant === undefined || positionals.length > 2) {
  console.error(USAGE);
  process.exit(1);
}

let text = readFileSync(file, "utf8");
const set = (path, value) => {
  text = jsonc.applyEdits(
    text,
    jsonc.modify(text, path, value, {
      formattingOptions: { insertSpaces: true, tabSize: 2 }
    })
  );
};

set(["name"], tenant);
set(["card", "displayName"], "Support Agent");
set(["card", "description"], "Answers product questions from the handbook.");
set(["card", "skills", 0, "id"], "answer-questions");
set(["card", "skills", 0, "name"], "Answer questions");
set(
  ["card", "skills", 0, "description"],
  "Answer a question about the product from the handbook."
);
set(
  ["definition", "soul"],
  "You answer product questions from the handbook.\n\nSay where in the handbook each answer comes from."
);
for (const capability of ["browser", "github"]) {
  if (values[capability]) set(["capabilities", capability], true);
}
// `undefined` removes the key.
if (values["no-effort"]) set(["model", "effort"], undefined);
if (values.instance !== undefined) {
  set(["container", "instance"], values.instance);
}
if (values.skill) {
  set(
    ["definition", "skills"],
    [
      {
        name: "cite-pages",
        files: [
          {
            path: "SKILL.md",
            content:
              "---\nname: cite-pages\ndescription: Cite the handbook page an answer comes from.\n---\n\nName the page, then quote it."
          }
        ]
      }
    ]
  );
}
if (values.mcp) {
  set(
    ["definition", "mcpServers"],
    [
      {
        name: "handbook",
        url: "https://handbook.example.com/mcp",
        transport: "streamable-http"
      }
    ]
  );
}

writeFileSync(file, text);
console.log(`filled ${file} as ${tenant}`);
