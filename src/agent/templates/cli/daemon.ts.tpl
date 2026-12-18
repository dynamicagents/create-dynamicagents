/**
 * This agent's container entrypoint: the harness daemon, running $LABEL as each
 * session's CLI.
 *
 * Node, not the Worker: `scripts/build-daemon.mjs` bundles it into the image
 * that `wrangler.jsonc`'s `DAEMON` build var names this folder for, so it
 * imports nothing that reaches the Worker's bindings. The credential and the
 * hosts are not here at all: they are the egress's, on the Worker side.
 */
import { serveSandboxDaemon } from "@dynamicagents/agents-harnesses/sandbox/daemon";
import { driver } from "./driver";

await serveSandboxDaemon({ driver: driver() });
