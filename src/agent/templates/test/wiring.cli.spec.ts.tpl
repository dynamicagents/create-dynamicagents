import { describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import type { Harness } from "@dynamicagents/agents-core";
import { $PLACEHOLDER_HOST } from "@dynamicagents/agents-harnesses/$HARNESS";
import {
  SESSION_HOST,
  egressPlan,
  sessionSandboxName,
  type SandboxObjectConfig
} from "@dynamicagents/agents-harnesses/sandbox";
import { driver } from "@/agents/$TENANT/driver";

/**
 * How `$TENANT` is wired into core and into its container, read off the objects
 * themselves. A run needs a container, which the pool never starts, so these
 * specs read what each object would hand the run instead: the bindings that
 * have to agree across its host, its agent and its session, and what the
 * session's container is configured with.
 */

/** What a spec reads of a task host, its step agent, and a session. */
interface HostFields {
  stepAgentBinding: string;
  workflowBinding: string;
}
interface StepAgentHooks {
  name: string;
  harness(): Harness;
  onStart(): Promise<void>;
}
interface SessionHooks {
  env: Env;
  sandboxConfig(): SandboxObjectConfig;
}

/** One of this Worker's Durable Object bindings, by name. */
const namespace = (binding: string): DurableObjectNamespace => {
  const found = (env as unknown as Record<string, unknown>)[binding];
  if (!found) throw new Error(`this Worker binds no ${binding}`);
  return found as DurableObjectNamespace;
};

/** One session's container config, read in its object over `env` and `overrides`. */
function configOf(
  name: string,
  overrides: Partial<Env> = {}
): Promise<SandboxObjectConfig> {
  return runInDurableObject(
    namespace("$SESSION_BINDING").getByName(name),
    (instance) => {
      const hooks = instance as unknown as SessionHooks;
      const real = hooks.env;
      hooks.env = { ...real, ...overrides };
      try {
        return hooks.sandboxConfig();
      } finally {
        hooks.env = real;
      }
    }
  );
}

describe("$TENANT as deployed", () => {
  it("runs its tasks on core's one workflow, on the agent its sessions report to", async () => {
    const fields = await runInDurableObject(
      namespace("$HOST_CLASS").getByName("wiring"),
      (instance) => ({ ...(instance as unknown as HostFields) })
    );
    expect(fields).toMatchObject({
      workflowBinding: "ONE_STEP_WORKFLOW",
      stepAgentBinding: "$AGENT_CLASS"
    });

    // The agent's harness names its sessions for that same binding: a session
    // reports its events to the agent it was named for, so a harness reporting
    // under another would leave every run unheard.
    const { kind, session, name } = await runInDurableObject(
      namespace(fields.stepAgentBinding).getByName("wiring"),
      async (agent) => {
        const hooks = agent as unknown as StepAgentHooks;
        const harness = hooks.harness();
        return {
          kind: harness.kind,
          session: (await harness.session("wiring-context")).name,
          name: hooks.name
        };
      }
    );
    expect(kind).toBe("$HARNESS");
    expect(session).toBe(
      await sessionSandboxName(
        { binding: fields.stepAgentBinding, name },
        "wiring-context"
      )
    );
  });

  it("starts, on the Definition its blueprint wrote", async () => {
    // Core checks the Definition's defaults as the agent starts, and refuses
    // one it cannot hold by name: here, rather than on every request once
    // deployed. Started by hand, since the pool hands a spec the object
    // without starting it.
    await runInDurableObject(
      namespace("$AGENT_CLASS").getByName("starts"),
      (agent) => (agent as unknown as StepAgentHooks).onStart()
    );
  });

  it("runs each session's CLI in a container of its own, its disk kept in R2", async () => {
    const config = await configOf("config");
    // A session reaches itself through `self`, so it has to be its binding.
    expect(config).toMatchObject({
      // $block BACKUPS
      adapter: "$HARNESS",
      egress: { self: "$SESSION_BINDING" }
    });
    // The driver the container's daemon serves answers to the adapter named
    // here.
    expect(config.adapter).toBe(driver().id);
    // Both resolved from `ctx.exports`, which lists only what the Worker
    // exports by name.
    expect(config.egress.entrypoint).toBeDefined();
    expect(config.backups?.gateway).toBeDefined();
  });
  // $when github

  it("commits as the account its token belongs to", async () => {
    const named = await configOf("git", {
      GITHUB_NAME: "Ada",
      GITHUB_EMAIL: "ada@example.com"
    });
    expect(named.env).toMatchObject({
      GIT_AUTHOR_NAME: "Ada",
      GIT_COMMITTER_NAME: "Ada",
      GIT_AUTHOR_EMAIL: "ada@example.com",
      GIT_COMMITTER_EMAIL: "ada@example.com"
    });
    // Left blank, the name falls back and the email is left to the checkout.
    const blank = await configOf("git-blank");
    // Expanded, which prettier keeps whatever the tenant's length.
    expect(blank.env).toMatchObject({
      GIT_AUTHOR_NAME: "$TENANT"
    });
    expect(blank.env).not.toHaveProperty("GIT_AUTHOR_EMAIL");
  });
  // $end

  it("intercepts its model's host and its own session host", async () => {
    const config = await configOf("egress");
    const plan = egressPlan(
      config.egress.rules,
      `${config.egress.self}/egress`
    );
    const hosts = [...plan.http, ...plan.https].map((route) => route.host);
    expect(hosts).toEqual(
      expect.arrayContaining([$PLACEHOLDER_HOST, SESSION_HOST])
    );
    // $when github
    expect(hosts).toEqual(
      expect.arrayContaining(["github.com", "api.github.com"])
    );
    // $end
    // $when !github
    // GitHub is reached as anybody else would, with no token added.
    expect(hosts).not.toContain("github.com");
    // $end
  });
});
