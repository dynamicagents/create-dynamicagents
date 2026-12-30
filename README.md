# create-dynamicagents

Create gates, leaders and agents on
[Dynamic Agents](https://github.com/dynamicagents).

```bash
npm create dynamicagents@latest
```

It asks what you want to build, what it runs on and where its blueprint is.
Either way you get a complete, deployable project, in a Cloudflare Worker of its
own. Leaders are a work in progress; follow them at
[dynamicagents.dev](https://dynamicagents.dev).

An **agent** is one agent, with its own wrangler config, bindings, migration tag
and signing key, reached over A2A as its own tenant, with a session per A2A
context. It runs on a harness:

| harness       | how each A2A context runs                                                    |
| ------------- | ---------------------------------------------------------------------------- |
| `think`       | Think's loop, in a Durable Object, its files in that object's workspace      |
| `claude-code` | Claude Code, in a container of its own, its model reached through AI Gateway |
| `codex`       | Codex, in a container of its own, its model reached through AI Gateway       |

A **gate** is where people reach your agents. It takes what they write to the
agents it knows, and brings the replies back. It comes with two agents of its
own: Agents Admin, which registers the others and says where each may be used,
and onboarding, which answers whoever writes to it directly. It has an adapter:

| adapter | where people reach it                                           |
| ------- | --------------------------------------------------------------- |
| `slack` | A Slack app, in one workspace's channels and in direct messages |

Requires Node 26 or later, and a **paid Cloudflare Workers plan**: the models a
generated project runs on are not served on the free tier, and neither are
containers or Browser Rendering. There is no free-tier path. Every model is
billed through AI Gateway, from the account's credits or a key stored on the
gateway, so a generated project holds no model credential. Deploying a
Claude Code or Codex agent builds its container image, which needs a running
Docker daemon.

The CLI itself has no dependencies: `npm create` downloads one package, runs it,
and the only install it then does is the one for the project it wrote.

## Generate, fill, create

An agent or a gate is created from a **blueprint**, a `.jsonc` file saying what
it is. An agent's has its name, its card, its soul and skills, its model and what
it can reach. A gate's has its name and address, its Slack app, and what its own
two agents run on. There is no default one, on purpose: what a project is gets
decided once, up front, rather than patched into it later.

```bash
# 1. Write a starter, agent.<harness>.blueprint.jsonc, in this directory.
npm create dynamicagents@latest agent claude-code -- --init-blueprint

# 2. Fill it in, by hand or with a coding agent.

# 3. Check it, then create the project from it.
npm create dynamicagents@latest -- \
  --blueprint agent.claude-code.blueprint.jsonc --dry-run
npm create dynamicagents@latest -- \
  --blueprint agent.claude-code.blueprint.jsonc --yes
```

A gate is the same three steps, with `gate slack` in the first and
`gate.slack.blueprint.jsonc` after it.

A blueprint says its own kind, and its harness or adapter, so the last step
doesn't have to. Say them there too, `agent claude-code -- --blueprint <file>`,
and a blueprint for anything else is refused.

The starter is written to be filled in by a person or by an agent: every field
is in it, with a comment saying what it takes, the recommended models among
them, and a `"TODO:"` wherever only its author can say what goes. Its
`$schema` points at the published schema for its kind and what it runs on, like
`schemas/agent.codex.schema.json`, which editors check it against. A run
on a blueprint that is not ready lists every problem at once, each with its line
and column, so it can be fixed in one pass.

Run with no arguments, it asks for the kind, the harness or adapter, and the
blueprint's path; leaving the path empty writes a starter in the current directory.

The `--` is npm's, not ours: without it, npm keeps the flags for itself.

| flag               | what it answers                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| `--init-blueprint` | Write a starter blueprint into `--dir`, or the current folder, and stop.                           |
| `--blueprint`      | The blueprint to create from, which says what to build.                                            |
| `--dir`            | The folder to write in, or name it third: `agent think support`. Defaults to the blueprint's name. |
| `--yes`            | Do not ask for confirmation.                                                                       |
| `--dry-run`        | Check the blueprint, print what would be written, and write nothing.                               |
| `--help`           | Usage, the three steps, and every flag. Also `-h`.                                                 |
| `--version`        | The version that would run. Also `-v`.                                                             |

### Skills

A blueprint names an agent's skills rather than holding them, each as the
[`skills`](https://github.com/vercel-labs/skills) CLI would take it: a folder,
read from the blueprint's own, or a repository, with `skill` naming one when it
holds several and `ref` pinning a branch, tag or commit.

```jsonc
{
  "definition": {
    "skills": [
      { "source": "./skills/cite-pages" },
      {
        "source": "vercel-labs/agent-skills",
        "skill": "web-design-guidelines"
      },
      {
        "source": "acme/handbook-skills",
        "skill": "quote-pages",
        "ref": "v1.2.0"
      }
    ]
  }
}
```

Creating the project fetches them, and so does `--dry-run`, so a private
repository needs git's own sign-in, `gh`'s or SSH. Each has to pass the checks
core starts an agent with. In the project, an agent's skills are folders in
`src/agents/<tenant>/.agents/skills/`, and its `skills-lock.json` records where
each fetched one came from, so `npx skills check` and `npx skills update` work
there. The generated `AGENTS.md` has the commands.

## What you get

For an agent:

```
support/
  src/agents/support/   the agent: its card, its Definition defaults, its skills,
                        its config, its host and agent, its session, and for a
                        CLI its egress and its container's daemon
  src/index.ts          one Worker, this agent mounted as the tenant `support`
  wrangler.jsonc        its own bindings, its own migration v1
  Dockerfile            for a CLI agent, the image its sessions run in
  test/                 its wiring, the edge, and on think the A2A lifecycle
```

Copy `.env.example` to `.env` on first setup and run `npm run keygen` to fill the
signing key. Fill in the remaining values and run `npm run deploy`. The generated
`README.md` carries the rest, and its `AGENTS.md` carries the rules, including
how to bring a second generated agent into the same Worker later.

For a gate:

```
acme-gate/
  src/index.ts              installs the gate and its two agents
  src/config.ts             their models, what is added to their souls, and how
                            long tasks and questions wait
  wrangler.jsonc            its address, its workspace, its bindings
  slack-app-manifest.json   the Slack app, ready to paste into Slack
  test/                     a signed Slack message in, a reply out, for both
```

Its `README.md` goes from creating the Slack app to the first message, then
through adding an agent, moving to a domain of your own and paying for the
models. An agent and a gate can start on `workers.dev`, each under its own name
in your account.

The directory may already exist as long as it is empty. These do not count as
content, so a repository you made with `git init` first is fine, as is one an
editor or Finder has already touched:

`.git` · `.hg` · `.svn` · `.gitkeep` · `.keep` · `.idea` · `.vscode` ·
`.DS_Store` · `Thumbs.db` · `desktop.ini`

The project is written around them: nothing of yours is moved or removed.
Anything else in there and it asks you for a different directory.

## License

Apache 2.0.
