node_modules/
/dist/
.wrangler/
*.tsbuildinfo
*.log

# Secrets. `.env.example` is the one file here that is committed.
.env
.env.*
!.env.example

# Written by `npm run types` from wrangler.jsonc.
worker-configuration.d.ts

# $when agents
# Written on every run: each container's daemon by `scripts/build-daemon.mjs`,
# and the test pool's configuration by `scripts/test-wrangler-config.mjs`.
/container/
/wrangler.test.json

# $end
.DS_Store
# $when agents

# Each agent's skills are committed whatever their files are called, since
# `skills.ts` holds every one, but for what `scripts/skills.mjs` leaves out.
!src/agents/*/.agents/skills/**
src/agents/*/.agents/skills/**/.DS_Store
src/agents/*/.agents/skills/**/Thumbs.db
src/agents/*/.agents/skills/**/.git
src/agents/*/.agents/skills/**/__pycache__/
src/agents/*/.agents/skills/**/node_modules/
# $end
