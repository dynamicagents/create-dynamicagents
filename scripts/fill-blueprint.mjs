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
 * whole of what a model changes in the templates. `--skill` gives the
 * Definition a skill of each kind: one from a folder it writes beside the
 * blueprint, with a script and a file that is not text, and one from a public
 * repository at a fixed commit, so a change there cannot fail a run here.
 * `--mcp` gives it one MCP server. The generated wiring spec holds all of them
 * to what core takes.
 *
 * Never shipped: `files` ships `dist`.
 */
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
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
/** A skill from a repository, at the commit CI was last checked against. */
const REMOTE_SKILL = {
  source: "vercel-labs/agent-skills",
  skill: "web-design-guidelines",
  ref: "18e8440f8e9eebe072fe1617bf19af957e942a97"
};

if (values.skill) {
  const folder = path.join(path.dirname(file), "skills", "cite-pages");
  const put = (rel, content, mode) => {
    const at = path.join(folder, rel);
    mkdirSync(path.dirname(at), { recursive: true });
    writeFileSync(at, content);
    if (mode !== undefined) chmodSync(at, mode);
  };
  put(
    "SKILL.md",
    "---\nname: cite-pages\ndescription: Cite the handbook page an answer comes from.\n---\n\nName the page, then quote it. `scripts/cite.sh` prints a citation.\n"
  );
  put("scripts/cite.sh", '#!/bin/sh\necho "handbook, page $1"\n', 0o755);
  put("assets/mark.bin", new Uint8Array([0x89, 0x50, 0x00, 0xff, 0x0a]));
  set(
    ["definition", "skills"],
    [{ source: "./skills/cite-pages" }, REMOTE_SKILL]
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
