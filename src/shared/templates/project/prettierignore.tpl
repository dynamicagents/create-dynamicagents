node_modules/
/dist/
.wrangler/

# Written by `npm run types`.
worker-configuration.d.ts

# $when agents
# Written on every run: see .gitignore.
/container/
/wrangler.test.json

# Each agent's skills, as their authors and the `skills` CLI wrote them, and
# the module `npm run skills` writes from them with JSON.stringify.
src/agents/*/.agents/
src/agents/*/skills-lock.json
src/agents/*/skills.ts

# $end
# Editor settings belong to whoever opens the project, and may predate it.
.vscode/
.idea/
