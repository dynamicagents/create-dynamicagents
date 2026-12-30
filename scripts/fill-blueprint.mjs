#!/usr/bin/env node
/**
 * Fill a starter blueprint in, as a person or a coding agent would: every
 * placeholder replaced, the choices named on the command line made, and every
 * comment left where it was. Scaffold CI writes a starter with the CLI, fills
 * it with this, and creates the project from it, so the starter it checks is
 * the one a user is handed.
 *
 *   node scripts/fill-blueprint.mjs <file> <name> [flags]
 *
 * The file says which kind it is for. An agent's takes `--browser`, `--github`,
 * `--no-effort`, `--instance <type>`, `--skill` and `--mcp`, and a gate's
 * `--every-option`.
 *
 * `--no-effort` keeps the starter's model and drops its effort, which is the
 * whole of what a model changes in the templates. `--skill` gives the
 * Definition a skill of each kind: one from a folder it writes beside the
 * blueprint, with a script and a file that is not text, and one from a public
 * repository at a fixed commit, so a change there cannot fail a run here.
 * `--mcp` gives it one MCP server. The generated wiring spec holds all of them
 * to what core takes. `--every-option` puts a gate on a domain of its own and
 * sets every field its starter leaves out.
 *
 * Never shipped: `files` ships `dist`.
 */
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
// CommonJS interop: the package's `main` is a UMD build.
import jsonc from "jsonc-parser";

const FLAGS = {
  agent: {
    browser: { type: "boolean" },
    github: { type: "boolean" },
    "no-effort": { type: "boolean" },
    instance: { type: "string" },
    skill: { type: "boolean" },
    mcp: { type: "boolean" }
  },
  gate: { "every-option": { type: "boolean" } }
};
const usage = () => {
  console.error(
    "usage: fill-blueprint.mjs <file> <name> [flags]: see the top of this script"
  );
  process.exit(1);
};

const [file, name, ...rest] = process.argv.slice(2);
if (file === undefined || name === undefined) usage();
let text = readFileSync(file, "utf8");
const { kind } = jsonc.parse(text);
if (!(kind in FLAGS)) usage();
const { values } = parseArgs({ args: rest, options: FLAGS[kind] });

const set = (path, value) => {
  text = jsonc.applyEdits(
    text,
    jsonc.modify(text, path, value, {
      formattingOptions: { insertSpaces: true, tabSize: 2 }
    })
  );
};

/** A skill from a repository, at the commit CI was last checked against. */
const REMOTE_SKILL = {
  source: "vercel-labs/agent-skills",
  skill: "web-design-guidelines",
  ref: "18e8440f8e9eebe072fe1617bf19af957e942a97"
};

function fillAgent() {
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
}

function fillGate() {
  const every = values["every-option"] === true;
  set(
    ["address"],
    every ? `https://${name}.example.com` : `https://${name}.acme.workers.dev`
  );
  set(["slack", "appName"], "Acme Agents");
  set(["slack", "teamId"], "T0123456789");
  set(["slack", "adminChannelId"], "C0123456789");
  if (!every) return;
  set(["builtins", "admin"], {
    // Not OpenAI's, so with no effort.
    model: { id: "anthropic/claude-opus-5.5" },
    addToSoul:
      "Every agent's name starts with its team, like `design-review`.\n\nAsk before deleting one.",
    avatarModel: {
      id: "google/nano-banana-3",
      input: { aspect_ratio: "1:1", output_format: "jpg" }
    }
  });
  set(
    ["builtins", "onboarding", "addToSoul"],
    "To reach the people who run the agents, write in #it-help."
  );
}

set(["name"], name);
if (kind === "gate") fillGate();
else fillAgent();

writeFileSync(file, text);
console.log(`filled ${file} as ${name}`);
