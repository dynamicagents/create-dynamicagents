import { $SESSION_CLASS as $LIVE_SESSION_CLASS } from "@/agents/$TENANT/session";

/**
 * The Worker the suite runs: this project's own, with each session's container
 * stopped.
 *
 * The pool runs no container, so a spec that reaches one has reached past what
 * it tests: what a session does with a running container is
 * `@dynamicagents/agents-harnesses/sandbox`'s to test, over its own fake. Here a
 * session answers what it answers from its config and its storage, and the
 * pool builds no image (`scripts/test-wrangler-config.mjs`).
 *
 * Every production class is re-exported, because the runtime resolves a
 * Durable Object by class name and the pool loads this module in place of
 * `src/index.ts`.
 */

export * from "@/index";
// Named, not left to the line above: the pool's `ctx.exports` lists what this
// module exports by name, and a session's config reads its egress entrypoint
// and its backup gateway there.
// $block EGRESS_EXPORT
export { default } from "@/index";

/** A container that is stopped and stays stopped. */
function stoppedContainer(): Container {
  const refuse = async () => {
    throw new Error("the test pool runs no container");
  };
  return {
    running: false,
    images: { app: "test-image" },
    start: () => {
      throw new Error("the test pool runs no container");
    },
    monitor: () => new Promise<void>(() => undefined),
    destroy: async () => undefined,
    signal: () => undefined,
    getTcpPort: () => {
      throw new Error("the test pool runs no container");
    },
    setInactivityTimeout: async () => undefined,
    interceptOutboundHttp: async () => undefined,
    interceptAllOutboundHttp: async () => undefined,
    interceptOutboundHttps: async () => undefined,
    snapshotContainer: refuse,
    exec: refuse,
    inspect: async () => null
  } as unknown as Container;
}

/** The session, under the class name its binding resolves, over a stopped container. */
export class $SESSION_CLASS extends $LIVE_SESSION_CLASS {
  protected override containerFor(): Container {
    return stoppedContainer();
  }
}
