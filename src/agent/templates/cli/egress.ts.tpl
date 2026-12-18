import { WorkerEntrypoint } from "cloudflare:workers";
import type { EgressRoute } from "agents/harness/container";
import { createToolServer } from "@dynamicagents/agents-core/mcp/server";
import { $EGRESS_FN } from "@dynamicagents/agents-harnesses/$HARNESS";
// $when github
import { githubSandboxEgress } from "@dynamicagents/agents-plugins/repo-github/egress";
// $end
import {
  sandboxEgress,
  sessionEgress,
  type SandboxEgressRule
} from "@dynamicagents/agents-harnesses/sandbox";

/**
 * What a session's container reaches as the deployment, each host declared by
 * what needs it. `./session.ts`'s config and the entrypoint below build from
 * this one list, so what is intercepted and what serves it cannot disagree.
 *
 * - $LABEL's model, through AI Gateway, which holds the provider's key or bills
 *   the account. The container holds a placeholder, never a credential.
 * $when github
 * - GitHub, `git` and `gh` both, with the `GITHUB_TOKEN` added here. Every
 *   credentialed push is held to what plugins' `/repo-github` allows.
 * $end
 * - The session's own host: core's tools, `ask_user`, the artifacts and the
 *   Definition's, over MCP.
 *
 * **Every other host is reached directly, unrestricted.** A restriction that
 * forgot a host would stop an install dead, inside a `postinstall` whose error
 * names no egress. What that gives up is a bound on exfiltration, and what
 * holds is that the container holds no credential.
 */
export const EGRESS: readonly SandboxEgressRule[] = [
  $EGRESS_FN(),
  // $when github
  githubSandboxEgress({ tokenBinding: "GITHUB_TOKEN", api: true }),
  // $end
  sessionEgress({ toolServer: createToolServer() })
];

/**
 * Where those hosts are intercepted to. `src/index.ts` exports it, which is
 * what puts it on `ctx.exports`.
 */
export class $EGRESS_CLASS extends WorkerEntrypoint<
  Env,
  { routes: readonly EgressRoute[] }
> {
  override fetch(request: Request): Promise<Response> {
    return sandboxEgress(
      request,
      this.ctx.props.routes,
      this.env as unknown as Readonly<Record<string, unknown>>,
      EGRESS
    );
  }
}
