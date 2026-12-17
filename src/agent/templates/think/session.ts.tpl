import type { TurnConfig, TurnContext } from "@cloudflare/think";
import type { AgentPlugin } from "@dynamicagents/agents-core";
import { ThinkSessionAgent } from "@dynamicagents/agents-core/agent";
import { agentModel, transientChatError, withReasoning } from "@/model";
import {
  COMPACT_AFTER_TOKENS,
  KEEP_RECENT_TOKENS,
  MODEL_ID,
  REASONING_EFFORT
} from "./config";
import { plugins } from "./plugins";

/**
 * One A2A context's conversation, on Think: a facet of `./agent.ts`'s object,
 * so it needs no binding and no migration, only its export from
 * `src/index.ts`. Its files are Think's own workspace, in this facet's SQLite,
 * so there is no container.
 *
 * A message that arrives while a run is working is steered into it at the next
 * step rather than queued behind it: that is core's, and so are the soul,
 * memory and tools every turn reads from the agent's Definition.
 */
export class $SESSION_CLASS extends ThinkSessionAgent<Env> {
  protected readonly compactAfterTokens = COMPACT_AFTER_TOKENS;
  protected readonly keepRecentTokens = KEEP_RECENT_TOKENS;

  getModel() {
    return agentModel(
      this.env,
      { modelId: MODEL_ID, name: this.name },
      { agent: "$TENANT", taskId: this.turnTaskId() }
    );
  }

  /** The turn core configures, at the reasoning effort `./config.ts` sets. */
  override async beforeTurn(ctx: TurnContext): Promise<TurnConfig | void> {
    return withReasoning(await super.beforeTurn(ctx), REASONING_EFFORT);
  }

  override getPlugins(): AgentPlugin<Env>[] {
    return plugins(this.env);
  }

  /**
   * A turn the platform cut is continued rather than failed, and every other
   * error is still core's classifier's to answer. `src/model.ts` holds the why,
   * and what it costs.
   */
  override classifyChatError(error: unknown) {
    return transientChatError(error) ?? super.classifyChatError(error);
  }
}
