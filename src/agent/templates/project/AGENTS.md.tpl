# AGENTS.md: working in `$TENANT`

One Worker, one agent. $NAME is a **tenant** of this deployment,
reached over A2A at `/a2a` with `params.tenant` set to `$TENANT`. It runs on
$HARNESS_LINE

Almost nothing here is framework. The A2A task, the workflow that runs it, the
Definition and memory are [`@dynamicagents/agents-core`][core]'s;
$FRAMEWORK_LINE What lives here is what
those deliberately refuse to ship: who the agent is when it starts, the
numbers, what it can reach, and its words.

[core]: https://github.com/dynamicagents/agents-core
[harnesses]: https://github.com/dynamicagents/agents-harnesses
[plugins]: https://github.com/dynamicagents/agents-plugins
[think]: https://www.npmjs.com/package/@cloudflare/think

**A paid Cloudflare Workers plan is a requirement**, not a recommendation. There
is no free-tier path in this project.

---

## Where a thing goes

$WHERE_TABLE

If you find yourself writing durable-execution logic here, that is the signal it
belongs in core instead.

**What the agent is lives in its Definition, not in code.** `defaults.ts` is
where it starts, written from the blueprint it was created from; from its first
run, it and the people talking to it edit its soul, skills and MCP servers live
with core's `definition_*` tools, and an edit is kept over the defaults. So a
change to `defaults.ts` reaches the agent at its next deploy only for a part
nobody has edited through it.

### The skills it starts with

Each is a folder in `$DIR/.agents/skills/`. Those fetched from a repository are
recorded in `$DIR/skills-lock.json`, with the commit each came from. That is
the layout the [`skills`](https://github.com/vercel-labs/skills) CLI reads, so
it is how a skill is added, checked, updated and removed, run in the agent's
folder:

```bash
cd $DIR
npx skills add <owner/repo> --skill <name> -a universal --copy -y
npx skills check              # what moved upstream, or was edited here
npx skills update -p -y       # take what moved upstream
npx skills remove <name>
cd -
npm run skills                # then write skills.ts from the folders
```

`-a universal --copy` keeps a skill to that folder: without them, `skills` run
inside a coding agent also links it into that agent's own. A skill written by
hand, or copied from a folder when this project was created, is a folder there
with no entry in the lock, and `skills` leaves it alone. The project's own
`.agents/` and `.claude/` at its root are for whoever works on it, not for this
agent.

A Worker cannot read a folder, so `$DIR/skills.ts` carries the skills as data:
`npm run skills` writes it, and `npm run check` fails when it no longer
matches them. Both refuse a skill core would not start the agent with, such
as one an update brought with a description past its limit, and say why. A
skill reaches the agent at its next deploy, as `defaults.ts` does, unless the
agent edited that skill live. Git keeps a skill's files as they were fetched,
every one of them and byte for byte (`.gitattributes`, `.gitignore`).

---

## Working here

```bash
npm run keygen   # one signing key for this deployment — see .env.example
npm run check    # wrangler types, skills.ts, prettier, eslint, tsc (src and test)
npm test         # vitest, inside real workerd
npm run dev      # $DEV_COMMENT
npm run deploy   # and register the tenant with your gate
```

`npm test` alone will not catch a type error — vitest transpiles specs without
typechecking them — so run `check` before you push. `check` starts with
`wrangler types --check`, which fails on a stale `worker-configuration.d.ts`:
run `npm run types` after adding, renaming or removing a binding or a variable
in `wrangler.jsonc`. A variable's value isn't in those types, so changing one
needs nothing.

### The tests, and what each is for

$TESTS_TABLE

Nothing in the suite reaches the network or a real model: $TEST_WORKER_LINE
A spec that wants a real model needs a recorded cassette, and
`@dynamicagents/agents-core/testing` ships the recorder; it is deliberately not
wired up here.

---

## Two things that are easy to get wrong

**1. Cancellation is decided by the guarded write, never by a probe.** Core's
task ledger flips a task to `canceled` in one guarded write, and every later
write is refused against it and says so. Read those answers. Calling `getTask`
first and acting second reopens a window in which a cancel lands and the
gate still gets a `completed` callback.

**2. A migration tag is applied once, ever.** Anything appended to a tag already
deployed is never applied, and the failure surfaces at the first request or at
the next deploy. Always add a new tag — `wrangler.jsonc` carries the detail,
including what it takes to actually free a deleted class's storage.

---

## Adding a second agent to this Worker

This project was generated as one agent in its own Worker, which is what makes
it simple: one bundle, one config, one deployment, and nothing shared with
anybody else's agent. Nothing stops it holding more, though. A tenant is
required on every request either way, so mounting a second agent is additive
rather than a redesign.

Two generated projects merge mechanically because of how they are laid out:
everything specific to an agent is in its own directory, including its numbers
and, on a CLI, its container's daemon; outside that directory the support files
(the toolchain config, `src/copy.ts`, a `think` agent's `src/model.ts`, the
container files) are identical in every generated project that has them, and
what is left is the short list of wiring points below; and every class and
binding name derives from the tenant id, so two agents with different tenant ids
cannot collide and nothing has to be renamed.

To bring another generated agent in:

$MERGE_TABLE

Then `npm run types && npm run check && npm test`.

**$MERGE_CAVEAT**

A tenant id is a public identifier: a gate registers against it and it
rides in a JWT claim, so renaming one is a re-registration, not a refactor. Pick
the directory and the id once.
