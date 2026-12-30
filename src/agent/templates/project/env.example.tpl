# Copy to `.env` for local `wrangler dev`. In production set each as a secret:
# `wrangler secret put <NAME>`, or `wrangler deploy --secrets-file .env`.
#
# Wrangler loads `.env`, then `.env.local`, then — when you pass `--env <name>` —
# `.env.<name>` and `.env.<name>.local`, each overriding the last. So a staging
# deployment is `.env.staging`, not an edit to wrangler.jsonc. Everything but
# this example file is gitignored.
#
# One caveat: if a `.dev.vars` file exists it wins outright and none of the
# above is read. This project uses `.env`; keep a single file so there is never
# a question which one is live.

# One Ed25519 private JWK, on a single line, signing the card this Worker serves
# and every push-notification callback JWT. It MUST include a `kid`.
# `npm run keygen` fills this line in .env.
#
# Only the matching PUBLIC key is ever exposed, at /.well-known/jwks.json — the
# private half never leaves the Worker, and is never configured anywhere else:
# the Worker derives the public half from it.
A2A_SIGNING_KEY=

# JSON array of the gate origins this deployment accepts calls from, e.g.
# ["https://gate.example.com"]. A property of this deployment, like the
# key. Not a traditional secret, but kept out of wrangler.jsonc so it can differ
# per environment with no code change.
GATE_ORIGINS=

# $when github
# The GitHub account `$TENANT` works as: a fine-grained token with contents and
# pull-request write on the repositories it may touch (and checks and commit
# statuses read, for a pull request's checks). One dedicated account, made for
# the agent, rather than a person's. The token never reaches its containers:
# the egress adds it to each request to GitHub.
GITHUB_TOKEN=

# Who its commits are attributed to: that account's name and email. The name
# falls back to `$TENANT`, and an empty email leaves git to the checkout's own
# config.
GITHUB_NAME=
GITHUB_EMAIL=

# $end
# There is no credential here for the agent's own model, deliberately.
#
# `$TENANT` reaches its model through the `AI` binding and AI Gateway, which
# Cloudflare authenticates for the Worker$CONTAINER_NOTE. There is no key to
# store here and none to rotate, and no AI Gateway token either: the binding
# does not send one. The model is paid for by a key for its provider stored on
# the gateway, or else by the account's AI Gateway credits (Unified Billing).
# A gateway 401 means Authenticated Gateway is switched on for the `default` AI
# Gateway every call goes through, so switch it off.
