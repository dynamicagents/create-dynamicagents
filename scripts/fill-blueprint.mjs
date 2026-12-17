#!/usr/bin/env node
/**
 * Fill a starter blueprint in, as a person or a coding agent would: every
 * placeholder replaced, the capabilities named on the command line turned on,
 * and every comment left where it was. Scaffold CI writes a starter with the
 * CLI, fills it with this, and creates the project from it, so the starter it
 * checks is the one a user is handed.
 *
 *   node scripts/fill-blueprint.mjs <file> <tenant> [--browser] [--github]
 *
 * Never shipped: `files` ships `dist`.
 */
import { readFileSync, writeFileSync } from "node:fs";
// CommonJS interop: the package's `main` is a UMD build.
import jsonc from "jsonc-parser";

const [file, tenant, ...capabilities] = process.argv.slice(2);
if (file === undefined || tenant === undefined) {
  console.error(
    "usage: fill-blueprint.mjs <file> <tenant> [--browser] [--github]"
  );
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
for (const flag of capabilities) {
  set(["capabilities", flag.replace(/^--/, "")], true);
}

writeFileSync(file, text);
console.log(`filled ${file} as ${tenant}`);
