# AGENTS.md — working in `create-dynamicagents`

The CLI behind `npm create dynamicagents@latest`. npm maps `npm create <name>`
to the package `create-<name>` and runs its `bin`, so the package name and the
bin name are the command: renaming either breaks it.

**Read this with the workspace's `AGENTS.md`.** This file is what is specific to
create-dynamicagents. The rules that span the train live one level up, in
[`dev-agents`](https://github.com/dynamicagents/dev-agents/blob/main/AGENTS.md),
the workspace these repositories are submodules of: where a change goes, how a
release reaches npm, how a pull request and an issue are handled, and the house
rules for prose and comments. Consult it as the general reference rather than
assuming this file is all of it, because a session started inside this repository
may never be shown it: each submodule is its own repository root.

It runs on a user's machine before anything of theirs is installed, and that
sets the rules:

- **Nothing reaches the user but the bundle.** `npm run build` is esbuild:
  `src/cli.ts` and everything it imports — `@clack/prompts` included — become
  the one file `dist/cli.js`, and `package.json` declares no `dependencies` at
  all, so `npm create` downloads this package and stops. The packages compiled
  in are listed as `BUNDLED` in `scripts/verify-package.mjs`, and adding a line
  there is a decision to ship somebody else's code.

  Bundling **inverts** the old mistake rather than retiring it. Importing a
  devDependency from shipped code used to throw `ERR_MODULE_NOT_FOUND` on the
  user's machine; now esbuild quietly compiles it in and the user gets it. So
  the gate reads the source, not only `dist`, and that check is the load-bearing
  one — see the header of `scripts/verify-package.mjs` for all five.

  "Bundle" means two unrelated things in this repo, and they never meet: this
  one, and wrangler bundling a _generated_ Worker — which is what `src/train.ts`
  is talking about when it says `agents` must never be bundled.

- **A Node program, not a Worker.** `tsc` only typechecks here (`noEmit`), and
  what still sets this package apart from the rest of the train is
  `types: ["node"]` with `engines` and `@types/node` following the train's Node,
  since what this scaffolds needs that Node anyway. The module settings are the
  train's own — `module: ESNext`, `moduleResolution: Bundler` — because nothing
  resolves a specifier in this repo at run time: `dist` is one bundle, so
  esbuild is the only resolver in the path.

  So **an import names a file without its extension**, like the projects this
  writes and unlike core, which publishes modules Node resolves itself. The gate
  fails an extension; nothing else would, since esbuild takes either. A `.tpl`
  import is the one exception, and names its file in full: it is not a module,
  and the loader is keyed on that suffix.

  And **an import never climbs**: `./` for what is beside or below, `@/` for the
  rest of `src/`, as in the projects this writes. eslint fails a `../`, and
  `tsconfig.json` is the one place the alias is declared. Core and the other
  published packages cannot do the same: `tsc` writes a specifier out as it
  found it, so a `@/` would reach the Worker that installs them.

- **Logic stays out of `src/cli.ts`.** The bin only reads its arguments, asks,
  and prints; what it asks and prints comes from pure functions and data a
  spec can reach without a process. `src/cli/` is where those live — one run of
  the command, from the questions to the install — in opposition to `src/agent/`,
  `src/gate/` and `src/shared/`, which are only ever about the project being
  written. The two kinds meet in `src/cli/build.ts` alone, behind one shape, so
  the bin runs either without knowing which.
  `src/train.ts` is at the root with the bin because both halves read it.

  One spec is the exception, and has to be: `src/cli.spec.ts` spawns
  `dist/cli.js` and asserts exit codes and what reaches stdout, because an exit
  code and a stream are what it is about and no pure function has either. It
  builds `dist/` first, so `npm test` alone still works. Everything else stays under the rule — a spec that wants a process to
  tell it about a _string_ is a spec in the wrong place.

---

## What a generated project says about the plan

A generated `README.md` and `AGENTS.md` each state that a **paid Cloudflare
Workers plan** is required and that the project has no free-tier configuration,
in one sentence, with no reasoning about tiers behind it. Nothing varies: the
sentence is in the `.tpl` file, the same for every project, with no token, no
condition and no module standing behind it, because nothing here detects a plan
or writes a free-tier path to fall back to.

The assumption under that sentence is the train's rather than this package's, so
it lives in the workspace's `AGENTS.md` and not here.

---

## What it writes, and why that is pinned

`src/agent/` and `src/gate/` each hold the generator of one kind: `files.ts`
lists a project as data, and `templates/` is one pure function per generated
file. There is nothing to derive a scaffold from at run time: no published
package holds a project to copy, so this package carries the code it writes,
prompt copy included.

`src/shared/` is what any kind of project is written with, and the test for it
is that nothing there is about one kind: reading a blueprint and printing its
starter (`blueprint/`), rendering a template to prettier's layout and the
tooling files every project has (`templates/`), the shape of a file to write
(`project.ts`), and what the specs of both kinds check with (`testing/`, which
never ships). It imports no kind and takes what one differs in as a parameter,
and neither kind imports the other, which eslint holds.

The root of `src/agent/` is what something outside reaches for: `spec.ts` and
`names.ts` are the vocabulary every layer reads, `files.ts` is the project as
data, and every spec there is a spec on what `projectFiles` returns, which is
why they sit beside it. Below it, `blueprint/` is what an agent is, as the file
somebody writes before running the CLI, and `templates/` is what a template
_reads_ (`dependencies.ts`, `merge-notes.ts`, and the shared `text.ts` and
`render.ts`), with `templates/agent|think|cli|container|project|test/` the files
a template _writes_, each one a **pair**: the `.tpl` file holding the text
verbatim, and the module that binds its variation. `agent/` is what every
harness writes, `think/` and `cli/` what one does (one `cli/` set for Claude
Code and Codex, told apart by `cli/kinds.ts`), and `container/` a CLI project's
image.

`src/gate/` is laid out the same way, and is much smaller, because a gate is a
thin project: the gate, the adapter and its own two agents are packages, and
what is written is the entry that installs them, their configuration and the
guides. `address.ts` is the rule for the one address a gate has. A child of
`workers.dev` under the account's own name is taken, for a gate as for an agent,
and `workers.dev` itself is not, for it is nobody's. `templates/slack/` is only
ever Slack's. The guides, the wrangler config, the secrets and the specs beside
it name Slack too, and what of them another adapter would share is for that
adapter to show.

A kind, a harness or an adapter is **added to its list and to every table keyed
by it**: `src/cli/kinds.ts` has what the menu says of each, `src/cli/build.ts`
what builds a kind, and `src/gate/files.ts` and its `blueprint/schema.ts` what an
adapter writes and asks. The tables are `Record`s over those lists, so one left
out fails `npm run check`.

What an agent and a gate need of each other, every project has:
`global_fetch_strictly_public`, without which two Workers of one account cannot
call each other on `workers.dev`, `preview_urls: false`, and Workflow names that
start with the Worker's. Nothing local fails without them, so
`src/projects.spec.ts` holds them for every project of both kinds, with whatever
else is true of any project.

### A blueprint is the input, and one declaration says what it is

A project is created from a blueprint file, JSONC, and nothing about it is asked
one question at a time: the CLI asks the kind, the harness or adapter and the
file's path, and everything else is in the file. So are the first
two: where a command gives `--blueprint` without them, `src/cli/named.ts` reads
them from the file. A file that doesn't say one is refused there rather than
asked about, since the answer would still be missing from the blueprint. Each
kind's
`blueprint/schema.ts` declares it once, per harness or adapter, in zod, and
three readers take it from there: `z.toJSONSchema()` writes the published
`schemas/*.schema.json` that a blueprint's `$schema` names (`npm run schemas`,
held current by `src/blueprints.spec.ts`, with what else is true of any kind's),
`blueprint/starter.ts` prints each field's description as its comment in the
starter, and `blueprint/read.ts` validates with it. The last two say what is
that kind's and leave the work to their namesakes in `src/shared/blueprint/`,
where the fields any blueprint is made of are too. A rule a JSON Schema can state reaches the schema file, through a check
or through `.meta()` from the constant the refinement reads; what only a
refinement can say, a relation between fields, is the validator's alone, and a
skill is checked once it is fetched, so an editor shows less than `--dry-run`
does and never more. A blueprint is filled in by people and by coding agents
alike, which is what the starter is written for: every field in it, a comment on
each, a placeholder the reader refuses by name, and every problem reported at
once with its line and column.

zod, `jsonc-parser` and `skills` are compiled in, beside `@clack/prompts`. Node 26 parses
no JSONC, and zod is imported as a namespace (`import * as z`) rather than as
`{ z }`, which carries every locale's messages and bundles at four times the
size. `jsonc-parser`'s `main` is a UMD build esbuild cannot follow, so
`scripts/build.mjs` reads its `module` entry instead.

### A blueprint names its skills, and the CLI fetches them

A blueprint lists a skill as `{ source, skill?, ref? }`, never as its files: a
skill carries scripts, and somebody reviews a folder or a repository, not a
string in a blueprint. `cli/skills.ts` hands each entry to Vercel's
[`skills`](https://github.com/vercel-labs/skills), compiled in, the way
`npx skills add` does, so a `source` is anything that CLI takes and a path is
read from the blueprint's own folder. It installs them into a staging folder
first, and a skill core would refuse (`skillProblems` in `agent/skills.ts`,
through the `agents/skills` parser core starts an agent with) fails the run at
its entry, `--dry-run` included, before anything is written.

So a blueprint with a remote skill reaches the network before the install does:
git for a repository, and for a GitHub one named without a `ref`, skills.sh,
whose files the library checks against GitHub's own blob hashes. Telemetry is
off.

A project holds each agent's skills as a `skills` project of its own:
`src/agents/<tenant>/.agents/skills/<name>/`, with `skills-lock.json` beside
them recording where each fetched one came from, so the same CLI checks and
updates them there. A folder is copied and left out of the lock, as `skills`
leaves a local one. A Worker reads no folder, so the project's
`scripts/skills.mjs` writes `skills.ts` from them and its `check` fails when
they disagree; `agent/skills.ts` says how this CLI writes the first one to the
same bytes. The script also refuses a skill core would refuse, since
`npx skills update` brings whatever upstream wrote: it runs the checks
`skillProblems` runs, and `agent/skills.spec.ts` holds the two to the same
verdicts, and the project's `.gitignore` and `.gitattributes` to committing
what they embed.

### A generated file is a real file

`copy.ts.tpl` _is_ `src/copy.ts`, byte for byte. That is the point: the text
this package writes is TypeScript full of template literals, markdown full of
backticked code spans and JSONC full of comments, and as template literals in
`.ts` it was 475 hand-written `` \` `` escapes with no highlighting, no
prettier, no editor feedback and diffs that showed escapes rather than content.
esbuild's `text` loader puts a `.tpl` into the bundle (`scripts/build.mjs`);
three places have to agree that a `.tpl` is text and all three say so — esbuild
there, vite in `vitest.config.ts`, and `tsc` via
`src/shared/templates/tpl.d.ts`. A `.tpl` with no loader is a build error, never
a silent inclusion, which is why the extension is its own.

The extension is **role-last** (`copy.ts.tpl`, not `copy.tpl.ts`) so that
`tsconfig.json`, `eslint.config.js` and all five checks in
`scripts/verify-package.mjs` are untouched: a `.tpl` is not `*.ts`, so nothing
typechecks it, lints it or objects to the extension on its import. It costs the
`overrides` block in `.prettierrc` and the lines in `.gitattributes` — the
second of which is load-bearing, because the loader ships what the checkout
holds and a CRLF clone would write CRLF into every generated project.

`src/shared/templates/render.ts` is how a template varies, and the three forms
are written so that **a template stays valid in the language it writes** — which
is what lets prettier run over it:

- `$UPPER_SNAKE` inline, substituted in one pass. A _name_, a _literal_ (a
  complete quoted literal from `quoted()`, since a description may hold a
  quote), a _phrase_ (a possibly-empty mid-sentence fragment), or a _value_ a
  `text.ts` helper laid out. **A token may not be followed by an uppercase
  letter** — the longest-run match would swallow it.
- `// $block NAME` on a comment line, whose whole line becomes that token's
  text. For the computed pieces. A comment and not a bare `$NAME` line because
  prettier appends a `;` to a class member, appends a `,` to an object
  property, and _collapses_ `[\n$SKILLS\n]`; a comment it leaves where it is.
  And a block cannot stand where the property before it needs a trailing comma,
  since `trailingComma: "none"` strips one before what prettier reads as the
  last property.
- `// $when name` / `// $when !name` / `// $end`, including or dropping what is
  between. **The blank line belongs inside the region** — no generated file has
  two consecutive blank lines, and nothing normalises them, so that convention
  is what makes a dropped region leave exactly one.

Markdown varies by inline token only: prettier splits a list and inserts blank
lines around an `<!-- … -->` between two items, so a region in a `.md.tpl`
would reformat the text it holds.

**The criterion for what may live in a file**: text goes in the `.tpl` when
every variation in it is an inline token at a position whose prettier layout
does not depend on the value, a block, or a whole-region inclusion. It stays
computed — and arrives as a block — when the _structure_ is computed (a varying
number of elements, where which one is last decides the commas) or when
prettier's layout depends on the substituted value: `assigned`, `stringProp`,
`jsonObject`, `mdTable` and a multi-name `namedFrom` all break differently past
the print width. A single-name `namedFrom` never breaks, so those imports are
simply written out.

What holds all of it is the suite that reads `projectFiles` for what it _says_:
`formatting.spec.ts` runs the real prettier over every generated byte across the
print width, `files.spec.ts` pins the exhaustive path list per fixture and the
wiring between files, `src/projects.spec.ts` holds the invariant the regions
depend on, no two consecutive blank lines, and `wrangler.spec.ts`,
`names.spec.ts` and `merge-notes.spec.ts` parse what comes out. **Generated
output is deliberately not pinned as bytes.** A digest per file would fail on
every intended change to the text, which is most changes here, and say only that
something moved; none of the scaffolders this one is measured against pins its
output that way either.

That makes the templates **a use of the train's published class contracts**.
They name core's `StepAgent`, `TaskHost` and `defineAgent`, the harnesses'
`ThinkSessionAgent`, session classes and daemon drivers, plugins' capabilities,
and `createGate`, its adapter, its built-ins and every class they export, and
the config files they write are read by wrangler, eslint, tsc, vitest and
Docker. So none of them can ask for "latest": `src/train.ts` pins each, and a
minor of any means a diff there and a patch here. Nothing validates those pins
locally — `npm install` in a generated project owns semver, and
`.github/workflows/scaffold.yml` is what runs it.

**The compatibility date is one of those pins, not a date somebody picked.**
`WORKERD` names the workerd that `TOOLCHAIN.wrangler`'s floor installs — `npm
view wrangler@<floor> dependencies.workerd` — and `COMPATIBILITY_DATE` is its
release date, derived, because a workerd version _is_ a date and a date is only
honoured by the workerd reading it. So the two move in one edit and cannot drift
apart. `TOOLCHAIN`'s `@cloudflare/vitest-plugin` is the third name in that same
edit: the plugin pins miniflare exactly, miniflare carries a workerd of its own,
and that is the runtime a generated project's `npm test` boots — reading this
same date — so a plugin floor behind `WORKERD` is a project whose tests refuse a
date its deploy accepts. `check-compat-date.mjs` reads the project root's
workerd, which is wrangler's, and the `npm test` leg in `scaffold.yml` boots
miniflare's — but neither reads a _floor_, since an install takes the newest
each range allows, so what holds the two floors on one runtime is this edit and
not a check. It is pinned rather than chased for the reason create-cloudflare
pins it: workerd refuses a date newer than the runtime reading it, so chasing
the newest release breaks every project installed against an older wrangler.
The pin's own failure is the quiet one — going stale — and
`scripts/check-compat-date.mjs` is the answer, run from `scaffold.yml` because
workerd only ever arrives inside a _generated_ project's install and there is
nothing local for it to read. Past the pinned date `nodejs_compat` is on by
default, which is why `nodejs_compat` is not among a generated
`wrangler.jsonc`'s `compatibility_flags`; `train.spec.ts` holds that relation so
the flag cannot quietly become necessary again.

Two rules follow, and breaking either is invisible until somebody's first run:

- **Generated output is already formatted.** The first half of a generated
  project's own `npm run check` is a prettier check, and prettier cannot be
  imported at run time — so the layout rules live in
  `src/shared/templates/text.ts`, and each kind's `formatting.spec.ts` holds them
  to the real prettier, sweeping lengths across the print width because every
  one of those rules is about width. `npm run check` now runs prettier over the
  `.tpl` files too, which is the fast feedback loop; `formatting.spec.ts` over
  the _rendered_ output is still the guarantee, since a `.tpl` is only ever one
  of the shapes it renders into.
- **A capability arrives whole** — the line in `plugins.ts`, the binding in
  `wrangler.jsonc`, the skill on the card. Core checks a plugin's `requires`
  when the agent starts, so two out of three is an agent that throws on its
  first request.
- **A flag arrives whole** too, on this side of the line — the entry in
  `src/cli/args.ts`'s `OPTIONS`, the line in `src/cli/messages.ts`'s `FLAGS`,
  the row in `README.md`. One without the others is a flag that works and
  nothing documents, or one documented and refused; `messages.spec.ts` holds the
  three together.
- **A message is said somewhere.** A string `src/cli/messages.ts` exports and
  nothing reads is a sentence nobody is ever shown, whatever its docstring
  claims, and the exhaustiveness above covers only the flags. So
  `messages.spec.ts` holds every export of that module to being named by a
  module that prints, or composed into a message that is. A question's help is
  printed above its prompt rather than passed to it, because clack's `text()`
  has no help field.

---

## Working here

```bash
npm run check              # prettier, eslint, tsc (typecheck only), esbuild
npm test                   # vitest
npm run schemas            # rewrite schemas/ after a change to the blueprint
npm run verify:package     # the publish gate — read it before changing it
node dist/cli.js           # after a build, what a user sees
```

`npm test` alone will not catch a type error; vitest transpiles specs without
typechecking them. It does build, though: `src/cli.spec.ts` runs the real bin, so
it runs `scripts/build.mjs` first, one esbuild call of about 50 ms that writes
`dist/cli.js` and the `build-meta.json` beside it that the gate reads.

None of those installs anything, so none of them proves a generated project
works. That is the three steps a user takes, and worth running after a change to
a template, once per harness or adapter it touches:

```bash
cd /tmp && node <repo>/dist/cli.js agent claude-code --init-blueprint
node <repo>/scripts/fill-blueprint.mjs agent.claude-code.blueprint.jsonc demo --github
node <repo>/dist/cli.js --blueprint agent.claude-code.blueprint.jsonc --yes
cd /tmp/demo && npm run check && npm test
npx wrangler deploy --dry-run --outdir dist   # builds the image: Docker
```

`.github/workflows/scaffold.yml` runs exactly that on every pull request, two legs
per harness and per adapter, the second turning every choice the starter offers
(the fill script takes each as a flag), with every `@dynamicagents` package the
project depends on installed from its default branch. The train releases in order
— core, then the harnesses, then plugins and the gates packages, then this
package — so those tips are the contracts the templates are written against, and
what a user installs once this publishes. One gate leg keeps the published
packages instead, so a template that needs a gates release npm doesn't have yet
fails there before this ships. What neither can say is that Slack takes the
generated manifest, or that a gate and an agent talk on Cloudflare: only a
deployed gate in a real workspace does.

---

## Publishing

A version bump reaching `main` is what ships it: on the first green Test run for
a commit carrying that version, `.github/workflows/release.yml` calls the train's
release protocol (devkit's `.github/workflows/npm-release.yml`), which
publishes to npm over OIDC and only then cuts the tag. A merge without a bump ships nothing, so
changes batch on `main` until a PR that bumps the version.

Bump with `npm version patch` or `npm version minor`, not by hand: editing
`version` directly leaves `package-lock.json` behind, and `npm ci` does not say
so.

**Moving `TRAIN` is a patch.** `npm create` takes the latest and nothing installs
this package by range, so its version answers only for its own interface: a minor
is a flag, or an answer it takes non-interactively, that breaks. The rest of the
line is the `releases` skill's, installed in the workspaces.

---

## Copilot reviews a pull request once

Opening a pull request ready for review gets it one Copilot review, requested
automatically, and that is the only one it gets. A push asks for nothing, and a
second review happens only when a person requests one by hand.

So **never wait for a second review**: once Copilot's review has landed, answer
it and hand over, because polling for another waits on something that will not
come. Never request one either, since every review is billed. The workspace's
AGENTS.md, under "Pull requests", has how to tell a review has landed and how to
answer it.
