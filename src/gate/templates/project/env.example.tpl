# Copy to `.env` and fill in. `npx wrangler deploy --secrets-file .env` uploads
# every line of it with the deploy, and `wrangler dev` reads it on your machine.
# To change one later, `npx wrangler secret put <NAME>`.
#
# The gate's address, its workspace and its admin channel are not here: they are
# in wrangler.jsonc. To run the gate locally, give it others in `.env.local`,
# which `wrangler dev` reads after this file and no deploy uploads. Everything
# but this example file is gitignored.

# From the Slack app's settings: "OAuth & Permissions" has the bot's token, which
# starts with `xoxb-`, once the app is installed. "Basic Information" has the
# signing secret, which proves that a request came from Slack.
SLACK_BOT_TOKEN=
SLACK_SIGNING_SECRET=

# Two Ed25519 private JWKs, each on a single line with a `kid`. `npm run keygen`
# prints both, as the lines to put here.
#
# The first signs every token the gate sends an agent, and the second what the
# gate's own two agents send back to it, and the links to the documents they
# write. Keep them different, so no key signs two kinds of thing. Only the public
# halves are ever served.
GATE_JWT_PRIVATE_KEY=
A2A_SIGNING_KEY=

# There is no credential here for a model, deliberately: the gate's own agents
# reach theirs through the `AI` binding and AI Gateway. README.md says how the
# models are paid for.
