# AGENTS.md: working in `$NAME`

One Worker, one gate, on one Slack workspace. It has two source files, and almost
nothing here is framework:

- [`@dynamicagents/gates-core`][core] is the gate: routing, tasks, deadlines,
  questions and the registry.
- [`@dynamicagents/gates-adapters`][adapters] is everything about Slack.
- [`@dynamicagents/gates-builtins`][builtins] is the gate's own two agents, Agents
  Admin and onboarding.

What lives here is what those can't know: which workspace, which address and which
models.

[core]: https://github.com/dynamicagents/gates-core
[adapters]: https://github.com/dynamicagents/gates-adapters
[builtins]: https://github.com/dynamicagents/gates-builtins
[defaults]: https://github.com/dynamicagents/gates-core#defaults

**A paid Cloudflare Workers plan is a requirement**, not a recommendation. There
is no free-tier path in this project.

---

## Where a thing goes

| You are changing…                                                                         | It goes in                                                 |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| a built-in agent's model, or what is added to its soul                                    | `BUILTINS` in `src/config.ts`                              |
| how long a task or a question waits, how long a task is kept, and what one session covers | `options` in `src/index.ts`, over [the defaults][defaults] |
| the address, the workspace, the admin channel                                             | `vars` in `wrangler.jsonc`                                 |
| the Slack app's name, permissions or events                                               | `slack-app-manifest.json`, and the app's settings          |
| which agents there are, and where                                                         | nothing here: tell Agents Admin, in Slack                  |
| how the gate routes, waits, stops or asks                                                 | **`@dynamicagents/gates-core`**, not here                  |
| how a message or a form looks in Slack                                                    | **`@dynamicagents/gates-adapters`**, not here              |
| what Agents Admin or onboarding can do                                                    | **`@dynamicagents/gates-builtins`**, not here              |

If you find yourself handling a Slack event or writing to the registry here, that is
the signal it belongs in one of the packages instead.

---

## Working here

```bash
npm run keygen   # both signing keys, as lines for .env
npm run check    # wrangler types, prettier, eslint, tsc (src and test)
npm test         # vitest, inside real workerd
npm run dev      # local, behind a tunnel: see README.md
npm run deploy
```

`npm test` alone will not catch a type error, since vitest transpiles specs without
typechecking them, so run `check` before you push. `check` starts with
`wrangler types --check`, which fails on a stale `worker-configuration.d.ts`: run
`npm run types` after adding, renaming or removing a binding or a variable in
`wrangler.jsonc`. A variable's value isn't in those types, so changing one needs
nothing.

The suite runs on `wrangler.jsonc` as it is: a signed Slack message goes in at the
gate's own address, and the reply comes out, for both agents. Slack is stubbed and
the model scripted, so nothing reaches the network. A real model and a real
workspace are only ever tried on a deploy.

---

## Things that are easy to get wrong

**1. The address is an identity.** Agents trust the gate by `PUBLIC_ORIGIN`, compared
letter by letter, and keep what they know of it under that address. So it changes
only as a move, together with the Worker's route, the Slack app's two URLs and every
agent's `GATE_ORIGINS`. README.md has the order.

**2. The admin channel is the permission.** Whoever can post in it can register an
agent, approve a domain and delete either. Nothing else checks who is asking.

**3. A gate keeps its workspace.** Every channel and person it stores belongs to
`SLACK_TEAM_ID`. For another workspace, create another gate.

**4. A migration tag is applied once, ever.** Anything appended to a tag already
deployed is never applied, and the failure surfaces at the first request or at the
next deploy. Always add a new tag.

**5. A Workflow keeps its name.** Names are shared by the whole Cloudflare account,
and a deploy takes over one that another Worker owns without a word. Each here starts
with this Worker's name, and a renamed one is a new one that starts empty.

**6. A class is exported under the name `wrangler.jsonc` gives it.** Cloudflare finds
each one among the exports of `src/index.ts`. The two session classes are exported and
bound nowhere, on purpose.

**7. A new signing key needs a new `kid`.** Agents keep the public half of the gate's
key by it. A new `A2A_SIGNING_KEY` also ends every link to a document written so far.
