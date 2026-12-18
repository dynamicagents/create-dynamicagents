import { $SESSION_BASE as $SESSION_ALIAS } from "@dynamicagents/agents-harnesses/$HARNESS";
import {
  DEFAULT_INSTALL_PLAN,
  type SandboxObjectConfig
} from "@dynamicagents/agents-harnesses/sandbox";
import { INSTANCE } from "./config";
import { EGRESS } from "./egress";

/**
 * One A2A context's $LABEL session, in a container of its own whose daemon
 * runs `./daemon.ts`. Its base is the harness's, imported under another name so this
 * class can carry the name its binding resolves.
 *
 * A message that arrives while a run is working is steered into it rather than
 * queued behind it, and an idle session compacts before its prompt cache lapses
 * and reclaims its container after a week: all of that is the harness's. What is
 * here is the container: its size, what it reaches, and where its disk is kept.
 */
export class $SESSION_CLASS extends $SESSION_ALIAS<Env> {
  protected sandboxConfig(): SandboxObjectConfig {
    return {
      label: "$TENANT",
      // The driver `./driver.ts` serves answers to this id.
      adapter: "$HARNESS",
      instance: INSTANCE,
      installPlan: DEFAULT_INSTALL_PLAN,
      // What every command in the container runs under: an `exec`, an install,
      // the session. `CI` and `HUSKY=0` because a cloned repository's install
      // would otherwise install its git hooks, and every commit the session
      // makes would run them. `--use-openssl-ca` because Node keeps its own CA
      // list, and an intercepted HTTPS host is signed by the runtime's CA, which
      // the container trusts in the system store.
      env: {
        // $when github
        ...gitAuthor(this.env),
        // $end
        CI: "1",
        HUSKY: "0",
        DISABLE_AUTOUPDATER: "1",
        NO_COLOR: "1",
        FORCE_COLOR: "0",
        NPM_CONFIG_FUND: "false",
        NPM_CONFIG_AUDIT: "false",
        NPM_CONFIG_PROGRESS: "false",
        NPM_CONFIG_UPDATE_NOTIFIER: "false",
        WRANGLER_SEND_METRICS: "false",
        LANG: "C.UTF-8",
        NODE_OPTIONS: "--use-openssl-ca"
      },
      egress: {
        entrypoint: this.ctx.exports.$EGRESS_CLASS,
        // A session reaches itself through this binding.
        self: "$SESSION_BINDING",
        rules: EGRESS
      },
      // The container's disk, kept in R2 between runs: a session's checkout
      // and its uncommitted work survive the container stopping. One prefix per
      // agent, so a merged Worker can share the bucket.
      backups: {
        binding: "SANDBOX_BACKUPS",
        prefix: "$TENANT/",
        gateway: this.ctx.exports.DirectoryBackupGateway
      }
    };
  }
}
// $when github

/**
 * Who a commit is attributed to: the account the `GITHUB_TOKEN` belongs to, as
 * `GITHUB_NAME` and `GITHUB_EMAIL` say. Git reads these over any config a
 * checkout carries.
 */
function gitAuthor(env: Env): Record<string, string> {
  const name = env.GITHUB_NAME || "$TENANT";
  return {
    GIT_AUTHOR_NAME: name,
    GIT_COMMITTER_NAME: name,
    // An empty email is git's fatal "empty ident"; unset, git falls back to
    // what the checkout's own config says.
    ...(env.GITHUB_EMAIL
      ? {
          GIT_AUTHOR_EMAIL: env.GITHUB_EMAIL,
          GIT_COMMITTER_EMAIL: env.GITHUB_EMAIL
        }
      : {})
  };
}
// $end
