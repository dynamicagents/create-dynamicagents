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

# Written on every run: each container's daemon by `scripts/build-daemon.mjs`,
# and the test pool's configuration by `scripts/test-wrangler-config.mjs`.
/container/
/wrangler.test.json

.DS_Store
