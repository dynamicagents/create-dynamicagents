# $NAME

$DESCRIPTION

A Dynamic Agent on Cloudflare Workers: zero-trust A2A, a durable task
lifecycle, and a session per A2A context, $HARNESS_PHRASE Built on
[`@dynamicagents/agents-core`](https://github.com/dynamicagents/agents-core),
scaffolded with `npm create dynamicagents`.

- **One Worker, one agent.** This deployment serves exactly this agent, as the
  A2A tenant `$TENANT`.
- **It steers.** A message sent while the agent is working is folded into that
  work, not queued behind it.
- **It is its own.** What it is, its soul, skills and MCP servers, is a
  Definition it and its people edit live; its memory is one for every
  A2A context of a caller.$CAPABILITIES

> **A paid Cloudflare Workers plan is required.** There is no free-tier
> configuration of this project.

---

## Quick start

```bash
npm run keygen     # one Ed25519 key for this deployment
```

Put the private JWK in `.env` as `A2A_SIGNING_KEY`, and the gate origins you
accept calls from in `GATE_ORIGINS`.$GITHUB_SECRETS [`.env.example`](.env.example)
says what each one is. Its model, `$MODEL_ID`, is paid for through AI Gateway:
by a key for its provider stored on the `default` gateway, or else by the
account's [AI Gateway credits](https://developers.cloudflare.com/ai-gateway/features/unified-billing/#load-credits).
One of the two has to be in place before its first turn.

```bash
npm run check      # types, skills, format, lint, typecheck
npm test           # the suite, in real workerd
npm run dev        # $DEV_COMMENT
```

To ship, set the same secrets with `wrangler secret put` (or push the file with
`npx wrangler deploy --secrets-file .env`) and:

```bash
npm run deploy
```

$REGISTER_LEAD

$REGISTRATION

On a gate with Agents Admin, such as one `npm create dynamicagents gate slack`
wrote, that is one message in the gate's admin channel. Paste this there, with
this Worker's address in place of the one here:

```text
$REGISTRATION_MESSAGE
```

The name after `Register the agent` is what people write to call it, and each agent
on a gate has its own, so pick another if that one is taken. The tenant id stays
`$TENANT`, whatever the name.

Type the channel's `#` yourself and pick it from the list: Agents Admin needs the
link that makes, not the name.

A tenant is required on every request: there is no default agent and no
implicit routing. The card at `/.well-known/agent-card.json` describes the
deployment; the agent's own card comes from `GetExtendedAgentCard` with that
tenant id.

**Keep one origin.** Core derives the card's URL, its `jku` and the token
audience from the origin a request arrives on, so a second origin advertises a
second audience and a token minted for one will not verify against the other.
`wrangler.jsonc` says what to change when you move to a domain of your own.

---

## The files you will actually edit

$FILES_TABLE

[`AGENTS.md`](AGENTS.md) is the rest: where everything goes, what the tests
pin, the two invariants worth knowing, and how to bring a second agent into this
Worker later.

## License

Yours.
