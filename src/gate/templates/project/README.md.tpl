# $APP_NAME

A Dynamic Agents gate on Slack. Its address is `PUBLIC_ORIGIN` in
[`wrangler.jsonc`](wrangler.jsonc).

It is one Cloudflare Worker that takes what people write in one Slack workspace to
the agents registered with it, and brings their replies back. Built on
[`@dynamicagents/gates-core`](https://github.com/dynamicagents/gates-core),
scaffolded with `npm create dynamicagents`.

- **Agents Admin** answers in the admin channel. It registers agents, says which
  channels each one is in, and makes their avatars. Whoever can post in that
  channel administers every agent, so keep it private.
- **Onboarding** answers whoever sends the app a direct message.
- **Your agents** are Workers of their own. In a channel one is allowed in, people
  call it by writing its name.

> **A paid Cloudflare Workers plan is required.** There is no free-tier
> configuration of this project.

---

## Quick start

### 1. Create the Slack app

Open [api.slack.com/apps?new_app=1](https://api.slack.com/apps?new_app=1), choose
**From a manifest**, pick the workspace `$TEAM_ID`, and paste
[`slack-app-manifest.json`](slack-app-manifest.json) over what is there. Then
**Install App** puts it in the workspace. Slack may say that a URL isn't verified:
step 4 does that, once there is something at it.

### 2. Fill in `.env`

On first setup, copy `.env.example` to `.env`.

```bash
npm run keygen     # fills both signing keys in .env
```

The other two values are in the app's settings, and [`.env.example`](.env.example)
says where.

The two agents also need their models paid for, with a key on AI Gateway or with
Unified Billing: see [Paying for the models](#paying-for-the-models).

### 3. Check it, and deploy

```bash
npm run check      # types, format, lint, typecheck
npm test           # a signed Slack message in, a reply out, for both agents
npx wrangler login
npx wrangler deploy --secrets-file .env
```

$DEPLOY_NOTE

From then on `npm run deploy` is enough: the secrets stay on the Worker.

### 4. Finish in Slack

1. In the app's settings, under **Event Subscriptions**, have Slack verify the
   request URL, and save.
2. In the admin channel, type `/invite` and pick the app.
3. Say hello there, and Agents Admin answers. Send the app a direct message, and
   onboarding does.

If nothing answers, `npx wrangler tail` shows what the gate makes of each message. If
the answer is "I couldn't finish that request", see whether its model is
[paid for](#paying-for-the-models).

---

## Add an agent

Create one with `npm create dynamicagents@latest agent think -- --init-blueprint`,
or on another harness, and follow its README. It has to accept this gate, so its
`.env` holds this gate's `PUBLIC_ORIGIN`, exactly as
[`wrangler.jsonc`](wrangler.jsonc) has it:

```bash
GATE_ORIGINS=["<PUBLIC_ORIGIN>"]
```

Once it is deployed, paste this in the admin channel, with a name for it, and with
the address and the tenant id its own README gives:

```text
$REGISTRATION_MESSAGE
```

People write that name to call it, so no two agents here share one, and `admin` and
`onboarding` are taken.

Type the channel's `#` yourself and pick it from the list: Agents Admin needs the
link that makes, not the name. Then `/invite` the app to that channel too, and
write the agent's name in a message there.

**An agent created with `create-dynamicagents` 0.8.5 or older** needs one more line,
when it and this gate are on `workers.dev` in one Cloudflare account. Without it
Cloudflare answers their calls to each other with a 404. Add this to the agent's
`wrangler.jsonc` and deploy it:

```jsonc
"compatibility_flags": ["global_fetch_strictly_public"],
```

---

## Moving to $MOVE_TITLE

**Every agent starts fresh.** An agent knows the gate by its address, and keeps its
sessions, its memory and what people changed in it for that address alone. The same
goes for Agents Admin and onboarding. What the gate itself knows stays: the agents,
their channels and their domains.

Pick a moment when no agent is working, since a task under way can't report back.

1. In each agent's `.env`, add the new address to `GATE_ORIGINS`, beside this one.
   Then run `npx wrangler deploy --secrets-file .env` there.
2. In [`wrangler.jsonc`](wrangler.jsonc), change `PUBLIC_ORIGIN` to the new address,
   and $MOVE_ROUTE.
   The domain has to be on the same Cloudflare account.

   ```jsonc
   "workers_dev": false,
   "routes": [{ "pattern": "gate.example.com", "custom_domain": true }],
   ```

3. Run `npm run format`, `npm run check` and `npm run deploy`.
4. In the Slack app's settings, change the host of both request URLs, under **Event
   Subscriptions** and **Interactivity & Shortcuts**, and save each. Change them in
   `slack-app-manifest.json` too.
5. In each agent's `.env`, remove the old address from `GATE_ORIGINS`, and deploy it
   as in step 1.

The old address stops answering at step 3, so ask Agents Admin for new avatars for
the agents it made one for, and expect links to older documents to stop working.

---

## Paying for the models

There is no model key in this project. The two agents reach their models through AI
Gateway, on the account's `default` gateway, and there are two ways to pay for them:

- **Your own key.** Store the provider's key on that gateway, under
  [**Provider Keys**](https://developers.cloudflare.com/ai-gateway/configuration/bring-your-own-keys/),
  and the provider bills you.
- **Unified Billing.** With no key stored, the account's AI Gateway credits pay. The
  dashboard sells them on the **AI Gateway** page:
  [**Credits Available**, then **Manage**](https://developers.cloudflare.com/ai-gateway/features/unified-billing/#load-credits).
  **Require provider credentials** has to be off on the gateway, or every call is
  refused with error 2044.

This gate uses $MODELS.
The avatar one is used only when somebody asks Agents Admin for an avatar, and is paid
for in the same way.

---

## The files you will actually edit

| file                                                 | what it decides                                                                              |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [`src/config.ts`](src/config.ts)                     | Its two agents' models, what is added to their souls, and how long tasks and questions wait. |
| [`wrangler.jsonc`](wrangler.jsonc)                   | Its address, its workspace and its admin channel.                                            |
| [`slack-app-manifest.json`](slack-app-manifest.json) | The Slack app: its name, its permissions, its events and its two URLs.                       |

[`AGENTS.md`](AGENTS.md) is the rest: where everything goes, and the few things that
are easy to get wrong.

## Running it locally

Slack can't reach your machine, so a gate you develop on needs a tunnel, and a Slack
app and an admin channel of its own.

1. In a terminal of its own, run the tunnel, and leave it running. It prints its
   address.

   ```bash
   npx wrangler tunnel quick-start http://localhost:8787
   ```

2. Create a second Slack app as in [step 1](#1-create-the-slack-app), with the host of
   both request URLs changed to the tunnel's in what you paste. As the manifest has
   them, that app would send its messages to the deployed gate.
3. Put this gate's values in `.env.local`, which no deploy uploads:

   ```bash
   PUBLIC_ORIGIN=https://<the-tunnel>.trycloudflare.com
   SLACK_TEAM_ID=T…
   ADMIN_CHANNEL_ID=C…
   SLACK_BOT_TOKEN=xoxb-…
   SLACK_SIGNING_SECRET=…
   ```

4. Run `npm run dev`, then do [step 4](#4-finish-in-slack) for that app.

**Another tunnel is another address.** Put it in `PUBLIC_ORIGIN` and restart the dev
server, which reads `.env.local` only when it starts. Then change the host of both
request URLs in that app's settings, under **Event Subscriptions** and
**Interactivity & Shortcuts**, have Slack verify the first again, and save each.

## Updating

This gate's four `@dynamicagents` packages are released to work together, so take
their newest together:

```bash
npm install @dynamicagents/gates-core@latest @dynamicagents/gates-adapters@latest \
  @dynamicagents/gates-builtins@latest @dynamicagents/agents-core@latest
npm update         # and what they bring, the model families included
npm run types
npm run check && npm test
npm run deploy
```

If npm stops with `ERESOLVE`, one of them doesn't take another's newest yet. Nothing
was changed: run it again once that one has a release.

## License

Yours.
