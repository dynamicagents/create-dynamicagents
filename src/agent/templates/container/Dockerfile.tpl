# A session image: one container per caller per A2A context, driven by its
# session's Durable Object through the harness daemon, which runs the CLI.
#
# What `@dynamicagents/agents-harnesses/sandbox` requires of an image is in its
# README: the `agent` user owning /workspace, setpriv, timeout, an `env` that
# takes `-C`, git, update-ca-certificates, sandbox-shim, and a root-owned
# session skeleton. The rest is what a repository needs to build: Node, a C
# toolchain for native modules, and ripgrep.
#
# Each `containers[]` entry in wrangler.jsonc builds its own image from this
# file, its `build_vars` choosing the CLI and the daemon, so one file serves
# every agent in the Worker. wrangler builds for linux/amd64 and rejects any
# other `--platform`, so never set one here. Every layer is cold start; add to
# it deliberately. Deploying needs a running Docker daemon.

# `sandbox-shim`, which `@cloudflare/sandbox`'s `Files` and `DirectoryBackup`
# run through. Its tag is the `@cloudflare/sandbox` this project installs, and
# `npm run check` fails when the two differ.
FROM docker.io/cloudflare/sandbox:$SANDBOX_VERSION AS shim

# The tag is `.nvmrc`'s major: an agent building on one Node and CI running
# another reports "passed in the sandbox, failed in CI". `npm run check` reads
# this line and the guard below.
FROM docker.io/node:$NODE_MAJOR-trixie-slim

# `procps` for `pkill`, which a cancelled command is ended with. `xxd` is its
# own package on Debian 13, and the model reaches for it unprompted.
RUN DEBIAN_FRONTEND=noninteractive apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    ripgrep \
    procps \
    xxd \
    make \
    g++ \
    python3 \
  && rm -rf /var/lib/apt/lists/*

COPY --from=shim /usr/local/bin/sandbox-shim /usr/local/bin/sandbox-shim

# pnpm and yarn for a repository that pins one, as `packageManager` does. Named
# rather than a bare `corepack enable`, which shims `npm` too and puts a network
# round trip in front of every `npm ci` in a repository with no pin.
RUN npm i -g --no-fund --no-audit corepack@0.36.0 \
  && corepack enable pnpm yarn

# Claude Code, for an image whose `build_vars` name `CLAUDE_CODE_VERSION`: the
# version the claude-code harness verified, and `npm run check` fails when the
# two differ, since the harness's egress and stream parser are written against
# one version's traffic. The `postinstall` is the install, and a global install
# never reads `allowScripts`, so `--allow-scripts` approves it here.
ARG CLAUDE_CODE_VERSION=""
RUN if [ -n "${CLAUDE_CODE_VERSION}" ]; then \
      npm i -g --no-fund --no-audit \
        --allow-scripts=@anthropic-ai/claude-code \
        "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" \
      && claude --version; \
    else \
      echo "no CLAUDE_CODE_VERSION build arg: this image has no Claude Code"; \
    fi

# Codex, for an image whose `build_vars` name `CODEX_VERSION`, pinned the same
# way to the version the codex harness verified.
ARG CODEX_VERSION=""
RUN if [ -n "${CODEX_VERSION}" ]; then \
      npm i -g --no-fund --no-audit "@openai/codex@${CODEX_VERSION}" \
      && codex --version; \
    else \
      echo "no CODEX_VERSION build arg: this image has no Codex"; \
    fi

# `gh`, for an agent with the `github` capability. It reaches the API through
# the egress, which intercepts `api.github.com` and adds the token: `gh` holds a
# placeholder, never the credential.
ARG GH_VERSION=""
ARG GH_SHA256=""
RUN if [ -n "${GH_VERSION}" ]; then \
      curl -fsSL -o /tmp/gh.tar.gz \
        "https://github.com/cli/cli/releases/download/v${GH_VERSION}/gh_${GH_VERSION}_linux_amd64.tar.gz" \
      && echo "${GH_SHA256}  /tmp/gh.tar.gz" | sha256sum -c - \
      && tar -xzf /tmp/gh.tar.gz -C /tmp \
      && install -m 0755 "/tmp/gh_${GH_VERSION}_linux_amd64/bin/gh" /usr/local/bin/gh \
      && rm -rf /tmp/gh.tar.gz "/tmp/gh_${GH_VERSION}_linux_amd64" \
      && gh --version; \
    else \
      echo "no GH_VERSION build arg: this image has no GitHub CLI"; \
    fi

# The agent, which every command, install and session runs as, and which owns
# the checkouts. The skeleton every session's home starts as is root's, so a
# session starts from this image rather than from what an earlier one left.
RUN useradd --create-home --home-dir /home/agent --uid 10001 --user-group \
      --shell /bin/bash agent \
  && mkdir -p /workspace /etc/da/skel \
  && chown agent:agent /workspace

# Fail the build, not the first session, on a missing requirement. One
# `command -v` per name: `RUN` is dash, whose `command -v` reads one operand.
RUN node -e "const m=Number(process.versions.node.split('.')[0]); if (m < $NODE_MAJOR) { console.error('this image needs Node >= $NODE_MAJOR, found ' + process.versions.node); process.exit(1); }" \
  && git --version \
  && rg --version | head -n1 \
  && command -v setpriv \
  && command -v timeout \
  && command -v pkill \
  && command -v update-ca-certificates \
  && command -v corepack \
  && command -v pnpm \
  && command -v yarn \
  && env -C / true \
  && test -x /usr/local/bin/sandbox-shim

# The daemon for this image's agent, `container/<DAEMON>.mjs`, which
# `scripts/build-daemon.mjs` bundles from `src/agents/<DAEMON>/daemon.ts`.
# Unset, the COPY names a file that does not exist and the build fails.
ARG DAEMON=""
COPY container/${DAEMON}.mjs /opt/da/daemon.mjs

ENV LANG=C.UTF-8
WORKDIR /workspace

# The daemon runs as the agent, holding one capability that grants nothing
# here, so Linux refuses agent processes its `/proc/<pid>/environ`, where the
# harness's token is. `--disable-sigusr1` keeps the CLI, the same user, from
# signalling it to open Node's inspector. It refuses to start any other way:
# `@dynamicagents/agents-harnesses/sandbox/daemon` says why.
ENTRYPOINT ["setpriv", "--reuid=10001", "--regid=10001", "--init-groups", \
  "--inh-caps=-all,+net_bind_service", "--ambient-caps=+net_bind_service", \
  "--bounding-set=-all,+net_bind_service", "node", "--disable-sigusr1", \
  "/opt/da/daemon.mjs"]
